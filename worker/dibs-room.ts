// One Dibs room (with friends): its settings, its rules and what everyone sees. Everything every game's room does the same
// way (joining, the host, TVs, going to sleep…) is in room-server.ts.
//
// The rules: everyone sees the same grid at once and races to find words. The first to send a word calls dibs on it:
// it's theirs, and nobody else can score it. Or, if the host picks Share, everyone who finds a word scores it, and a
// word only one player found scores double once the round is over. The round ends when the clock runs out. Then:
// standings, who found the hidden word (if anyone), and the best theme words nobody claimed.
import {
  findersOf,
  type Claim,
  type ClaimResult,
  type ClientMessage,
  type Phase,
  type RoomView,
  type ServerMessage,
  type Settings,
} from "../src/games/dibs/protocol";
import { COUNTDOWN_SECONDS, GAME, MAX_PLAYERS, MODES, RARE_TIMES, ROUND_SECONDS, SIZES } from "../src/games/dibs/settings";
import { saveGameSummary } from "./history";
import { bestMissed, gridById, publicGrid, randomGrid, wordPoints } from "./dibs-data";
import { announceSaved } from "./db";
import { isDue, type From, type GameMessage, onePerUser, RoomServer, type NewRoom, type RoomPlayer, type RoomState } from "./room-server";

type Player = RoomPlayer;

interface Room extends RoomState<Player> {
  phase: Phase;
  settings: Settings;
  /** The round's grid, by id (see dibs-data.ts). */
  gridId: string | null;
  /** Themes played in this room, so the next round tries a different one. */
  themes: string[];
  claims: Claim[];
  deadline: number | null;
  startedAt?: number;
  /** The host skipped this round's reveal (for everyone). */
  revealSkipped?: boolean;
  /** The host set reveals to play fast (for everyone), until they set them back: it carries over to later rounds. */
  revealFast?: boolean;
}

export class DibsRoom extends RoomServer<Player, Room, ClientMessage> {
  protected readonly game = GAME;
  protected readonly maxPlayers = MAX_PLAYERS;
  protected readonly tvPhase = "over";

  protected newRoom(base: NewRoom): Room {
    return {
      ...base,
      phase: "lobby",
      settings: { mode: "dibs", size: 5, seconds: 120 },
      gridId: null,
      themes: [],
      claims: [],
      deadline: null,
      gameId: null,
    };
  }

  protected newPlayer(base: RoomPlayer & { color: number }): Player {
    return base;
  }

