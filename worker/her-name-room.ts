// One Her name room (with friends): its settings, its rules and what everyone sees. Everything every game's room does the
// same way (joining, the host, TVs, going to sleep…) is in room-server.ts.
//
// The rules: a category a round, picked by roomCategories. Everyone names one woman; each phone judges its own answers (the
// list of women is only in the browser) and sends the first who counts, with her points. Answers stay hidden (only who has
// answered shows) until everyone's in or time's up. Then the reveal: a garden where each player's flower grows by what
// they scored, on every phone or on the TV. The host moves on; after the last round, the final points, which are saved.
import { CATEGORIES, getCategory, roomCategories } from "../src/games/her-name/categories";
import type { BestAnswer, ClientMessage, Named, Phase, RoomView, Settings } from "../src/games/her-name/protocol";
import { ANSWER_SECONDS, GAME, MAX_PLAYERS, ROUND_COUNTS, SEEN_MAX, tierOfPoints } from "../src/games/her-name/settings";
import { saveGameSummary } from "./history";
import { isDue, type From, type GameMessage, onePerUser, RoomServer, type NewRoom, type RoomPlayer, type RoomState } from "./room-server";

interface Player extends RoomPlayer {
  /** The categories their browser says they've played lately, oldest first (SEEN_MAX at most). */
  seen?: string[];
}

interface Room extends RoomState<Player> {
  phase: Phase;
  settings: Settings;
  /** This game's categories, by id, and which round we're on. */
  categories: string[];
  index: number;
  /** Categories asked in this room, oldest first, so the next game tries others first. */
  asked: string[];
  /** This round's answers so far: player id → who they named. */
  answers: Record<string, Named>;
  /** Every round's answers, for the final screen and the saved game. */
  history: Record<string, Named>[];
  deadline: number | null;
}

/** Longer than any woman's name on the list (75 letters). */
const NAME_MAX = 120;

export class HerNameRoom extends RoomServer<Player, Room, ClientMessage> {
  readonly game = GAME;
  protected readonly maxPlayers = MAX_PLAYERS;
  protected readonly tvPhase = "reveal";

  protected newRoom(base: NewRoom): Room {
    return {
      ...base,
      phase: "lobby",
      settings: { rounds: 5, seconds: 45 },
      categories: [],
      index: 0,
      asked: [],
      answers: {},
      history: [],
      deadline: null,
      gameId: null,
    };
  }

  protected newPlayer(base: RoomPlayer & { color: number }): Player {
    return base;
  }

  protected onMessage(msg: GameMessage<ClientMessage>, { player, isHost }: From<Player>): boolean {
    const room = this.room!;
    switch (msg.type) {
      case "settings": {
        if (!isHost || room.phase !== "lobby") return false;
        // Only what changed comes (one tap, one setting), so two quick taps can't undo each other.
        const next = { ...room.settings, ...msg.settings };
        const rounds = ROUND_COUNTS.find((n) => n === next.rounds);
        const seconds = ANSWER_SECONDS.find((s) => s === next.seconds);
        if (!rounds || !seconds) return false;
        room.settings = { rounds, seconds };
        return true;
      }
      case "seen": {
        if (!Array.isArray(msg.ids)) return false;
        player.seen = msg.ids.filter((id): id is string => typeof id === "string" && !!getCategory(id)).slice(-SEEN_MAX);
        // (Nothing anyone sees changes.)
        this.ctx.waitUntil(this.save());
        return false;
      }
      case "answer": {
        // The first woman who counts is locked in: she can't be changed. `index`: one sent as a round ended isn't for the next.
        if (room.phase !== "round" || msg.index !== room.index || room.answers[player.id]) return false;
        if (room.deadline && Date.now() > room.deadline) return false;
        const { woman, name, points } = msg;
        if (!Number.isInteger(woman) || woman <= 0 || woman >= 1e10) return false;
        if (typeof name !== "string" || !name.trim() || name.length > NAME_MAX) return false;
        if (tierOfPoints(points) === null) return false;
        room.answers[player.id] = { woman, name: name.trim(), points };
        this.revealIfAllIn();
        return true;
      }
      case "next": {
        if (!isHost || room.phase !== "reveal") return false;
        if (room.index + 1 < room.categories.length) this.ask(room.index + 1);
        else this.endGame();
        return true;
      }
      case "lobby": {
        if (!isHost || room.phase !== "over") return false;
        room.phase = "lobby";
        room.players = room.players.filter((p) => !p.left);
        return true;
      }
      default:
        return false;
    }
  }

  protected deadlines() {
    return this.room!.phase === "round" ? [this.room!.deadline, this.allDoneAt(this.answered)] : [];
  }

  protected onWake(): void {
    if (this.room!.phase === "round" && isDue(this.room!.deadline)) this.reveal();
    this.revealIfAllIn();
  }

  /** Someone left: they might have been the last one the others were waiting for. */
  protected onGone(): void {
    this.revealIfAllIn();
  }

