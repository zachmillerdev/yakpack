// One Offside room (with friends): its settings, its rules and what everyone sees. Everything every game's room does the same
// way (joining, the host, TVs, going to sleep…) is in room-server.ts.
//
// The rules: a question at a time ("most goals, with at most 0 titles"). Everyone picks one footballer; the picks stay
// hidden (only who has answered shows) until everyone has answered or time's up. Then the reveal: each pick, its
// numbers and its points out of 100 (against the best possible answer, less 25% a title over the limit, say). The host
// moves on to the next question, and after the last, the standings, which are saved.
import type { Answer, ClientMessage, Phase, RoomView, Settings } from "../src/games/offside/protocol";
import { ANSWER_SECONDS, GAME, MAX_PLAYERS, QUESTION_COUNTS } from "../src/games/offside/settings";
import { isSingleSeason } from "../src/games/offside/filters";
import {
  FRIENDS_QUESTIONS,
  filterOf,
  getPlayer,
  kindOf,
  knows,
  pickPoints,
  roundOf,
  statOf,
  type Question,
} from "../src/games/offside/data";
import { saveGameSummary } from "./history";
import { announceSaved } from "./db";
import { isDue, type From, type GameMessage, onePerUser, RoomServer, type NewRoom, type RoomPlayer, type RoomState } from "./room-server";

type Player = RoomPlayer;

interface Room extends RoomState<Player> {
  phase: Phase;
  settings: Settings;
  /** This game's questions, by id, and which one we're on. */
  questions: string[];
  index: number;
  /** Questions asked in this room, so the next game tries others first. */
  asked: string[];
  /** This question's picks so far: player id → footballer id. */
  picks: Record<string, string>;
  /** Every question's picks, for the saved game. */
  history: Record<string, string>[];
  deadline: number | null;
  startedAt?: number;
}

const question = (id: string): Question | undefined => FRIENDS_QUESTIONS.find((q) => q.id === id);

export class OffsideRoom extends RoomServer<Player, Room, ClientMessage> {
  protected readonly game = GAME;
  protected readonly maxPlayers = MAX_PLAYERS;
  protected readonly tvPhase = "reveal";

  protected newRoom(base: NewRoom): Room {
    return {
      ...base,
      phase: "lobby",
      settings: { questions: 5, seconds: 30 },
      questions: [],
      index: 0,
      asked: [],
      picks: {},
      history: [],
      deadline: null,
      gameId: null,
    };
  }

  protected newPlayer(base: RoomPlayer & { color: number }): Player {
    return base;
  }

  protected async onMessage(msg: GameMessage<ClientMessage>, { player, isHost }: From<Player>) {
    const room = this.room!;
    switch (msg.type) {
      case "settings": {
        if (!isHost || room.phase !== "lobby") return false;
        // Only what changed comes (one tap, one setting), so two quick taps can't undo each other.
        const next = { ...room.settings, ...msg.settings };
        const questions = QUESTION_COUNTS.find((n) => n === next.questions);
        const seconds = ANSWER_SECONDS.find((s) => s === next.seconds);
        if (questions && seconds !== undefined) room.settings = { questions, seconds };
        break;
      }
      case "start":
      case "playAgain": {
        if (!isHost || room.phase === "question" || room.phase === "reveal") return false;
        this.startGame();
        break;
      }
      case "answer": {
        if (room.phase !== "question" || (room.deadline && Date.now() > room.deadline)) return false;
        const q = question(room.questions[room.index]);
        const pick = typeof msg.pick === "string" ? getPlayer(msg.pick) : undefined;
        if (!q || !pick || !knows(pick, q)) return false;
        room.picks[player.id] = msg.pick;
        // Everyone still here has answered: no need to wait for the clock.
        if (this.active().every((p) => room.picks[p.id])) this.reveal();
        break;
      }
      case "next": {
        if (!isHost || room.phase !== "reveal") return false;
        if (room.index + 1 < room.questions.length) this.ask(room.index + 1);
        else await this.endGame();
        break;
      }
      case "lobby": {
        if (!isHost || room.phase !== "over") return false;
        room.phase = "lobby";
        room.players = room.players.filter((p) => !p.left);
        break;
      }
      default:
        return false;
    }
    return true;
  }

  protected deadlines() {
    return this.room!.phase === "question" ? [this.room!.deadline] : [];
  }

  protected onWake(): void {
    if (this.room!.phase === "question" && isDue(this.room!.deadline)) this.reveal();
  }

  /** Someone left: they might have been the last one the others were waiting for. */
  protected onGone(): void {
    this.revealIfAllIn();
  }

  private revealIfAllIn(): void {
    const room = this.room!;
    if (room.phase === "question" && this.active().length && this.active().every((p) => room.picks[p.id])) this.reveal();
  }

