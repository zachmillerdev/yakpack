// One Betcha room (with friends): its settings, its rules and what everyone sees. Everything every game's room does the same
// way (joining, the host, TVs, going to sleep…) is in room-server.ts.
//
// The rules (src/games/betcha/settings.ts): a game is a set of face-offs, every pair of players once a round. Each
// face-off: who's playing and the category (the intro), then the two take turns bidding until one says "Prove it!";
// the players sitting out bet on it; then, after a 3-2-1, the last bidder names them against the clock. An open
// category is then judged by the host. Made it: the bidder scores the bid; fell short: the one who called it does.
// The room keeps every deadline, so phones and TVs all move on at the same moment.
import { shuffle } from "../src/lib/shuffle";
import type { ClientMessage, Faceoff, FaceoffResult, Phase, RoomView, ServerMessage, Settings } from "../src/games/betcha/protocol";
import {
  BET_POINTS,
  BET_SECONDS,
  BID_SECONDS,
  COUNTDOWN_MS,
  INTRO_MS,
  JUDGE_SECONDS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  NAME_MINUTES,
  OPEN_MAX_BID,
  ROUND_COUNTS,
} from "../src/games/betcha/settings";
import { CATEGORIES, checkAnswer, getCategory, totalOf } from "../src/games/betcha/categories";
import { nextFaceoff, type Pairing, scheduleFor, withNewcomer } from "../src/games/betcha/schedule";
import { isDue, type From, type GameMessage, RoomServer, type NewRoom, type RoomPlayer, type RoomState } from "./room-server";

interface Player extends RoomPlayer {
  proved: number;
  tried: number;
  called: number;
  bets: number;
}

/** The face-off on now: see Faceoff in protocol.ts, which is how it's shown. */
interface FaceoffState {
  category: string;
  turn: string | null;
  bid: { by: string; n: number } | null;
  namer: string | null;
  caller: string | null;
  /** Players sitting out: their bet (true: makes it), or null for no bet. Missing: not decided yet. */
  bets: Record<string, boolean | null>;
  /** What's been named: shown names and their ids, in the same order. */
  named: string[];
  namedIds: string[];
  /** Open categories: see Faceoff in protocol.ts. */
  marks: (boolean | null)[];
  judge: string | null;
  startsAt: number | null;
  deadline: number | null;
  endedAt: number | null;
  early: boolean;
  result: FaceoffResult | null;
}

interface Room extends RoomState<Player> {
  phase: Phase;
  settings: Settings;
  /** This game's face-offs and their categories, and which one we're on. */
  schedule: Pairing[];
  categories: string[];
  index: number;
  /** Categories played in this room, so the next game tries others first. */
  asked: string[];
  faceoff: FaceoffState | null;
}

/** Phases with a deadline the room acts on. */
const TIMED: Phase[] = ["intro", "bidding", "betting", "naming", "judging"];

export class BetchaRoom extends RoomServer<Player, Room, ClientMessage> {
  protected readonly game = "betcha";
  protected readonly maxPlayers = MAX_PLAYERS;
  protected readonly tvPhase = "result";

  protected newRoom(base: NewRoom): Room {
    return {
      ...base,
      phase: "lobby",
      settings: { rounds: 1, minutes: 1 },
      schedule: [],
      categories: [],
      index: 0,
      asked: [],
      faceoff: null,
    };
  }

  protected newPlayer(base: RoomPlayer & { color: number }): Player {
    return { ...base, proved: 0, tried: 0, called: 0, bets: 0 };
  }

  /** Joining mid-game: they can bet on this face-off, and face everyone in this round and the ones after it. */
  protected onJoined(player: Player): void {
    const room = this.room!;
    if (room.phase === "lobby" || room.phase === "over") return;
    const others = this.present().filter((p) => p.id !== player.id);
    room.schedule = withNewcomer(
      room.schedule,
      room.index,
      player.id,
      others.map((p) => p.id),
      room.settings.rounds,
    );
    this.pickCategories();
  }