  private answered = (p: Player): boolean => !!this.room!.answers[p.id];

  private revealIfAllIn(): void {
    if (this.room!.phase === "round" && this.allDone(this.answered)) this.reveal();
  }

  protected startGame(): void {
    const room = this.room!;
    room.categories = roomCategories(room.settings.rounds, this.recentlyAsked());
    // Remembered for later games here, as many as there are categories (older ones drop off).
    room.asked = [...room.asked.filter((id) => !room.categories.includes(id)), ...room.categories].slice(-CATEGORIES.length);
    room.history = [];
    room.gameId = null;
    room.players = room.players.filter((p) => !p.left);
    for (const p of room.players) p.score = 0;
    room.startedAt = Date.now();
    this.ask(0);
  }

  /**
   * The categories asked in this room and the ones its players have played elsewhere lately, oldest first: each as
   * recent as it is in whichever list has it nearest the end.
   */
  private recentlyAsked(): string[] {
    const room = this.room!;
    const ago = new Map<string, number>();
    for (const list of [room.asked, ...this.active().map((p) => p.seen ?? [])])
      list.forEach((id, i) => ago.set(id, Math.min(list.length - 1 - i, ago.get(id) ?? Infinity)));
    return [...ago].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  }

  private ask(index: number): void {
    const room = this.room!;
    room.index = index;
    room.answers = {};
    room.phase = "round";
    room.deadline = Date.now() + room.settings.seconds * 1000;
  }

  /** Everyone's in, or time's up: add up the round and show it. */
  private reveal(): void {
    const room = this.room!;
    room.phase = "reveal";
    room.deadline = null;
    room.revealDone = false;
    room.history[room.index] = { ...room.answers };
    for (const p of room.players) p.score += room.answers[p.id]?.points ?? 0;
  }

  private endGame(): void {
    const room = this.room!;
    room.phase = "over";
    const players = room.players.filter((p) => !p.left && (p.score > 0 || p.connected));
    const saved = onePerUser(players);
    // A game played alone isn't kept: it isn't in anyone's games.
    if (saved.length < 2) return;
    // Each round's answers, by the player's name (that's how the results page shows them).
    const names = new Map(room.players.map((p) => [p.id, p.name]));
    this.saveFinished((env) =>
      saveGameSummary(env, {
        gameType: GAME,
        settings: {
          mode: "friends",
          seconds: room.settings.seconds,
          rounds: room.categories.map((category, i) => ({
            category,
            answers: Object.fromEntries(Object.entries(room.history[i] ?? {}).map(([id, a]) => [names.get(id) ?? "Someone", a])),
          })),
        },
        startedAt: room.startedAt ?? Date.now(),
        finishedAt: Date.now(),
        players: saved.map((p) => ({ userId: p.userId, name: p.name, score: p.score })),
      }),
    );
  }

  /** The game's best answers: the most points, earliest first. Two players naming the same woman in a round are one. */
  private best(players: Player[]): BestAnswer[] {
    const room = this.room!;
    return room.history
      .flatMap((round, i) => {
        const named = new Map<number, BestAnswer>();
        for (const { id } of players) {
          const answer = round[id];
          if (!answer) continue;
          const same = named.get(answer.woman);
          if (same) same.playerIds.push(id);
          else named.set(answer.woman, { ...answer, playerIds: [id], category: room.categories[i]! });
        }
        return [...named.values()];
      })
      .sort((a, b) => b.points - a.points)
      .slice(0, 3);
  }

  /** Everyone sees the same, except their own answer while the others' are hidden. */
  protected viewFor(gone?: WebSocket): (playerId: string) => RoomView {
    const view = this.view(gone);
    const { phase, answers } = this.room!;
    return (id) => ({ ...view, mine: phase === "round" ? (answers[id] ?? null) : null });
  }

  protected view(gone?: WebSocket): RoomView {
    const room = this.room!;
    const hostId = this.effectiveHostId();
    const inGame = room.phase !== "lobby";
    const players = room.players.filter((p) => !p.left);
    return {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      players: players.map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.id === hostId,
        connected: p.connected,
        score: p.score,
        answered: room.phase === "round" && !!room.answers[p.id],
        color: p.color ?? 0,
      })),
      index: room.index,
      count: inGame ? room.categories.length : room.settings.rounds,
      category: inGame ? (room.categories[room.index] ?? null) : null,
      deadline: room.phase === "round" ? room.deadline : null,
      mine: null,
      answers: room.phase === "reveal" ? players.map((p) => ({ playerId: p.id, named: room.answers[p.id] ?? null })) : [],
      best: room.phase === "over" ? this.best(players) : [],
      gameId: room.phase === "over" ? (room.gameId ?? null) : null,
      ready: this.readyCheck(),
      screens: this.screens(gone).length,
      revealDone: room.phase === "reveal" && !!room.revealDone,
    };
  }
}
