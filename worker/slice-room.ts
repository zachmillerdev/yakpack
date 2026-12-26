// One Slice room (with friends): its settings, its rules and what everyone sees. Everything every game's room does the same
// way (joining, the host, TVs, going to sleep…) is in room-server.ts.
//
// The rules: each category has 5 to 8 hidden answers (usually 8) worth 100 points in total. Players take turns naming
// one. A right answer scores its points; a wrong one (or running out of time) costs a life. Everyone starts each category
// with the same number of lives (the host picks it); a player with none left sits out the rest of the category. The
// category ends when every answer is found or nobody has a life left. The first category's turn order is random; after
// that, the lowest total goes first.
//
// In a race (settings.mode "race") there are no turns: everyone with lives guesses at once, the first to name an
// answer gets it, and the category has one clock (raceTimer) for everyone. Each category starts with a 3-2-1.
import { CATEGORIES, getCategory, matchTyped, pickCategoryIds } from "../src/games/slice/categories";
import { LISTS } from "../src/games/slice/lists";
import { compactText } from "../src/games/slice/match";
import {
  COUNTDOWN_SECONDS,
  DEFAULT_LIVES,
  DEFAULT_RACE_TIMER,
  LIVES_OPTIONS,
  MAX_PLAYERS,
  MODE_OPTIONS,
  RACE_TIMER_OPTIONS,
  ROUND_OPTIONS,
  TIMER_OPTIONS,
  type ClientMessage,
  type Phase,
  type RoomView,
  type ServerMessage,
  type Settings,
  type TurnLogEntry,
} from "../src/games/slice/protocol";
import { saveGameSummary } from "./history";
import { finishPlayStatements, startPlay, startPlayStatement } from "./daily";
import { DAILY_CATEGORIES, DAILY_GAME, DAILY_LIVES, DAILY_TIMER } from "../src/games/slice/dailySettings";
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

/** A finished category, kept until the game ends so it can be saved. */
interface CategoryRecord {
  categoryId: string;
  foundBy: (string | null)[];
  log: TurnLogEntry[];
}

interface Room extends RoomState<Player> {
  phase: Phase;
  settings: Settings;
  categoryIds: string[];
  round: number;
  /** For each answer in the current category: who found it, or null. */
  foundBy: (string | null)[];
  /** Indexes of the answers found so far, in the order they were found. */
  foundOrder: number[];
  order: string[];
  /** Index into `order` of whose turn it is, or -1. */
  turnIndex: number;
  deadline: number | null;
  /** At the start of a game (and every category of a race): when the 3-2-1 countdown ends and guessing starts. */
  startsAt?: number | null;
  /** A race that paused because everyone dropped out: how long its clock had left (ms). */
  pausedLeft?: number | null;
  /** With unlimited time: when to skip the turn of a player who disconnected on their turn. */
  skipAt: number | null;
  /** Lives left in this category, by player id. Missing in rooms saved before lives existed. */
  lives?: Record<string, number>;
  /** From rooms saved before lives existed; no longer used. */
  misses?: number;
  /** Wrong answers named so far this category (pick-list ids), so nobody wastes a turn repeating one. */
  wrongIds: string[];
  roundPoints: Record<string, number>;
  log: TurnLogEntry[];
  startedAt?: number;
  history: CategoryRecord[];
  /** Categories the host skipped this game, so they don't come back. Missing in rooms saved before skipping. */
  skippedIds?: string[];
  /** The title of the category just skipped, shown until the first guess in its replacement. */
  skipped?: string | null;
}

/** With unlimited time, how long to wait for someone who dropped out on their turn before skipping them. */
const DISCONNECTED_TURN_GRACE_MS = 20 * 1000;

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A category's answers as played, saved with the game so later changes to the category don't change its results. */
const savedAnswers = (categoryId: string) =>
  getCategory(categoryId)?.answers.map(({ id, label, valueText, points }) => ({ id, label, valueText, points })) ?? [];

export class SliceRoom extends RoomServer<Player, Room, ClientMessage> {
  protected readonly game = "slice";
  protected readonly maxPlayers = MAX_PLAYERS;
  protected readonly deletedOnceAllLeave = true;