  protected onMessage(msg: GameMessage<ClientMessage>, { player, isHost, ws }: From<Player>) {
    const room = this.room!;
    const fo = room.faceoff;
    const now = Date.now();

    switch (msg.type) {
      case "settings": {
        if (!isHost || room.phase !== "lobby") return false;
        // Only what changed comes (one tap, one setting), so two quick taps can't undo each other.
        const next = { ...room.settings, ...msg.settings };
        const rounds = ROUND_COUNTS.find((n) => n === next.rounds);
        const minutes = NAME_MINUTES.find((n) => n === next.minutes);
        if (rounds && minutes) room.settings = { rounds, minutes };
        break;
      }
      case "start":
      case "playAgain": {
        if (!isHost || (room.phase !== "lobby" && room.phase !== "over")) return false;
        if (this.present().length < MIN_PLAYERS) return false;
        this.startGame();
        break;
      }
      case "lobby": {
        if (!isHost || room.phase !== "over") return false;
        room.phase = "lobby";
        room.faceoff = null;
        room.players = room.players.filter((p) => !p.left);
        break;
      }
      case "bid": {
        if (room.phase !== "bidding" || !fo || fo.turn !== player.id) return false;
        const n = msg.n;
        if (!Number.isInteger(n) || n <= (fo.bid?.n ?? 0) || n > this.maxBid()) return false;
        fo.bid = { by: player.id, n };
        this.passTurn();
        // Nothing higher to bid: the other one can only say "Prove it!", so it's said for them.
        if (n === this.maxBid()) this.callProve(fo.turn!);
        break;
      }
      case "prove": {
        if (room.phase !== "bidding" || !fo || fo.turn !== player.id || !fo.bid || fo.bid.by === player.id) return false;
        this.callProve(player.id);
        break;
      }
      case "bet": {
        if (room.phase !== "betting" || !fo || !this.watchers().some((w) => w.id === player.id) || player.id in fo.bets) return false;
        fo.bets[player.id] = typeof msg.makes === "boolean" ? msg.makes : null;
        if (this.allBetsIn()) this.startNaming();
        break;
      }
      case "answer": {
        if (room.phase !== "naming" || !fo || fo.namer !== player.id || typeof msg.text !== "string") return false;
        if (now < (fo.startsAt ?? 0) - 250 || now > (fo.deadline ?? 0)) return false;
        const category = getCategory(fo.category);
        if (!category) return false;
        const checked = checkAnswer(category, msg.text, fo.namedIds);
        if (checked.kind === "miss") {
          if (category.answers) this.notify(ws, `${msg.text.trim().slice(0, 40)} isn't on the list`, true);
          return false;
        }
        if (checked.kind === "vague") {
          this.notify(ws, `There's more than one “${msg.text.trim().slice(0, 40)}”`, true);
          return false;
        }
        if (checked.kind === "repeat") {
          this.notify(ws, `Already got ${checked.label}`, true);
          return false;
        }
        fo.named.push(checked.label);
        fo.namedIds.push(checked.id);
        fo.marks.push(category.answers || checked.known ? true : null);
        // Enough that are sure to count: proved it, there and then.
        if (this.sure() >= (fo.bid?.n ?? Infinity)) this.endNaming(true);
        break;
      }
      case "done": {
        // Enough named, not counting any the judge has already ruled out.
        if (room.phase !== "naming" || !fo || fo.namer !== player.id || !fo.bid) return false;
        if (fo.marks.filter((m) => m !== false).length < fo.bid.n) return false;
        if (getCategory(fo.category)?.answers) return false;
        this.endNaming(true);
        break;
      }
      case "mark": {
        const naming = room.phase === "naming";
        if ((!naming && room.phase !== "judging") || !fo || fo.judge !== player.id || typeof msg.counts !== "boolean") return false;
        const at = msg.index;
        if (!Number.isInteger(at) || at < 0 || at >= fo.named.length) return false;
        // While they're naming, the judge rules on the ones not on our list, once each; changes wait for the judging.
        if (naming && fo.marks[at] !== null) return false;
        fo.marks[at] = msg.counts;
        if (!naming) break;
        if (!msg.counts) for (const s of this.ctx.getWebSockets(fo.namer!)) this.notify(s, `${player.name} ruled out ${fo.named[at]}`);
        if (this.sure() >= (fo.bid?.n ?? Infinity)) this.endNaming(true);
        break;
      }
      case "judged": {
        if (room.phase !== "judging" || !fo || fo.judge !== player.id || fo.marks.includes(null)) return false;
        this.finish();
        break;
      }
      case "next": {
        if (!isHost || room.phase !== "result") return false;
        this.startFaceoff(room.index + 1);
        break;
      }
      default:
        return false;
    }
    return true;
  }

