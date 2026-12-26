// One Ballpark room (with friends): its settings, its rules and what everyone sees. Everything every game's room does the same
// way (joining, the host, TVs, going to sleep…) is in room-server.ts.
//
// A room can also be one person's play of one day's Daily (`daily`): one player, the day's questions, 30 seconds each,
// kept until it's finished and saved.
import { pickQuestionIds, resolveQuestion } from "../src/games/ballpark/generated";
import { PICKERS } from "../src/games/ballpark/pickers";
import { hasScales, scoreGuess } from "../src/games/ballpark/scoring";
import {
  MAX_PLAYERS,
  ROUND_OPTIONS,
  TIMER_OPTIONS,
  type ClientMessage,
  type Phase,
  type Reveal,
  type RoomView,
  type RoundResult,
  type Settings,
} from "../src/games/ballpark/protocol";
import { saveBallparkGame } from "./history";
import { finishPlayStatements, startPlay, startPlayStatement } from "./daily";
import { DAILY_GAME, DAILY_TIMER, dailyQuestions } from "../src/games/ballpark/dailySettings";
import { announceSaved } from "./db";
import {
  isDue,
  type From,
  type GameMessage,
  onePerUser,
  RoomServer,
  type Joined,
  type NewRoom,
  type RoomPlayer,
  type RoomState,
} from "./room-server";

type Player = RoomPlayer;

/** One played question, kept until the game ends so it can be saved. */
interface RoundRecord {
  questionId: string;
  prompt: string;
  unit: string;
  answer: number;
  results: RoundResult[];
}

interface Room extends RoomState<Player> {
  phase: Phase;
  settings: Settings;
  questionIds: string[];
  round: number;
  deadline: number | null;
  /** Guesses for the current question, by player id. */
  guesses: Record<string, number>;
  /** What each player picked for the current question (pick questions only), by player id. */
  picks?: Record<string, string>;
  reveal: Reveal | null;
  /** When the current game started, every question played so far, and the saved game's id once it ends. */
  startedAt?: number;
  history?: RoundRecord[];
}

export class BallparkRoom extends RoomServer<Player, Room, ClientMessage> {
  protected readonly game = "ballpark";
  protected readonly maxPlayers = MAX_PLAYERS;
  protected readonly deletedOnceAllLeave = true;

  protected newRoom(base: NewRoom): Room {
    return {
      ...base,
      phase: "lobby",
      settings: { rounds: 10, timer: 30 },
      questionIds: [],
      round: 0,
      deadline: null,
      guesses: {},
      reveal: null,
    };
  }

  protected newPlayer(base: RoomPlayer & { color: number }): Player {
    return base;
  }

  protected async onMessage(msg: GameMessage<ClientMessage>, { player, isHost }: From<Player>) {
    const room = this.room!;
    switch (msg.type) {
      case "settings":
        if (!isHost || room.phase !== "lobby" || room.daily) return false;
        {
          // Only what changed comes (one tap, one setting), so two quick taps can't undo each other.
          const s = { ...room.settings, ...msg.settings };
          if (!ROUND_OPTIONS.includes(s.rounds) || !TIMER_OPTIONS.includes(s.timer)) return false;
          room.settings = { rounds: s.rounds, timer: s.timer };
        }
        break;

      case "start":
        if (!isHost || (room.phase !== "lobby" && room.phase !== "finished") || room.daily) return false;
        this.startGame();
        break;

      case "guess": {
        if (room.phase !== "question") return false;
        const q = resolveQuestion(room.questionIds[room.round]);
        if (!q) return false;
        if (q.pick) {
          // The server works out the number from the pick, so nobody can send a made-up one.
          const id = "pick" in msg ? String(msg.pick) : "";
          const value = PICKERS[q.pick].value(id, q.answer);
          if (value == null) return false;
          room.guesses[player.id] = value;
          (room.picks ??= {})[player.id] = id;
        } else {
          const value = "value" in msg ? Number(msg.value) : NaN;
          if (!Number.isFinite(value) || value < 0) return false;
          room.guesses[player.id] = value;
        }
        if (this.everyoneAnswered()) this.revealAnswer();
        break;
      }

      case "next":
        if (!isHost || room.phase !== "reveal") return false;
        if (room.round + 1 < room.questionIds.length) {
          room.round += 1;
          this.startQuestion();
        } else {
          room.phase = "finished";
          room.deadline = null;
          await this.saveGame();
        }
        break;

      case "playAgain":
        if (!isHost || room.phase !== "finished" || room.daily) return false;
        // Back to the lobby with everyone still here.
        room.players = room.players.filter((p) => p.connected);
        for (const p of room.players) p.score = 0;
        room.phase = "lobby";
        room.reveal = null;
        room.questionIds = [];
        room.round = 0;
        room.history = [];
        room.gameId = null;
        break;
      default:
        return false;
    }
    return true;
  }

