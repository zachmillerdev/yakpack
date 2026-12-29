// One Hivemind room (with friends): its settings, its rules and what everyone sees. Everything every game's room does the
// same way (joining, the host, TVs, going to sleep…) is in room-server.ts.
//
// The rules (src/games/hivemind/rules.ts): a category a round ("A pizza topping"). Everyone locks in an answer and a bet
// from 1 to the number of rounds, each used once a game. Once everyone's in, or time's up, the answers show with the same
// ones grouped. Matching pays the bet for an answer someone else gave, times how many gave it; Unique, for one nobody else did. The host has the
// final say: which answers match, or in Unique, who scores. Scores are always worked out from every round's answers, so a ruling changes them there and then.
import { shuffle } from "../src/lib/shuffle";
import { CATEGORIES } from "../src/games/hivemind/categories";
import type { ClientMessage, Phase, RoomView, Settings } from "../src/games/hivemind/protocol";
import { type Answer, betsLeft, groupAnswers, newAnswer, pointsOf, ruleOn } from "../src/games/hivemind/rules";
import { ANSWER_MAX_CHARS, ANSWER_SECONDS, GAME, MAX_PLAYERS, MIN_PLAYERS, MODES, ROUND_COUNTS } from "../src/games/hivemind/settings";
import { isDue, type From, type GameMessage, RoomServer, type NewRoom, type RoomPlayer, type RoomState } from "./room-server";

interface Room extends RoomState<RoomPlayer> {
  phase: Phase;
  settings: Settings;
  /** This game's categories, and which round we're on. */
  categories: string[];
  index: number;
  /** Categories asked in this room, oldest first, so the next game tries others first. */
  asked: string[];
  /** Every round's answers so far, this one's last (grouped once it's revealed). */
  rounds: Answer[][];
  /** Who was here when the round ended, without an answer. */
  missed?: string[];
  deadline: number | null;
}

/** How long a host who drops out mid-game keeps the controls. */
const GAME_HOST_GRACE_MS = 20 * 1000;

export class HivemindRoom extends RoomServer<RoomPlayer, Room, ClientMessage> {
  readonly game = GAME;
  protected readonly maxPlayers = MAX_PLAYERS;
  protected readonly minPlayers = MIN_PLAYERS;

  protected newRoom(base: NewRoom): Room {
    return {
      ...base,
      phase: "lobby",
      settings: { mode: "match", rounds: 10, seconds: 45 },
      categories: [],
      index: 0,
      asked: [],
      rounds: [],
      deadline: null,
    };
  }

  protected newPlayer(base: RoomPlayer & { color: number }): RoomPlayer {
    return base;
  }