  protected deadlines() {
    const room = this.room!;
    return TIMED.includes(room.phase) ? [room.faceoff?.deadline] : [];
  }

  protected onWake(): void {
    const room = this.room!;
    if (TIMED.includes(room.phase) && isDue(room.faceoff?.deadline)) this.timeUp();
  }

  /** Someone away doesn't hold up the bets. */
  protected onAway(): void {
    if (this.room!.phase === "betting" && this.allBetsIn()) this.startNaming();
  }

  /** Mid-game, someone removed is kept as if they'd left: the face-offs they've played still name them. */
  protected removePlayer(player: Player): void {
    if (this.room!.phase === "lobby") super.removePlayer(player);
    else this.markLeft(player);
  }

  /** What happens when the current step's time runs out. */
  private timeUp(): void {
    const room = this.room!;
    const fo = room.faceoff!;
    switch (room.phase) {
      case "intro":
        room.phase = "bidding";
        fo.deadline = Date.now() + BID_SECONDS * 1000;
        return;
      case "bidding":
        // No bid yet: the first bidder bids 1 for them. Otherwise, waiting it out is saying "Prove it!".
        if (!fo.bid) {
          fo.bid = { by: fo.turn!, n: 1 };
          this.passTurn();
        } else this.callProve(fo.turn!);
        return;
      case "betting":
        this.startNaming();
        return;
      case "naming":
        this.endNaming(false);
        return;
      case "judging":
        this.finish();
        return;
    }
  }

  /** Players in the game: everyone who hasn't left. */
  private present(): Player[] {
    return this.room!.players.filter((p) => !p.left);
  }

  /** The players sitting this face-off out, who are here to bet. */
  private watchers(): Player[] {
    const fo = this.room!.faceoff;
    const sched = this.room!.schedule[this.room!.index];
    if (!fo || !sched) return [];
    return this.present().filter((p) => p.connected && p.id !== sched.a && p.id !== sched.b);
  }

  private allBetsIn(): boolean {
    const fo = this.room!.faceoff!;
    return this.watchers().every((w) => w.id in fo.bets);
  }

  /** Answers sure to count: all of a listed category's, and an open one's on our list or ruled right. */
  private sure(): number {
    return this.room!.faceoff!.marks.filter((m) => m === true).length;
  }

  private maxBid(): number {
    const c = getCategory(this.room!.faceoff?.category ?? "");
    return (c && totalOf(c)) ?? OPEN_MAX_BID;
  }

  /** A message to one player. `miss`: their answer didn't count, so their phone buzzes. */
  private notify(ws: WebSocket, message: string, miss = false): void {
    try {
      this.tell(ws, { type: "notice", message, ...(miss && { miss }) } satisfies ServerMessage);
    } catch {
      // Closing.
    }
  }

  private startGame(): void {
    const room = this.room!;
    room.players = room.players.filter((p) => !p.left);
    const players = [...room.players].sort((a, b) => a.joinedAt - b.joinedAt);
    room.schedule = scheduleFor(
      players.map((p) => p.id),
      room.settings.rounds,
    );
    room.categories = [];
    this.pickCategories();
    for (const p of room.players) Object.assign(p, { score: 0, proved: 0, tried: 0, called: 0, bets: 0 });
    this.startFaceoff(0);
  }