  protected deadlines() {
    return this.room!.phase === "question" ? [this.room!.deadline] : [];
  }

  /** The question's time is up. (In a Daily, even with its player away: it scores 0, then the game waits at the answer.) */
  protected onWake(): void {
    if (this.room!.phase === "question" && isDue(this.room!.deadline)) this.revealAnswer();
  }

  /** Someone left: they might have been the last one the others were waiting for. */
  protected onGone(id: string): void {
    const room = this.room!;
    // (Someone removed altogether takes their guess with them.)
    if (!room.players.some((p) => p.id === id)) {
      delete room.guesses[id];
      if (room.picks) delete room.picks[id];
    }
    if (room.phase === "question" && this.everyoneAnswered()) this.revealAnswer();
  }

  /** Join (or, the first time, set up and start) a Daily: a room only its owner can play. */
  protected async joinDaily(url: URL, name: string, userId?: string): Promise<Joined<Player>> {
    if (!userId) return { error: "no_room" };
    const day = url.searchParams.get("day") ?? "";
    const questionIds = (JSON.parse(url.searchParams.get("ids") ?? "[]") as string[]).slice(0, dailyQuestions(day));
    // The day was picked again since this room was set up (by hand, in the database): its old game is void, start over.
    if (this.room?.daily && !questionIds.every((id, i) => this.room!.questionIds[i] === id)) await this.destroy();
    if (!this.room) {
      if (!day || !questionIds.length || !questionIds.every((id) => resolveQuestion(id))) return { error: "no_room" };
      this.room = {
        ...this.newRoom({ code: "DAY", createdAt: Date.now(), hostId: null, players: [], emptySince: null }),
        settings: { rounds: questionIds.length === 10 ? 10 : 5, timer: DAILY_TIMER },
        questionIds,
        daily: { day, number: Number(url.searchParams.get("number")) || 0, userId },
      };
    }
    const room: Room = this.room;
    if (room.daily?.userId !== userId) return { error: "no_room" };
    const owner = room.players[0];
    if (owner) return this.join(name, owner.token, userId);
    // First visit: the one player, and straight into the first question.
    const player = this.addPlayer(name || "You", userId);
    room.hostId = player.id;
    this.startGame();
    // Not waited on: the main database may be far away. Saving the finish records the start too, if it's missing.
    this.ctx.waitUntil(
      startPlay(this.env, DAILY_GAME, room.daily.day, userId).catch((err) => console.error("Couldn't record the start of a Daily", err)),
    );
    return { player };
  }

  // ── Game flow ────────────────────────────────────────────────────────────
  private startGame(): void {
    const room = this.room!;
    // Anyone who dropped out of the lobby doesn't take part.
    room.players = room.players.filter((p) => p.connected);
    // A Daily's questions are the day's, set when the room was made.
    if (!room.daily) room.questionIds = pickQuestionIds(room.settings.rounds);
    room.round = 0;
    room.startedAt = Date.now();
    room.history = [];
    room.gameId = null;
    for (const p of room.players) p.score = 0;
    this.startQuestion();
  }

  private startQuestion(): void {
    const room = this.room!;
    room.phase = "question";
    room.guesses = {};
    room.picks = {};
    room.reveal = null;
    room.deadline = room.settings.timer ? Date.now() + room.settings.timer * 1000 : null;
  }

  private everyoneAnswered(): boolean {
    const room = this.room!;
    const active = room.players.filter((p) => p.connected);
    return active.length > 0 && active.every((p) => p.id in room.guesses);
  }

  private revealAnswer(): void {
    const room = this.room!;
    const q = resolveQuestion(room.questionIds[room.round]);
    if (!q) return;
    const results: RoundResult[] = room.players.map((p) => {
      const guess = p.id in room.guesses ? room.guesses[p.id] : null;
      const points = guess == null ? 0 : scoreGuess(guess, q.answer, q.unit, q.spread);
      p.score += points;
      const pick = room.picks?.[p.id];
      return pick ? { playerId: p.id, guess, pick, points } : { playerId: p.id, guess, points };
    });
    (room.history ??= []).push({ questionId: q.id, prompt: q.prompt, unit: q.unit, answer: q.answer, results });
    room.reveal = {
      answer: q.answer,
      answerText: q.answerText,
      explanation: q.explanation,
      kind: q.kind,
      source: q.source,
      results,
    };
    room.phase = "reveal";
    room.deadline = null;
  }