  protected onMessage(msg: GameMessage<ClientMessage>, { player, isHost }: From<RoomPlayer>) {
    const room = this.room!;
    switch (msg.type) {
      case "settings": {
        if (!isHost || room.phase !== "lobby") return false;
        // Only what changed comes (one tap, one setting), so two quick taps can't undo each other.
        const next = { ...room.settings, ...msg.settings };
        const mode = MODES.find((m) => m === next.mode);
        const rounds = ROUND_COUNTS.find((n) => n === next.rounds);
        const seconds = ANSWER_SECONDS.find((s) => s === next.seconds);
        if (mode && rounds && seconds) room.settings = { mode, rounds, seconds };
        break;
      }
      case "answer": {
        if (room.phase !== "round" || msg.index !== room.index || Date.now() > (room.deadline ?? 0)) return false;
        const answers = room.rounds[room.index]!;
        if (answers.some((a) => a.playerId === player.id) || typeof msg.text !== "string") return false;
        const text = msg.text.replace(/\s+/g, " ").trim().slice(0, ANSWER_MAX_CHARS).trimEnd();
        if (!text || !this.betsOf(player.id).includes(msg.bet)) return false;
        answers.push(newAnswer(player.id, text, msg.bet));
        this.revealIfAllIn();
        break;
      }
      case "match":
      case "count":
      case "rule": {
        if (!isHost || room.phase !== "reveal") return false;
        if (msg.type === "rule" && typeof msg.scores !== "boolean") return false;
        if (msg.type === "count" && typeof msg.counts !== "boolean") return false;
        const before = room.rounds[room.index]!;
        const after = ruleOn(before, msg, room.settings.mode);
        if (after === before) return false;
        room.rounds[room.index] = after;
        this.addUp();
        break;
      }
      case "next": {
        if (!isHost || (room.phase !== "reveal" && room.phase !== "scores")) return false;
        // The last round's points go up on the final standings.
        if (room.index + 1 >= room.categories.length) room.phase = "over";
        else if (room.phase === "reveal") room.phase = "scores";
        else this.ask(room.index + 1);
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
    return this.room!.phase === "round" ? [this.room!.deadline, this.allDoneAt(this.answered)] : [];
  }

  protected onWake(): void {
    if (this.room!.phase === "round" && isDue(this.room!.deadline)) this.reveal();
    this.revealIfAllIn();
  }

  /** Mid-game, someone removed is kept as if they'd left: their answers still have a name. */
  protected removePlayer(player: RoomPlayer): void {
    if (this.room!.phase === "lobby") super.removePlayer(player);
    else this.markLeft(player);
  }

  /** Mid-game, everyone's waiting on the host's taps. */
  protected hostGraceMs(): number {
    return this.betweenGames() ? super.hostGraceMs() : GAME_HOST_GRACE_MS;
  }

  /** Someone left: they might have been the last one the others were waiting for. */
  protected onGone(): void {
    this.revealIfAllIn();
  }

  private answered = (p: RoomPlayer): boolean => this.room!.rounds[this.room!.index]!.some((a) => a.playerId === p.id);

  private revealIfAllIn(): void {
    if (this.room!.phase === "round" && this.allDone(this.answered)) this.reveal();
  }

  /** The bets a player has for the round that's on. */
  private betsOf(playerId: string): number[] {
    const room = this.room!;
    return betsLeft(room.rounds.slice(0, room.index), playerId, room.categories.length);
  }

  protected startGame(): void {
    const room = this.room!;
    const fresh = shuffle(CATEGORIES.filter((c) => !room.asked.includes(c)));
    // Not enough new ones left: the ones asked longest ago.
    room.categories = [...fresh, ...room.asked].slice(0, room.settings.rounds);
    room.asked = [...room.asked.filter((c) => !room.categories.includes(c)), ...room.categories];
    room.players = room.players.filter((p) => !p.left);
    for (const p of room.players) p.score = 0;
    room.rounds = [];
    this.ask(0);
  }

  private ask(index: number): void {
    const room = this.room!;
    room.index = index;
    room.rounds[index] = [];
    room.phase = "round";
    room.deadline = Date.now() + room.settings.seconds * 1000;
  }

  /** Everyone's in, or time's up: group the same answers and show them. */
  private reveal(): void {
    const room = this.room!;
    room.missed = room.players.filter((p) => !p.left && !this.answered(p)).map((p) => p.id);
    room.phase = "reveal";
    room.deadline = null;
    room.rounds[room.index] = groupAnswers(room.rounds[room.index]!, room.settings.mode);
    this.addUp();
  }

  private addUp(): void {
    for (const p of this.room!.players) p.score = this.scoresOf(p.id).reduce((sum, n) => sum + n, 0);
  }

  /** What a player scored in each round that's been revealed. */
  private scoresOf(playerId: string): number[] {
    const { rounds, phase, index } = this.room!;
    return rounds.slice(0, phase === "round" ? index : undefined).map((answers) => pointsOf(answers, playerId));
  }

  protected view(gone?: WebSocket): RoomView {
    const room = this.room!;
    const hostId = this.effectiveHostId();
    const inGame = room.phase !== "lobby";
    const answers = room.rounds[room.index] ?? [];
    const byId = new Map(room.players.map((p) => [p.id, p]));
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
          right: inGame ? this.scoresOf(p.id).filter(Boolean).length : 0,
          answered: room.phase === "round" && answers.some((a) => a.playerId === p.id),
          color: p.color ?? 0,
        })),
      index: room.index,
      count: inGame ? room.categories.length : room.settings.rounds,
      category: inGame ? (room.categories[room.index] ?? null) : null,
      deadline: room.phase === "round" ? room.deadline : null,
      mine: null,
      bets: [],
      answers:
        room.phase === "reveal" || room.phase === "scores" || room.phase === "over"
          ? answers.map((a) => ({ ...a, name: byId.get(a.playerId)?.name ?? "Someone", color: byId.get(a.playerId)?.color ?? 0 }))
          : [],
      missed: room.phase === "reveal" ? (room.missed ?? []) : [],
      ready: this.readyCheck(),
      screens: this.screens(gone).length,
    };
  }

  /** While answering, each player also sees their own answer and the bets they have. */
  protected viewFor(gone?: WebSocket): (playerId: string) => RoomView {
    const view = this.view(gone);
    const room = this.room!;
    if (room.phase !== "round") return () => view;
    return (playerId) => {
      if (!playerId) return view;
      const mine = room.rounds[room.index]!.find((a) => a.playerId === playerId);
      return { ...view, mine: mine ? { text: mine.text, bet: mine.bet } : null, bets: this.betsOf(playerId) };
    };
  }
}