  /** A category for each face-off that hasn't one: those not played in this room yet first, in a random order. */
  private pickCategories(): void {
    const room = this.room!;
    const ids = CATEGORIES.map((c) => c.id).filter((id) => !room.categories.includes(id));
    const fresh = shuffle(ids.filter((id) => !room.asked.includes(id)));
    const old = shuffle(ids.filter((id) => room.asked.includes(id)));
    room.categories.push(...[...fresh, ...old].slice(0, room.schedule.length - room.categories.length));
    room.asked = [...room.asked.filter((id) => !room.categories.includes(id)), ...room.categories].slice(-(CATEGORIES.length - 1));
  }

  /** Face-off `index`: its intro, before the bidding. Face-offs with someone who's left are skipped. */
  private startFaceoff(index: number): void {
    const room = this.room!;
    index = nextFaceoff(room.schedule, index, this.present());
    if (index < 0 || this.present().length < MIN_PLAYERS) {
      this.endGame();
      return;
    }
    room.index = index;
    room.phase = "intro";
    room.revealDone = false;
    room.faceoff = {
      category: room.categories[index],
      turn: room.schedule[index].a,
      bid: null,
      namer: null,
      caller: null,
      bets: {},
      named: [],
      namedIds: [],
      marks: [],
      judge: null,
      startsAt: null,
      deadline: Date.now() + INTRO_MS,
      endedAt: null,
      early: false,
      result: null,
    };
  }

  private passTurn(): void {
    const room = this.room!;
    const fo = room.faceoff!;
    const { a, b } = room.schedule[room.index];
    fo.turn = fo.turn === a ? b : a;
    fo.deadline = Date.now() + BID_SECONDS * 1000;
  }

  /** "Prove it!": the last bidder names them. First the bets, if anyone's sitting out to make one. */
  private callProve(caller: string): void {
    const room = this.room!;
    const fo = room.faceoff!;
    fo.caller = caller;
    fo.namer = fo.bid!.by;
    fo.turn = null;
    if (this.watchers().length) {
      room.phase = "betting";
      fo.deadline = Date.now() + BET_SECONDS * 1000;
    } else this.startNaming();
  }

  /** The 3-2-1, then naming them: answers count from `startsAt`. */
  private startNaming(): void {
    const room = this.room!;
    const fo = room.faceoff!;
    room.phase = "naming";
    // An open category's judge can rule on answers while they're named.
    if (!getCategory(fo.category)?.answers) fo.judge = this.pickJudge();
    fo.startsAt = Date.now() + COUNTDOWN_MS;
    fo.deadline = fo.startsAt + room.settings.minutes * 60_000;
  }

  /** Time's up, or enough named (`early`): a listed category's result, or an open one's judging. */
  private endNaming(early: boolean): void {
    const room = this.room!;
    const fo = room.faceoff!;
    fo.endedAt = Date.now();
    fo.early = early;
    // Nothing for a judge: a listed category, enough sure answers already, or none that aren't sure.
    if (this.sure() >= (fo.bid?.n ?? 0) || !fo.marks.includes(null)) {
      this.finish();
      return;
    }
    room.phase = "judging";
    fo.judge = this.pickJudge();
    fo.deadline = Date.now() + JUDGE_SECONDS * 1000;
  }

  /**
   * Who judges an open category: the host, unless they're the one naming; then someone sitting out, or with nobody
   * else, the one who called it.
   */
  private pickJudge(): string | null {
    const fo = this.room!.faceoff!;
    const host = this.effectiveHostId();
    const here = (id: string | null) => !!id && this.present().some((p) => p.id === id && p.connected);
    if (host && host !== fo.namer && here(host)) return host;
    return this.watchers()[0]?.id ?? fo.caller;
  }