  protected newRoom(base: NewRoom): Room {
    return {
      ...base,
      phase: "lobby",
      settings: { rounds: 5, timer: 30, lives: DEFAULT_LIVES, mode: "turns", raceTimer: DEFAULT_RACE_TIMER },
      categoryIds: [],
      round: 0,
      foundBy: [],
      foundOrder: [],
      order: [],
      turnIndex: -1,
      deadline: null,
      skipAt: null,
      lives: {},
      wrongIds: [],
      roundPoints: {},
      log: [],
      history: [],
      gameId: null,
    };
  }

  protected newPlayer(base: RoomPlayer & { color: number }): Player {
    return base;
  }

  protected async onMessage(msg: GameMessage<ClientMessage>, { player, isHost, ws }: From<Player>) {
    const room = this.room!;
    switch (msg.type) {
      case "settings":
        if (!isHost || room.phase !== "lobby" || room.daily) return false;
        {
          // Only what changed comes (one tap, one setting), so two quick taps can't undo each other. (A room from
          // before races existed has neither race setting: it takes turns.)
          const s = { ...room.settings, ...msg.settings };
          const { mode = "turns", raceTimer = DEFAULT_RACE_TIMER } = s;
          if (!ROUND_OPTIONS.includes(s.rounds) || !TIMER_OPTIONS.includes(s.timer) || !LIVES_OPTIONS.includes(s.lives)) return false;
          if (!MODE_OPTIONS.includes(mode) || !RACE_TIMER_OPTIONS.includes(raceTimer)) return false;
          room.settings = { rounds: s.rounds, timer: s.timer, lives: s.lives, mode, raceTimer };
        }
        break;

      case "start":
        if (!isHost || (room.phase !== "lobby" && room.phase !== "finished") || room.daily) return false;
        this.startGame();
        break;

      case "guess": {
        // Still counting down: the game hasn't started yet.
        if (room.phase === "turns" && room.startsAt && Date.now() < room.startsAt) return false;
        const racing = this.racing();
        if (room.phase !== "turns" || (racing ? this.livesLeft(player.id) <= 0 : this.currentTurn() !== player.id)) {
          // Out of lives in a race: they sit out the rest of it (their box is closed), so there's nothing to say.
          if (racing && room.phase === "turns") return false;
          // Usually a guess that was on its way when the turn (or the race) ran out: say so, rather than saying nothing.
          const message = racing ? "Too late: the category had ended." : "Too late: your turn had ended.";
          this.tell(ws, { type: "notice", message } satisfies ServerMessage);
          return false;
        }
        const category = getCategory(room.categoryIds[room.round]);
        if (!category) return false;
        // A pick from the category's list, or (with no list) typed text, matched by name and small typos.
        let index: number;
        let named: string;
        let key: string;
        if (category.list) {
          const pick = "pick" in msg ? String(msg.pick) : "";
          const option = LISTS[category.list].options.find((o) => o.id === pick);
          if (!option) return false;
          index = category.answers.findIndex((a) => a.id === pick || a.altIds?.includes(pick));
          named = option.name;
          key = pick;
        } else {
          const typed = "text" in msg ? String(msg.text).replace(/\s+/g, " ").trim().slice(0, 60) : "";
          if (!compactText(typed)) return false;
          index = matchTyped(category, typed) ?? -1;
          named = typed;
          key = compactText(typed);
        }
        if (index >= 0 && room.foundBy[index]) {
          // Already found: not a miss, and it's still their turn (in a race, someone was quicker).
          const finder = room.players.find((p) => p.id === room.foundBy[index]);
          const label = category.answers[index].label;
          const message =
            racing && finder && finder.id !== player.id ? `${finder.name} got ${label} first.` : `${label} has already been guessed.`;
          this.tell(ws, { type: "notice", message } satisfies ServerMessage);
          return false;
        }
        if (index < 0 && room.wrongIds.includes(key)) {
          // Someone already tried it: tell them, and let them pick again.
          this.tell(ws, {
            type: "notice",
            message: `${named} has already been guessed.`,
          } satisfies ServerMessage);
          return false;
        }
        if (index >= 0) {
          const answer = category.answers[index];
          room.foundBy[index] = player.id;
          room.foundOrder.push(index);
          player.score += answer.points;
          room.roundPoints[player.id] = (room.roundPoints[player.id] ?? 0) + answer.points;
          room.log.push({ playerId: player.id, result: "right", label: answer.label, points: answer.points });
        } else {
          room.wrongIds.push(key);
          this.loseLife(player.id);
          room.log.push({ playerId: player.id, result: "wrong", label: named, points: 0 });
        }
        if (racing) this.raceGoesOn();
        else this.nextTurn();
        break;
      }

      case "next":
        if (!isHost || room.phase !== "reveal") return false;
        if (room.round + 1 < room.categoryIds.length) {
          room.round += 1;
          // A race counts down to every category, so everyone starts together.
          this.startCategory(this.racing() ? COUNTDOWN_SECONDS : 0);
        } else {
          room.phase = "finished";
          await this.saveGame();
        }
        break;

      case "skip": {
        if (!isHost || room.phase !== "turns" || room.daily) return false;
        const replacement = this.unusedCategoryId();
        if (!replacement) return false;
        const skippedId = room.categoryIds[room.round];
        // Points found in the skipped category don't count.
        for (const p of room.players) p.score -= room.roundPoints[p.id] ?? 0;
        room.skippedIds = [...(room.skippedIds ?? []), skippedId];
        room.categoryIds[room.round] = replacement;
        this.startCategory(this.racing() ? COUNTDOWN_SECONDS : 0);
        room.skipped = getCategory(skippedId)?.title ?? null;
        break;
      }

      case "playAgain":
        if (!isHost || room.phase !== "finished" || room.daily) return false;
        room.players = room.players.filter((p) => p.connected);
        room.players.forEach((p, i) => {
          p.score = 0;
          p.color = i;
        });
        room.phase = "lobby";
        room.categoryIds = [];
        room.round = 0;
        room.history = [];
        room.gameId = null;
        room.skippedIds = [];
        this.clearCategory();
        break;
      default:
        return false;
    }
    return true;
  }