  /**
   * Save the finished game to the database, so it shows up in each player's history. Players are saved by
   * their user (from their session cookie). If the same browser joined twice, under two names, only the first
   * is saved, since a user can only appear once per game. A failed save is logged and doesn't stop the game.
   */
  private async saveGame(): Promise<void> {
    const room = this.room!;
    if (room.gameId || !room.history?.length) return;
    const players = onePerUser(room.players);
    if (!players.length) return;
    if (room.daily) {
      await this.saveDaily(players[0]);
      return;
    }
    // A game played alone isn't kept: it isn't in anyone's recent games or stats.
    if (players.length < 2) return;
    const userOf = new Map(players.map((p) => [p.id, p.userId!]));
    const history = room.history;
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveBallparkGame(env, {
          settings: room.settings,
          startedAt: room.startedAt ?? Date.now(),
          finishedAt: Date.now(),
          players: players.map((p) => ({ userId: p.userId, name: p.name, score: p.score })),
          questions: history.map((r) => ({
            questionId: r.questionId,
            prompt: r.prompt,
            unit: r.unit,
            answer: r.answer,
            guesses: r.results
              .filter((g) => userOf.has(g.playerId))
              .map((g) => ({ userId: userOf.get(g.playerId)!, guess: g.guess, pick: g.pick, points: g.points })),
          })),
        }),
      );
    } catch (err) {
      console.error("Couldn't save the game", err);
    }
  }

  /**
   * Save a finished Daily: the game (for its answers page) and the play, with its score for each question and one
   * more player at each of those scores in the day's counts, all in one transaction.
   */
  private async saveDaily(player: Player): Promise<void> {
    const room = this.room!;
    const daily = room.daily!;
    const history = room.history ?? [];
    const scores = history.map((r) => r.results.find((g) => g.playerId === player.id)?.points ?? 0);
    const finishedAt = Date.now();
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveBallparkGame(
          env,
          {
            settings: { ...room.settings, mode: "daily", day: daily.day, number: daily.number },
            startedAt: room.startedAt ?? finishedAt,
            finishedAt,
            players: [{ userId: player.userId!, name: player.name, score: player.score }],
            questions: history.map((r) => ({
              questionId: r.questionId,
              prompt: r.prompt,
              unit: r.unit,
              answer: r.answer,
              guesses: r.results
                .filter((g) => g.playerId === player.id)
                .map((g) => ({ userId: player.userId!, guess: g.guess, pick: g.pick, points: g.points })),
            })),
            keepDisplayNames: true,
          },
          (gameId) => [
            startPlayStatement(env, DAILY_GAME, daily.day, player.userId!),
            ...finishPlayStatements(env, {
              game: DAILY_GAME,
              day: daily.day,
              userId: player.userId!,
              total: player.score,
              scores,
              gameId,
              finishedAt,
            }),
          ],
        ),
      );
    } catch (err) {
      console.error("Couldn't save a Daily", err);
    }
  }

  /** Each player also sees their own locked-in guess. */
  protected viewFor(gone?: WebSocket) {
    const room = this.room!;
    const view = this.view(gone);
    return (playerId: string): RoomView =>
      room.phase === "question" ? { ...view, yourGuess: room.guesses[playerId] ?? null, yourPick: room.picks?.[playerId] ?? null } : view;
  }

  /** What everyone sees. Guesses stay hidden until the reveal. */
  protected view(gone?: WebSocket): RoomView {
    const room = this.room!;
    const q = room.phase === "question" || room.phase === "reveal" ? resolveQuestion(room.questionIds[room.round]) : undefined;
    const hostId = this.effectiveHostId();
    return {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.id === hostId,
        connected: p.connected,
        score: p.score,
        answered: room.phase === "question" && p.id in room.guesses,
        color: p.color ?? 0,
      })),
      round: room.round,
      totalRounds: room.questionIds.length || room.settings.rounds,
      question: q ? { id: q.id, prompt: q.prompt, unit: q.unit, countLabel: q.countLabel, pick: q.pick, scales: hasScales(q) } : null,
      deadline: room.phase === "question" ? room.deadline : null,
      yourGuess: null,
      yourPick: null,
      reveal: room.phase === "reveal" ? room.reveal : null,
      gameId: room.phase === "finished" ? (room.gameId ?? null) : null,
      daily: room.daily ? { day: room.daily.day, number: room.daily.number, saved: !!room.gameId } : null,
      screens: this.screens(gone).length,
    };
  }
}