  /** Score the face-off: the bid to whoever won it, and each bet won or lost. */
  private finish(): void {
    const room = this.room!;
    const fo = room.faceoff!;
    const category = getCategory(fo.category);
    const byId = (id: string | null) => room.players.find((p) => p.id === id);
    // Anything the judge hasn't decided (time ran out) counts; with no judging, only the sure ones do.
    const got = fo.marks.filter((m) => m === true || (m === null && room.phase === "judging")).length;
    const n = fo.bid?.n ?? 0;
    const made = got >= n;
    const namer = byId(fo.namer);
    const caller = byId(fo.caller);
    const winner = made ? namer : caller;
    if (winner) winner.score += n;
    if (namer) {
      namer.tried++;
      if (made) namer.proved++;
    }
    if (caller && !made) caller.called++;
    const bets: FaceoffResult["bets"] = [];
    for (const [playerId, makes] of Object.entries(fo.bets)) {
      const p = byId(playerId);
      if (makes === null || !p) continue;
      const points = makes === made ? BET_POINTS : -BET_POINTS;
      p.score += points;
      p.bets += points;
      bets.push({ playerId, makes, points });
    }
    fo.endedAt ??= Date.now();
    fo.deadline = null;
    fo.result = {
      made,
      got,
      winner: winner?.id ?? "",
      bets,
      missed: category?.answers?.filter((a) => !fo.namedIds.includes(a.id)).map((a) => a.name) ?? [],
      early: fo.early,
    };
    room.phase = "result";
    room.revealDone = false;
  }

  /** Someone left (or was removed): a face-off they're in can't go on, and they can't hold up the bets or the judging. */
  protected onGone(id: string): void {
    const room = this.room!;
    const fo = room.faceoff;
    if (room.phase === "lobby" || room.phase === "over" || !fo) return;
    const sched = room.schedule[room.index];
    if (this.present().length < MIN_PLAYERS) {
      this.endGame();
      return;
    }
    if (room.phase !== "result" && (sched.a === id || sched.b === id)) {
      this.startFaceoff(room.index + 1);
      return;
    }
    if (room.phase === "betting" && this.allBetsIn()) this.startNaming();
    if ((room.phase === "naming" || room.phase === "judging") && fo.judge === id) fo.judge = this.pickJudge();
  }

  private endGame(): void {
    const room = this.room!;
    room.phase = "over";
    if (room.faceoff) room.faceoff.deadline = null;
  }

  protected view(gone?: WebSocket): RoomView {
    const room = this.room!;
    const hostId = this.effectiveHostId();
    const fo = room.faceoff;
    const sched = room.schedule[room.index];
    const category = fo ? getCategory(fo.category) : undefined;
    const faceoff: Faceoff | null =
      fo && sched && category && room.phase !== "lobby"
        ? {
            index: room.index,
            count: room.schedule.length,
            round: sched.round,
            a: sched.a,
            b: sched.b,
            category: { id: category.id, title: category.title, total: totalOf(category) },
            turn: fo.turn,
            bid: fo.bid,
            maxBid: totalOf(category) ?? OPEN_MAX_BID,
            namer: fo.namer,
            caller: fo.caller,
            bets: Object.entries(fo.bets).map(([playerId, makes]) => ({ playerId, makes })),
            named: fo.named,
            marks: fo.marks,
            judge: fo.judge,
            startsAt: fo.startsAt,
            deadline: TIMED.includes(room.phase) ? fo.deadline : null,
            endedAt: fo.endedAt,
            result: fo.result,
          }
        : null;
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
          color: p.color ?? 0,
          proved: p.proved,
          tried: p.tried,
          called: p.called,
          bets: p.bets,
        })),
      faceoff,
      schedule: room.phase === "lobby" ? [] : room.schedule,
      screens: this.screens(gone).length,
      revealDone: room.phase === "result" && !!room.revealDone,
    };
  }
}