  // ── People coming and going ──────────────────────────────────────────────
  /** Joining mid-category: they go last in this category's turn order, with a full set of lives. */
  protected onJoined(player: Player): void {
    const room = this.room!;
    if (room.phase !== "turns") return;
    room.order.push(player.id);
    room.lives = { ...room.lives, [player.id]: room.settings.lives ?? DEFAULT_LIVES };
  }

  protected onBack(player: Player, wasEmpty: boolean): void {
    const room = this.room!;
    if (room.phase !== "turns") return;
    if (this.racing()) {
      // A race paused with nobody here: its clock starts again with the time it had left.
      if (wasEmpty && room.pausedLeft != null) {
        room.deadline = Math.max(Date.now(), room.startsAt ?? 0) + room.pausedLeft;
        room.pausedLeft = null;
      }
      return;
    }
    const turn = room.players.find((p) => p.id === this.currentTurn());
    if (turn?.id === player.id) {
      // Back on their own turn: no need to skip them, and if the game was paused, the clock starts again.
      room.skipAt = null;
      if (room.settings.timer && !room.deadline) room.deadline = Math.max(Date.now(), room.startsAt ?? 0) + room.settings.timer * 1000;
    } else if (wasEmpty && !turn?.connected) {
      // The game was paused with nobody here: start again with the first player who's here.
      this.giveTurn(room.turnIndex);
    }
  }

  /**
   * If it was their turn: with a timer, the clock keeps running; with unlimited time, wait a little (they may be
   * refreshing), then skip them so the others can carry on. If nobody's left, the game pauses (no clock, no skipping)
   * until someone comes back.
   */
  protected onAway(player: Player): void {
    const room = this.room!;
    if (room.players.some((p) => p.connected)) {
      if (this.currentTurn() === player.id && !room.settings.timer) room.skipAt = Date.now() + DISCONNECTED_TURN_GRACE_MS;
      return;
    }
    // A race's clock stops, and starts again with the time it had left when someone comes back (see onBack).
    if (room.phase === "turns" && this.racing() && room.deadline) {
      room.pausedLeft = Math.max(0, room.deadline - Math.max(Date.now(), room.startsAt ?? 0));
    }
    room.deadline = null;
    room.skipAt = null;
  }