  protected onMessage(msg: GameMessage<ClientMessage>, { player, isHost, ws }: From<Player>) {
    const room = this.room!;
    switch (msg.type) {
      case "settings": {
        if (!isHost || room.phase === "playing") return false;
        // Only what changed comes (one tap, one setting), so two quick taps can't undo each other.
        const next = { ...room.settings, ...msg.settings };
        const size = SIZES.find((s) => s === next.size);
        const seconds = ROUND_SECONDS.find((s) => s === next.seconds);
        const mode = MODES.find((m) => m === next.mode) ?? this.mode();
        if (size && seconds) room.settings = { mode, size, seconds };
        break;
      }
      case "start":
      case "playAgain": {
        if (!isHost || room.phase === "playing") return false;
        this.startRound();
        break;
      }
      case "claim": {
        if (room.phase !== "playing" || !room.deadline || Date.now() > room.deadline) return false;
        if (Date.now() < (room.startedAt ?? 0)) return false; // still counting down
        const word = String(msg.word ?? "")
          .toLowerCase()
          .replace(/[^a-z]/g, "");
        const grid = this.grid();
        if (!grid) return false;
        const reply = (claim: ClaimResult) => this.tell(ws, { type: "claimed", claim } satisfies ServerMessage);
        if (!grid.words.includes(word)) {
          reply({ word, result: "not_in_grid" });
          return false;
        }
        // The room handles one message at a time, so whoever's message arrives first gets the word. (In Share,
        // everyone who finds it scores it too.)
        const already = room.claims.find((c) => c.word === word);
        if (already && !findersOf(already).includes(player.id) && this.mode() === "share") {
          already.also = [...(already.also ?? []), player.id];
          player.score += already.points;
          reply({ word, result: "yours" });
          break;
        }
        if (already) {
          reply(findersOf(already).includes(player.id) ? { word, result: "yours" } : { word, result: "taken", by: already.by });
          return false;
        }
        const points = wordPoints(grid, word);
        room.claims.unshift({ word, by: player.id, points, theme: grid.themeWords.includes(word), hidden: word === grid.hidden });
        player.score += points;
        reply({ word, result: "yours" });
        break;
      }
      case "skipReveal": {
        if (!isHost || room.phase !== "over") return false;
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
    return this.room!.phase === "playing" ? [this.room!.deadline] : [];
  }

  /** The clock ran out. */
  protected async onWake(): Promise<void> {
    if (this.room!.phase === "playing" && isDue(this.room!.deadline)) await this.endRound();
  }

  /** Dibs or Share (a room from before Share was added is Dibs). */
  private mode(): Settings["mode"] {
    return this.room?.settings.mode ?? "dibs";
  }

  private grid(): ReturnType<typeof publicGrid> | null {
    const record = this.room?.gridId ? gridById(this.room.gridId) : null;
    return record ? publicGrid(record) : null;
  }

  private startRound(): void {
    const room = this.room!;
    const record = randomGrid(room.settings.size, room.themes.slice(-6));
    room.gridId = record.id;
    room.themes.push(record.theme);
    room.claims = [];
    room.gameId = null;
    room.revealSkipped = false;
    room.revealDone = false;
    room.players = room.players.filter((p) => !p.left);
    for (const p of room.players) p.score = 0;
    room.phase = "playing";
    // The clock starts after the 3-2-1 countdown.
    room.startedAt = Date.now() + COUNTDOWN_SECONDS * 1000;
    room.deadline = room.startedAt + room.settings.seconds * 1000;
  }

  private async endRound(): Promise<void> {
    const room = this.room!;
    room.phase = "over";
    room.deadline = null;
    // Share: a word only one player found scores double (not the hidden word, worth plenty already).
    if (this.mode() === "share") {
      for (const c of room.claims) {
        if (c.also?.length || c.hidden) continue;
        const finder = room.players.find((p) => p.id === c.by);
        if (finder) finder.score += c.points * (RARE_TIMES - 1);
        c.points *= RARE_TIMES;
        c.rare = true;
      }
    }
    const grid = this.grid();
    const players = room.players.filter((p) => !p.left && (p.score > 0 || p.connected));
    const saved = onePerUser(players);
    // A game played alone isn't kept: it isn't in anyone's recent games or stats.
    if (!grid || saved.length < 2) return;
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveGameSummary(env, {
          gameType: GAME,
          // Only what the stats need (with the players' scores and places): the words stay in the room, for its
          // "All words", until the next round.
          settings: {
            mode: "friends",
            size: room.settings.size,
            seconds: room.settings.seconds,
            ...(this.mode() === "share" && { share: true }),
          },
          startedAt: room.startedAt ?? Date.now(),
          finishedAt: Date.now(),
          players: saved.map((p) => ({ userId: p.userId, name: p.name, score: p.score })),
        }),
      );
    } catch (err) {
      console.error("Couldn't save a Dibs game", err);
    }
  }

  protected view(gone?: WebSocket): RoomView {
    const room = this.room!;
    const hostId = this.effectiveHostId();
    const grid = room.phase !== "lobby" ? this.grid() : null;
    const over = room.phase === "over";
    const claimed = new Set(room.claims.map((c) => c.word));
    return {
      code: room.code,
      phase: room.phase,
      settings: { ...room.settings, mode: this.mode() },
      players: room.players
        .filter((p) => !p.left)
        .map((p) => ({ id: p.id, name: p.name, isHost: p.id === hostId, connected: p.connected, score: p.score, color: p.color ?? 0 })),
      grid,
      claims: room.claims,
      startsAt: room.phase === "playing" ? (room.startedAt ?? null) : null,
      deadline: room.phase === "playing" ? room.deadline : null,
      hiddenBy: over && grid ? (room.claims.find((c) => c.word === grid.hidden)?.by ?? null) : null,
      missed: over && grid ? bestMissed(grid, claimed) : [],
      gameId: over ? (room.gameId ?? null) : null,
      revealSkipped: over && !!room.revealSkipped,
      revealDone: over && !!room.revealDone,
      revealFast: !!room.revealFast,
      screens: this.screens(gone).length,
    };
  }
}
