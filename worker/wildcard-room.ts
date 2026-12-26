// One Wildcard room (with friends): its settings, its rules and what everyone sees. Everything every game's room does the same
// way (joining, the host, TVs, going to sleep…) is in room-server.ts.
//
// The rules: a category a round ("Bird of prey"), picked by the Daily's five slots in turn (roomCategories). Everyone
// names one animal; each phone judges its own answers (the animal list is only in the browser) and sends the first that
// counts, with its points. Answers stay hidden (only who has answered shows) until everyone's in or time's up. Then the
// reveal: the cards flip, lowest points first, on every phone or on the TV, and the standings. The host moves on; after
// the last round, the final standings, which are saved.
import type { Answer, BestAnswer, ClientMessage, Phase, RoomView, Settings } from "../src/games/wildcard/protocol";
import { ANSWER_POINTS, ANSWER_SECONDS, GAME, isSuit, MAX_PLAYERS, ROUND_COUNTS } from "../src/games/wildcard/settings";
import { CATEGORIES, getCategory, roomCategories } from "../src/games/wildcard/categories";
import { saveGameSummary } from "./history";
import { announceSaved } from "./db";
import { isDue, type From, type GameMessage, onePerUser, RoomServer, type NewRoom, type RoomPlayer, type RoomState } from "./room-server";

interface Player extends RoomPlayer {
  /** The categories their browser says they've played lately, oldest first (SEEN_MAX at most). */
  seen?: string[];
}

/** An answer as kept: the animal and its points (whose it is is the key it's kept under). */
type Kept = Omit<Answer, "playerId">;

interface Room extends RoomState<Player> {
  phase: Phase;
  settings: Settings;
  /** This game's categories, by id, and which round we're on. */
  categories: string[];
  index: number;
  /** Categories asked in this room, oldest first, so the next game tries others first. */
  asked: string[];
  /** This round's answers so far: player id → answer. */
  answers: Record<string, Kept>;
  /** Every round's answers, for the final screen and the saved game. */
  history: Record<string, Kept>[];
  deadline: number | null;
  startedAt?: number;
  revealSkipped?: boolean;
  revealFast: boolean;
}

/** How many of a player's recently played categories the room keeps. */
const SEEN_MAX = 120;
/** Names as long as an animal's can get (a few have long English names). */
const NAME_MAX = 120;