  /** Someone who left mid-game is skipped until they're back; someone removed is out of the turn order too. */
  protected onGone(id: string): void {
    const room = this.room!;
    const wasTurn = this.currentTurn() === id;
    const removed = !room.players.some((p) => p.id === id);
    if (removed) {
      if (room.lives) delete room.lives[id];
      const at = room.order.indexOf(id);
      if (at >= 0) {
        room.order.splice(at, 1);
        // Keep pointing at the same player (or, if it was the removed player's turn, at the one before the next).
        if (at < room.turnIndex || wasTurn) room.turnIndex -= 1;
      }
    }
    if (room.phase !== "turns") return;
    if (this.racing()) this.raceGoesOn();
    else if (wasTurn) {
      if (removed || this.connectedWithLives().length) this.nextTurn();
      else this.endCategory();
    }
  }

  protected pauseDaily(player: Player): void {
    super.pauseDaily(player);
    this.room!.skipAt = null;
  }

  /**
   * Leaving a daily pie in the middle of a category costs a heart (the turn you walked out on), then the pie waits for
   * you with no clock running. Between categories, it just waits.
   */
  protected onLeaveDaily(player: Player): void {
    if (this.currentTurn() !== player.id) return;
    this.timeOut(player.id);
  }

  // ── Timers ───────────────────────────────────────────────────────────────
  protected deadlines() {
    const room = this.room!;
    return room.phase === "turns" ? [room.deadline, room.skipAt] : [];
  }

  protected onWake(): void {
    const room = this.room!;
    if (room.phase !== "turns") return;
    if (this.racing()) {
      // The race's clock ran out: the category's over (that costs nobody a life).
      if (isDue(room.deadline)) this.endCategory();
      return;
    }
    const turn = this.currentTurn();
    // (A daily pie's clock runs out even with its player away; then the game waits, with no clock, until they're back.)
    if (!turn || (!room.daily && !room.players.some((p) => p.connected))) return;
    if (isDue(room.deadline)) this.timeOut(turn);
    else if (isDue(room.skipAt)) {
      // Gone too long on their turn (unlimited time): skip them, without costing a life. If they were the only one
      // left with lives, the category's over.
      if (this.connectedWithLives().length) this.nextTurn();
      else this.endCategory();
    }
  }

  /** Out of time on their turn: that costs a life. */
  private timeOut(id: string): void {
    this.loseLife(id);
    this.room!.log.push({ playerId: id, result: "timeout", label: "", points: 0 });
    this.nextTurn();
  }

  /**
   * A pie started back when the daily had more categories (10, until November 2026): cut it to the first
   * DAILY_CATEGORIES, like migration 0004 did to the saved ones. If it was already past them, it ends here, with only
   * the first ones' points counting, and is saved.
   */
  private async trimDaily(owner: Player): Promise<void> {
    const room = this.room!;
    if (room.categoryIds.length <= DAILY_CATEGORIES) return;
    room.categoryIds = room.categoryIds.slice(0, DAILY_CATEGORIES);
    room.settings = { ...room.settings, rounds: DAILY_CATEGORIES };
    if (room.round < DAILY_CATEGORIES) return;
    room.history = room.history.slice(0, DAILY_CATEGORIES);
    owner.score = room.history.reduce((sum, c) => {
      const answers = getCategory(c.categoryId)?.answers ?? [];
      return sum + c.foundBy.reduce((s, by, i) => s + (by === owner.id ? (answers[i]?.points ?? 0) : 0), 0);
    }, 0);
    room.round = DAILY_CATEGORIES - 1;
    this.clearCategory();
    room.phase = "finished";
    await this.saveGame();
    await this.save();
  }