  private startGame(): void {
    const room = this.room!;
    // Questions not asked in this room yet come first, in a random order; then the rest.
    const shuffle = <T>(a: T[]) =>
      a
        .map((x) => [Math.random(), x] as const)
        .sort((x, y) => x[0] - y[0])
        .map(([, x]) => x);
    const ids = FRIENDS_QUESTIONS.map((q) => q.id);
    const fresh = shuffle(ids.filter((id) => !room.asked.includes(id)));
    const old = shuffle(ids.filter((id) => room.asked.includes(id)));
    // One question per pairing (most goals with a titles limit, or with a nation filter, say) before any pairing comes
    // back with another limit or filter.
    const pairing = (id: string) => {
      const q = question(id)!;
      const f = filterOf(q);
      // Seasons rounds are three kinds: one season, a few, and a club's era.
      const kind = f?.trait === "window" ? (f.club ? "club" : isSingleSeason(f) ? "season" : "seasons") : f?.trait;
      return `${q.most}-${kind ?? q.limited}`;
    };
    // And one kind of round (goals, Europe, market value…) before any kind comes back, so goals don't take over.
    const order = [...fresh, ...old];
    const firstOf = (key: (id: string) => string, ids: string[]) => ids.filter((id, i) => ids.findIndex((o) => key(o) === key(id)) === i);
    const byPairing = firstOf(pairing, order);
    const byKind = firstOf((id) => kindOf(question(id)!), byPairing);
    const rest = [...byPairing, ...order].filter((id, i, all) => !byKind.includes(id) && all.indexOf(id) === i);
    room.questions = [...byKind, ...rest].slice(0, room.settings.questions);
    room.asked = [...room.asked.filter((id) => !room.questions.includes(id)), ...room.questions].slice(-ids.length + 1);
    room.history = [];
    room.gameId = null;
    room.players = room.players.filter((p) => !p.left);
    for (const p of room.players) p.score = 0;
    room.startedAt = Date.now();
    this.ask(0);
  }

  private ask(index: number): void {
    const room = this.room!;
    room.index = index;
    room.picks = {};
    room.phase = "question";
    // No limit: the round waits until everyone's answered (or left).
    room.deadline = room.settings.seconds ? Date.now() + room.settings.seconds * 1000 : null;
  }

  /** Everyone's in, or time's up: score this question's picks and show them. */
  private reveal(): void {
    const room = this.room!;
    const q = question(room.questions[room.index]);
    room.phase = "reveal";
    room.deadline = null;
    room.revealDone = false;
    room.history[room.index] = { ...room.picks };
    if (!q) return;
    for (const p of room.players) {
      const pick = room.picks[p.id] ? getPlayer(room.picks[p.id]) : undefined;
      if (pick) p.score += pickPoints(pick, q);
    }
  }

  private async endGame(): Promise<void> {
    const room = this.room!;
    room.phase = "over";
    room.deadline = null;
    const players = room.players.filter((p) => !p.left && (p.score > 0 || p.connected));
    const saved = onePerUser(players);
    // A game played alone isn't kept: it isn't in anyone's recent games or stats.
    if (saved.length < 2) return;
    // Each question's picks, by the player's name (that's how the results page shows them).
    const names = new Map(room.players.map((p) => [p.id, p.name]));
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveGameSummary(env, {
          gameType: GAME,
          settings: {
            mode: "friends",
            seconds: room.settings.seconds,
            questions: room.questions.map((id, i) => ({
              id,
              picks: Object.fromEntries(Object.entries(room.history[i] ?? {}).map(([pid, pick]) => [names.get(pid) ?? "Someone", pick])),
            })),
          },
          startedAt: room.startedAt ?? Date.now(),
          finishedAt: Date.now(),
          players: saved.map((p) => ({ userId: p.userId, name: p.name, score: p.score })),
        }),
      );
    } catch (err) {
      console.error("Couldn't save an Offside game", err);
    }
  }

  protected view(gone?: WebSocket): RoomView {
    const room = this.room!;
    const hostId = this.effectiveHostId();
    const inGame = room.phase !== "lobby";
    // At the end, the last question's reveal stays on show under the standings.
    const showing = room.phase === "reveal" || room.phase === "over";
    const q = inGame ? question(room.questions[room.index]) : undefined;
    const picks = room.phase === "over" ? (room.history[room.index] ?? {}) : room.picks;
    const shown = (id: string) => {
      const p = getPlayer(id);
      return p && q ? { id: p.id, name: p.name, most: statOf(p, q), ...(q.limited ? { limited: p[q.limited] } : {}) } : null;
    };
    const answers: Answer[] =
      showing && q
        ? room.players
            .filter((p) => !p.left)
            .map((p) => {
              const player = picks[p.id] ? getPlayer(picks[p.id]) : undefined;
              return { playerId: p.id, pick: player ? shown(player.id) : null, points: player ? pickPoints(player, q) : 0 };
            })
            .sort((a, b) => b.points - a.points)
        : [];
    return {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      players: room.players
        .filter((p) => !p.left)
        .map((p) => ({
          id: p.id,
          name: p.name,
          isHost: p.id === hostId,
          connected: p.connected,
          score: p.score,
          answered: room.phase === "question" && !!room.picks[p.id],
          color: p.color ?? 0,
        })),
      index: room.index,
      count: inGame ? room.questions.length : room.settings.questions,
      question: q ? roundOf(q) : null,
      deadline: room.phase === "question" ? room.deadline : null,
      answers,
      best: showing && q ? shown(q.best[0]) : null,
      gameId: room.phase === "over" ? (room.gameId ?? null) : null,
      screens: this.screens(gone).length,
      revealDone: room.phase === "reveal" && !!room.revealDone,
    };
  }
}