export class WildcardRoom extends RoomServer<Player, Room, ClientMessage> {
  protected readonly game = GAME;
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
      revealFast: false,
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
        const rounds = ROUND_COUNTS.find((n) => n === next.rounds);
        const seconds = ANSWER_SECONDS.find((s) => s === next.seconds);
        if (rounds && seconds !== undefined) room.settings = { rounds, seconds };
        break;
      }
      case "seen": {
        if (!Array.isArray(msg.ids)) return false;
        player.seen = msg.ids.filter((id): id is string => typeof id === "string" && !!getCategory(id)).slice(-SEEN_MAX);
        // (Nothing anyone sees changes.)
        await this.save();
        return false;
      }
      case "start":
      case "playAgain": {
        if (!isHost || room.phase === "round" || room.phase === "reveal") return false;
        this.startGame();
        break;
      }
      case "answer": {
        // The first answer that counts is locked in: it can't be changed.
        if (room.phase !== "round" || room.answers[player.id] || (room.deadline && Date.now() > room.deadline)) return false;
        const { animal, name, points, suit } = msg;
        if (!Number.isInteger(animal) || animal <= 0 || animal >= 1e10) return false;
        if (typeof name !== "string" || !name.trim() || name.length > NAME_MAX) return false;
        if (!Number.isInteger(points) || points <= 0 || !ANSWER_POINTS.includes(points)) return false;
        room.answers[player.id] = { animal, name: name.trim(), points, ...(isSuit(suit) ? { suit } : {}) };
        this.revealIfAllIn();
        break;
      }
      case "next": {
        if (!isHost || room.phase !== "reveal") return false;
        if (room.index + 1 < room.categories.length) this.ask(room.index + 1);
        else await this.endGame();
        break;
      }
      case "skipReveal": {
        if (!isHost || room.phase !== "reveal") return false;
        room.revealSkipped = true;
        break;
      }
      case "revealSpeed": {
        if (!isHost || typeof msg.fast !== "boolean") return false;
        room.revealFast = msg.fast;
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
    return this.room!.phase === "round" ? [this.room!.deadline] : [];
  }

  protected onWake(): void {
    if (this.room!.phase === "round" && isDue(this.room!.deadline)) this.reveal();
  }

  /** Someone left: they might have been the last one the others were waiting for. */
  protected onGone(): void {
    this.revealIfAllIn();
  }

  private revealIfAllIn(): void {
    const room = this.room!;
    if (room.phase === "round" && this.active().length && this.active().every((p) => room.answers[p.id])) this.reveal();
  }

  private startGame(): void {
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
    // No limit: the round waits until everyone's answered (or left).
    room.deadline = room.settings.seconds ? Date.now() + room.settings.seconds * 1000 : null;
  }

  /** Everyone's in, or time's up: add up the round and show it. */
  private reveal(): void {
    const room = this.room!;
    room.phase = "reveal";
    room.deadline = null;
    room.revealDone = false;
    room.revealSkipped = false;
    room.history[room.index] = { ...room.answers };
    for (const p of room.players) p.score += room.answers[p.id]?.points ?? 0;
  }

  private async endGame(): Promise<void> {
    const room = this.room!;
    room.phase = "over";
    room.deadline = null;
    const players = room.players.filter((p) => !p.left && (p.score > 0 || p.connected));
    const saved = onePerUser(players);
    // A game played alone isn't kept: it isn't in anyone's recent games or stats.
    if (saved.length < 2) return;
    // Each round's answers, by the player's name (that's how the results page shows them).
    const names = new Map(room.players.map((p) => [p.id, p.name]));
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveGameSummary(env, {
          gameType: GAME,
          settings: {
            mode: "friends",
            seconds: room.settings.seconds,
            rounds: room.categories.map((category, i) => ({
              category,
              answers: Object.fromEntries(Object.entries(room.history[i] ?? {}).map(([pid, a]) => [names.get(pid) ?? "Someone", a])),
            })),
          },
          startedAt: room.startedAt ?? Date.now(),
          finishedAt: Date.now(),
          players: saved.map((p) => ({ userId: p.userId, name: p.name, score: p.score })),
        }),
      );
    } catch (err) {
      console.error("Couldn't save a Wildcard game", err);
    }
  }

  protected view(gone?: WebSocket): RoomView {
    const room = this.room!;
    const hostId = this.effectiveHostId();
    const inGame = room.phase !== "lobby";
    // At the end, the last round's answers stay (the final screen doesn't show them, but a TV's reveal might be on).
    const showing = room.phase === "reveal" || room.phase === "over";
    const shown = room.phase === "over" ? (room.history[room.index] ?? {}) : room.answers;
    const players = room.players.filter((p) => !p.left);
    const answers: Answer[] = showing
      ? players.map((p) => ({ playerId: p.id, ...(shown[p.id] ?? { animal: null, name: null, points: 0 }) }))
      : [];
    // The game's best answers: the most points, earliest first.
    const best: BestAnswer[] =
      room.phase === "over"
        ? room.history
            .flatMap((round, i) =>
              Object.entries(round ?? {})
                .filter(([pid, a]) => a.points > 0 && players.some((p) => p.id === pid))
                .map(([playerId, a]) => ({ playerId, ...a, category: room.categories[i], round: i })),
            )
            .sort((a, b) => b.points - a.points || a.round - b.round)
            .slice(0, 3)
            .map(({ round: _round, ...a }) => a)
        : [];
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
      answers,
      best,
      gameId: room.phase === "over" ? (room.gameId ?? null) : null,
      screens: this.screens(gone).length,
      revealSkipped: room.phase === "reveal" && !!room.revealSkipped,
      revealFast: room.revealFast,
      revealDone: room.phase === "reveal" && !!room.revealDone,
    };
  }
}