  /** Join (or, the first time, set up and start) a daily pie: a room only its owner can play. */
  protected async joinDaily(url: URL, name: string, userId?: string): Promise<Joined<Player>> {
    if (!userId) return { error: "no_room" };
    const day = url.searchParams.get("day") ?? "";
    const categoryIds = JSON.parse(url.searchParams.get("ids") ?? "[]") as string[];
    // The day was picked again since this room was set up (by hand, in the database): its old game is void, start over.
    if (this.room?.daily && !categoryIds.every((id, i) => this.room!.categoryIds[i] === id)) await this.destroy();
    if (!this.room) {
      if (!day || !categoryIds.length) return { error: "no_room" };
      this.room = {
        ...this.newRoom({ code: "PIE", createdAt: Date.now(), hostId: null, players: [], emptySince: null }),
        settings: { rounds: DAILY_CATEGORIES, timer: DAILY_TIMER, lives: DAILY_LIVES, mode: "turns", raceTimer: DEFAULT_RACE_TIMER },
        categoryIds,
        daily: { day, number: Number(url.searchParams.get("number")) || 0, userId },
      };
    }
    const room = this.room;
    if (room.daily?.userId !== userId) return { error: "no_room" };
    const owner = room.players[0];
    if (owner) {
      await this.trimDaily(owner);
      return this.join(name, owner.token, userId);
    }
    // First visit: the one player, and straight into the first category.
    const player = this.addPlayer(name || "You", userId);
    room.hostId = player.id;
    this.startGame();
    // Not waited on: the main database may be far away. Saving the finish records the start too, if it's missing.
    this.ctx.waitUntil(
      startPlay(this.env, DAILY_GAME, room.daily.day, userId).catch((err) =>
        console.error("Couldn't record the start of a daily pie", err),
      ),
    );
    return { player };
  }

  // ── Game flow ────────────────────────────────────────────────────────────
  private startGame(): void {
    const room = this.room!;
    room.players = room.players.filter((p) => p.connected);
    room.players.forEach((p, i) => {
      p.score = 0;
      p.color = i;
    });
    // A daily pie's categories are set when its room is made.
    if (!room.daily) room.categoryIds = pickCategoryIds(Math.min(room.settings.rounds, CATEGORIES.length));
    room.round = 0;
    room.startedAt = Date.now();
    room.history = [];
    room.gameId = null;
    room.skippedIds = [];
    // With friends, a 3-2-1 countdown first, showing the first category.
    this.startCategory(room.daily ? 0 : COUNTDOWN_SECONDS);
  }

  /** A random category this game hasn't played, isn't playing and hasn't skipped, or null if there's none. */
  private unusedCategoryId(): string | null {
    const room = this.room!;
    const used = new Set([...room.categoryIds, ...(room.skippedIds ?? [])]);
    const left = CATEGORIES.filter((c) => !used.has(c.id));
    return left.length ? left[Math.floor(Math.random() * left.length)].id : null;
  }

  private clearCategory(): void {
    const room = this.room!;
    room.foundBy = [];
    room.foundOrder = [];
    room.order = [];
    room.turnIndex = -1;
    room.deadline = null;
    room.skipAt = null;
    room.lives = {};
    room.misses = undefined;
    room.wrongIds = [];
    room.roundPoints = {};
    room.log = [];
    room.skipped = null;
    room.startsAt = null;
    room.pausedLeft = null;
  }

  /** `countdown`: seconds to count down before the first turn (its clock starts after). */
  private startCategory(countdown = 0): void {
    const room = this.room!;
    this.clearCategory();
    room.phase = "turns";
    if (countdown) room.startsAt = Date.now() + countdown * 1000;
    room.foundBy = Array(getCategory(room.categoryIds[room.round])?.answers.length ?? 0).fill(null);
    // First category: random order. After that, lowest total first, with ties in random order.
    const shuffled = shuffle(room.players);
    room.order = (room.round === 0 ? shuffled : shuffled.sort((a, b) => a.score - b.score)).map((p) => p.id);
    const lives = room.settings.lives ?? DEFAULT_LIVES;
    room.lives = Object.fromEntries(room.order.map((id) => [id, lives]));
    if (this.racing()) {
      // No turns: one clock for the whole category, from the end of its countdown.
      room.deadline = Math.max(Date.now(), room.startsAt ?? 0) + (room.settings.raceTimer ?? DEFAULT_RACE_TIMER) * 1000;
      return;
    }
    this.nextTurn();
  }

  /** Whether this game is a race: everyone at once, first to name an answer gets it (never a daily pie). */
  private racing(): boolean {
    const room = this.room!;
    return room.settings.mode === "race" && !room.daily;
  }

  /**
   * In a race, after a guess or someone leaving: the category ends once every answer's found or nobody still playing
   * has a life left. (Someone who's only dropped out, maybe refreshing, still counts: the clock ends it if they don't
   * come back.)
   */
  private raceGoesOn(): void {
    const room = this.room!;
    const anyLives = room.order.some((id) => this.livesLeft(id) > 0 && !room.players.find((p) => p.id === id)?.left);
    if (room.foundBy.every((f) => f) || !anyLives) this.endCategory();
  }

  private livesLeft(id: string): number {
    return this.room!.lives?.[id] ?? 0;
  }

  private loseLife(id: string): void {
    const room = this.room!;
    room.lives = { ...room.lives, [id]: Math.max(0, this.livesLeft(id) - 1) };
  }

  /** Players still in this category (with lives left) who are connected. */
  private connectedWithLives(): string[] {
    const room = this.room!;
    return room.order.filter((id) => this.livesLeft(id) > 0 && room.players.find((p) => p.id === id)?.connected);
  }

  private currentTurn(): string | null {
    const room = this.room!;
    return room.phase === "turns" && room.turnIndex >= 0 ? (room.order[room.turnIndex] ?? null) : null;
  }

  /**
   * Pass the turn to the next player in order who has lives left and is connected, or end the category if every
   * answer is found or nobody has a life left. A player who's disconnected keeps their place and lives but is
   * skipped.
   */
  private nextTurn(): void {
    const room = this.room!;
    const allFound = room.foundBy.every((f) => f);
    const anyLives = room.order.some((id) => this.livesLeft(id) > 0);
    if (allFound || !anyLives) {
      this.endCategory();
      return;
    }
    this.giveTurn(room.turnIndex + 1);
  }

  /**
   * Give the turn to the first connected player with lives left, in turn order from position `from`. If nobody
   * with lives is connected, the turn waits on the next player with lives, with no clock running: until someone
   * comes back (see join) if the room's empty, or for a short grace period if others are here (see alarm).
   */
  private giveTurn(from: number): void {
    const room = this.room!;
    room.deadline = null;
    room.skipAt = null;
    const n = room.order.length;
    if (!n) {
      this.endCategory();
      return;
    }
    const start = ((from % n) + n) % n;
    let waitOn = -1;
    for (let step = 0; step < n; step++) {
      const i = (start + step) % n;
      if (this.livesLeft(room.order[i]) <= 0) continue;
      if (waitOn < 0) waitOn = i;
      if (room.players.find((p) => p.id === room.order[i])?.connected) {
        room.turnIndex = i;
        // (The first turn's clock starts once the countdown's over.)
        const from = Math.max(Date.now(), room.startsAt ?? 0);
        room.deadline = room.settings.timer ? from + room.settings.timer * 1000 : null;
        return;
      }
    }
    if (waitOn < 0) {
      this.endCategory();
      return;
    }
    room.turnIndex = waitOn;
    if (room.players.some((p) => p.connected)) room.skipAt = Date.now() + DISCONNECTED_TURN_GRACE_MS;
  }

  private endCategory(): void {
    const room = this.room!;
    room.phase = "reveal";
    room.turnIndex = -1;
    room.deadline = null;
    room.skipAt = null;
    room.history.push({ categoryId: room.categoryIds[room.round], foundBy: [...room.foundBy], log: [...room.log] });
  }

  /**
   * Once the last category ends, the game's over: save it right away, rather than waiting for the host to tap
   * "See final results" (they might never). Saving twice is harmless: saveGame does nothing once there's a gameId.
   */
  protected async settle(): Promise<void> {
    const room = this.room;
    if (room?.phase === "reveal" && room.round + 1 >= room.categoryIds.length && !room.gameId) await this.saveGame();
  }

  /** Save the finished game, so it shows up in each player's history. A failed save doesn't stop the game. */
  private async saveGame(): Promise<void> {
    const room = this.room!;
    if (room.gameId || !room.history.length) return;
    const players = onePerUser(room.players);
    if (!players.length) return;
    const nameOf = new Map(room.players.map((p) => [p.id, p.name]));
    if (room.daily) {
      await this.saveDaily(players[0]);
      return;
    }
    // A game played alone isn't kept: it isn't in anyone's recent games or stats.
    if (players.length < 2) return;
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveGameSummary(env, {
          gameType: "slice",
          // The settings, plus what happened in each category, so a results page can be built later.
          settings: {
            ...room.settings,
            categories: room.history.map((c) => ({
              id: c.categoryId,
              foundBy: c.foundBy.map((id) => (id ? (nameOf.get(id) ?? null) : null)),
              answers: savedAnswers(c.categoryId),
            })),
            colors: Object.fromEntries(room.players.map((p) => [p.name, p.color])),
          },
          startedAt: room.startedAt ?? Date.now(),
          finishedAt: Date.now(),
          players: players.map((p) => ({ userId: p.userId, name: p.name, score: p.score })),
        }),
      );
    } catch (err) {
      console.error("Couldn't save the game", err);
    }
  }

  /**
   * Save a finished daily pie: the game (for the all-pies answers page) and the play, with its points in each category
   * and one more player at each of those scores in the day's counts, all in one transaction.
   */
  private async saveDaily(player: Player): Promise<void> {
    const room = this.room!;
    const daily = room.daily!;
    const history = room.history.slice(0, DAILY_CATEGORIES);
    const scores = history.map((c) => {
      const answers = getCategory(c.categoryId)?.answers ?? [];
      return c.foundBy.reduce((sum, by, i) => sum + (by === player.id ? (answers[i]?.points ?? 0) : 0), 0);
    });
    const finishedAt = Date.now();
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveGameSummary(
          env,
          {
            gameType: "slice",
            settings: {
              ...room.settings,
              mode: "daily",
              day: daily.day,
              number: daily.number,
              categories: history.map((c) => ({
                id: c.categoryId,
                foundBy: c.foundBy.map((id) => (id ? player.name : null)),
                answers: savedAnswers(c.categoryId),
              })),
              colors: { [player.name]: player.color },
            },
            startedAt: room.startedAt ?? finishedAt,
            finishedAt,
            players: [{ userId: player.userId!, name: player.name, score: player.score }],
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
      console.error("Couldn't save a daily pie", err);
    }
  }

  /**
   * What everyone sees. While a category is being played, only the answers found so far are sent, in the order
   * they were found, so nobody can tell how big the rest are (or which of them is left). When the category
   * ends, every answer is sent, biggest first.
   */
  protected view(gone?: WebSocket): RoomView {
    const room = this.room!;
    const hostId = this.effectiveHostId();
    const playing = room.phase === "turns" || room.phase === "reveal";
    const category = playing ? getCategory(room.categoryIds[room.round]) : undefined;
    return {
      code: room.code,
      phase: room.phase,
      settings: {
        ...room.settings,
        lives: room.settings.lives ?? DEFAULT_LIVES,
        mode: room.settings.mode ?? "turns",
        raceTimer: room.settings.raceTimer ?? DEFAULT_RACE_TIMER,
      },
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.id === hostId,
        connected: p.connected,
        score: p.score,
        color: p.color ?? 0,
      })),
      round: room.round,
      totalRounds: room.categoryIds.length || Math.min(room.settings.rounds, CATEGORIES.length),
      categoryCount: CATEGORIES.length,
      category: category
        ? {
            id: category.id,
            title: category.title,
            measure: category.measure,
            note: category.note,
            list: category.list,
            people: !!(category.people || (category.list && LISTS[category.list].people)),
            source: category.source,
            answers: (room.phase === "reveal" ? category.answers.map((_, i) => i) : (room.foundOrder ?? [])).map((i) => {
              const a = category.answers[i];
              const by = room.foundBy[i];
              return { points: a.points, id: a.id, label: a.label, valueText: a.valueText, foundBy: by ?? undefined };
            }),
            remaining: room.phase === "reveal" ? 0 : room.foundBy.filter((f) => !f).length,
          }
        : null,
      order: room.order,
      turn: this.currentTurn(),
      deadline: room.phase === "turns" ? room.deadline : null,
      startsAt: room.phase === "turns" && room.startsAt && room.log.length === 0 ? room.startsAt : null,
      lives: room.lives ?? {},
      wrongIds: room.wrongIds,
      roundPoints: room.roundPoints,
      log: room.log,
      // Shown until the first guess in the replacement category.
      skipped: room.phase === "turns" && room.log.length === 0 ? (room.skipped ?? null) : null,
      canSkip: room.phase === "turns" && !room.daily && this.unusedCategoryId() != null,
      gameId: room.phase === "finished" ? (room.gameId ?? null) : null,
      daily: room.daily ? { day: room.daily.day, number: room.daily.number, saved: !!room.gameId } : null,
      screens: this.screens(gone).length,
    };
  }
}
