// The browser side of a multiplayer room: one WebSocket to the room's server, kept alive through the drops
// phones are prone to. Shared by every game with rooms (Ballpark, Slice).
import { useCallback, useEffect, useRef, useState } from "react";
import { bookmarkCookie, type SavedMessage } from "../dbBookmark";
import { ensureLatestVersion } from "../version";
import { ensureSession } from "../session";
import { serverNow, syncClock } from "./clock";
import { PING, PONG } from "./heartbeat";
import type { MovedMessage } from "./switch";
import type { TicketStore } from "./tickets";

/** `replaced`: the room was opened in another tab (or window), which took over. This one waits (see `playHere`). */
export type ConnectionStatus = "connecting" | "open" | "reconnecting" | "replaced" | "closed";

/** What every game's room server can send. */
export type ServerMessage<View, Err> =
  | { type: "welcome"; playerId: string; token: string }
  | { type: "state"; room: View; you: string; /** The server's clock as it was sent (see clock.ts). */ now?: number }
  | { type: "error"; error: Err }
  /** `miss`: an answer of yours that didn't count (a phone plays a sound for it). `rejected`: that answer, if it isn't on the list. */
  | { type: "notice"; message: string; miss?: boolean; rejected?: string }
  /** The room saved the game: the database bookmark to read from from now on (worker/db.ts). */
  | SavedMessage
  | MovedMessage;

export interface RoomConnection<View, Client, Err> {
  room: View | null;
  you: string | null;
  status: ConnectionStatus;
  /** Set when the server refused us or removed us. The connection stays closed. */
  error: Err | null;
  /** The latest message the server sent just to you (like "Already taken"), with when it arrived. */
  notice: { message: string; at: number; miss?: boolean; rejected?: string } | null;
  /** Something you sent hasn't been confirmed by the server yet (usually for a split second). */
  sending: boolean;
  send: (msg: Client) => void;
  leave: () => void;
  /** After being replaced by another tab: take the room back to this one. */
  playHere: () => void;
  /** The host moved the room to another game: where to (the connection stays closed). */
  moved: MovedMessage | null;
}

export interface RoomSocketOptions<View> {
  code: string;
  name: string;
  /** The WebSocket address, like /api/ballpark/rooms/KQTR/ws. */
  path: string;
  tickets: TicketStore;
  /**
   * Which screen the room is on, like "reveal:3". Something sent while disconnected is only delivered if the
   * room is still on the screen it was sent from, so a late tap can't skip ahead or answer the wrong question.
   */
  screenKey: (room: View) => string;
  /** Any other message the game's server sends (Dibs' "claimed"). */
  onMessage?: (msg: { type: string }) => void;
  /** Connect as a TV showing the room (see /tv), not as a player: no name, and nothing to reconnect as. */
  screen?: boolean;
}

/**
 * How often to check the connection is alive, and how long to wait for the answer. Cloudflare closes a WebSocket
 * that's been silent for 100 seconds, so the ping also keeps an idle connection open, including in a background
 * tab (where browsers may slow timers to about once a minute, still often enough).
 */
const HEARTBEAT_MS = 25_000;
const PONG_TIMEOUT_MS = 10_000;
/** A tap made while offline is sent once we're back, unless it's older than this. */
const QUEUE_MAX_AGE_MS = 15_000;
/**
 * How long the server has to confirm a message before the connection counts as dead. Each message is followed by a
 * ping: the pong comes back after the server has read the message, so it confirms the message arrived.
 */
const CONFIRM_MS = 4_000;
/** The close code a room server uses when the same player connects again (another tab): this one has been replaced. */
const REPLACED = 4001;
/** Said when something sent while disconnected can't be delivered, because the room has moved on. */
const LOST_NOTICE = "Lost connection, so that didn't go through.";

interface Queued<C> {
  msg: C;
  /** The screen it was sent from (see `screenKey`): it only goes through if the room is still on that screen. */
  screen: string | undefined;
  at: number;
  /** Sent over a connection that then died: the server may have had it after all, so losing it isn't reported. */
  maybeDelivered?: boolean;
}

interface InFlight<C> extends Queued<C> {
  /** The ping sent right after it: once that ping's pong is back, the server has it. */
  ping: number;
}

/**
 * Connects to a Ballpark room over a WebSocket and keeps the latest room state.
 *
 * Phones drop connections a lot (screen locks, app switches, Wi-Fi to cellular), so this:
 * - reconnects automatically, and right away when the page comes back into view,
 * - pings the server now and then, even in a background tab, so an idle connection isn't closed, and reconnects
 *   if no answer comes back (a connection can look open when it's actually dead),
 * - keeps trying for as long as the page is open (backing off to every 10 seconds),
 * - holds on to anything you send while disconnected and sends it once reconnected, so a tap isn't lost,
 * - follows everything it sends with a ping, and if the pong doesn't come back soon, reconnects and sends it again
 *   (a connection can die without saying so, and anything sent into it is lost).
 */
export function useRoomSocket<View, Client, Err extends string>(options: RoomSocketOptions<View>): RoomConnection<View, Client, Err> {
  const { code, name, path, tickets, screenKey, screen = false } = options;
  const onMessage = useRef(options.onMessage);
  onMessage.current = options.onMessage;
  const [room, setRoom] = useState<View | null>(null);
  const [you, setYou] = useState<string | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [error, setError] = useState<Err | null>(null);
  const [notice, setNotice] = useState<{ message: string; at: number; miss?: boolean; rejected?: string } | null>(null);
  const [moved, setMoved] = useState<MovedMessage | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const stopped = useRef(false);
  const latest = useRef<View | null>(null);
  const queue = useRef<Queued<Client>[]>([]);
  const inFlight = useRef<InFlight<Client>[]>([]);
  const [sending, setSending] = useState(false);
  const sendNow = useRef<((msg: Client) => void) | null>(null);
  const takeBack = useRef<(() => void) | null>(null);

  useEffect(() => {
    stopped.current = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let pongTimer: ReturnType<typeof setTimeout> | undefined;
    let confirmTimer: ReturnType<typeof setTimeout> | undefined;
    // Pings sent and pongs received on the current connection. Pongs come back in order.
    let pings = 0;
    let pongs = 0;
    // Another tab took over (the server allows one connection per player): wait, rather than take it back, or the two
    // tabs would keep knocking each other off.
    let replaced = false;

    const syncSending = () => setSending(inFlight.current.length + queue.current.length > 0);

    const ping = (ws: WebSocket) => {
      ws.send(PING);
      pings += 1;
    };

    /** Send a message, then a ping, and wait for the pong to confirm it arrived. */
    const deliver = (ws: WebSocket, item: Queued<Client>) => {
      ws.send(JSON.stringify(item.msg));
      ping(ws);
      inFlight.current = [...inFlight.current, { ...item, ping: pings }];
      syncSending();
      if (!confirmTimer) confirmTimer = setTimeout(unconfirmed, CONFIRM_MS);
    };

    /** No pong in time: the connection is dead. Keep what wasn't confirmed, to send again once reconnected. */
    const unconfirmed = () => {
      confirmTimer = undefined;
      if (inFlight.current.length) reconnectNow();
    };

    /** The connection is gone: what was sent but not confirmed goes back in the queue (it may not have arrived). */
    const requeue = () => {
      clearTimeout(confirmTimer);
      confirmTimer = undefined;
      const lost = inFlight.current.map(({ msg, screen, at }) => ({ msg, screen, at, maybeDelivered: true }));
      inFlight.current = [];
      queue.current = [...lost, ...queue.current].slice(-5);
    };

    takeBack.current = () => {
      if (!replaced || stopped.current) return;
      replaced = false;
      attempt = 0;
      setStatus("reconnecting");
      connect();
    };

    sendNow.current = (msg) => {
      if (replaced) return; // the other tab has the room
      const r = latest.current;
      const item = { msg, screen: r ? screenKey(r) : undefined, at: Date.now() };
      const ws = socket.current;
      if (ws?.readyState === WebSocket.OPEN) {
        deliver(ws, item);
        return;
      }
      // Not connected right now: keep it, and send it once we're back (see flush).
      queue.current = [...queue.current, item].slice(-5);
      syncSending();
    };

    const connect = () => {
      clearTimeout(retry);
      clearTimeout(pongTimer);
      const ticket = tickets.load(code);
      const params = new URLSearchParams(screen ? { screen: "1" } : { name: ticket?.name ?? name, token: ticket?.token ?? "" });
      const scheme = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${scheme}://${location.host}${path}?${params}`);
      socket.current = ws;
      pings = 0;
      pongs = 0;

      ws.onopen = () => {
        attempt = 0;
      };
      ws.onmessage = (event) => {
        // Any message at all means the connection is alive.
        clearTimeout(pongTimer);
        if (event.data === PONG) {
          pongs += 1;
          confirm();
          return;
        }
        let msg: ServerMessage<View, Err>;
        try {
          msg = JSON.parse(String(event.data)) as ServerMessage<View, Err>;
        } catch {
          return;
        }
        if (msg.type === "welcome") {
          tickets.save(code, { name: ticket?.name ?? name, token: msg.token });
          setYou(msg.playerId);
        } else if (msg.type === "state") {
          if (typeof msg.now === "number") syncClock(msg.now);
          latest.current = msg.room;
          setRoom(msg.room);
          setYou(msg.you);
          setStatus("open");
          flush(ws, msg.room);
        } else if (msg.type === "error") {
          stopped.current = true;
          tickets.forget(code);
          setError(msg.error);
          setStatus("closed");
        } else if (msg.type === "notice") {
          setNotice({ message: msg.message, at: Date.now(), miss: msg.miss, rejected: msg.rejected });
        } else if (msg.type === "saved") {
          // So the pages opened next (like the results) read a database copy that already has the game.
          document.cookie = bookmarkCookie(msg.bookmark);
        } else if (msg.type === "moved") {
          // This room's done: everyone goes to the other game's room.
          stopped.current = true;
          tickets.forget(code);
          setMoved(msg);
          setStatus("closed");
        } else {
          onMessage.current?.(msg);
        }
      };
      ws.onclose = (event) => {
        if (socket.current !== ws) return;
        clearTimeout(pongTimer);
        requeue();
        if (stopped.current) {
          setStatus("closed");
          return;
        }
        if (event.code === REPLACED) {
          replaced = true;
          socket.current = null;
          queue.current = [];
          syncSending();
          setStatus("replaced");
          return;
        }
        // Lost connection (sleep, network blip, deploy): try again with backoff, for as long as the page is open.
        setStatus("reconnecting");
        attempt += 1;
        retry = setTimeout(connect, Math.min(1000 * 2 ** (attempt - 1), 10000));
      };
    };

    /** Messages up to the latest pong have arrived. */
    const confirm = () => {
      if (!inFlight.current.length) return;
      inFlight.current = inFlight.current.filter((m) => m.ping > pongs);
      if (!inFlight.current.length) {
        clearTimeout(confirmTimer);
        confirmTimer = undefined;
      }
      syncSending();
    };

    /** Send what was tapped while offline, if the room is still on the same screen. Say so if it can't be. */
    const flush = (ws: WebSocket, current: View) => {
      const waiting = queue.current;
      if (!waiting.length) return;
      queue.current = [];
      let lost = false;
      for (const q of waiting) {
        if (q.screen === screenKey(current) && Date.now() - q.at < QUEUE_MAX_AGE_MS) deliver(ws, q);
        else if (!q.maybeDelivered) lost = true;
      }
      syncSending();
      if (lost) setNotice({ message: LOST_NOTICE, at: Date.now() });
    };

    /** Drop the current connection (it may be dead without knowing it) and start a fresh one now. */
    const reconnectNow = () => {
      if (stopped.current || replaced) return;
      const old = socket.current;
      socket.current = null; // so the old socket's close handler doesn't schedule its own retry
      old?.close();
      requeue();
      attempt = 0;
      setStatus("reconnecting");
      connect();
    };

    /**
     * Ask the server for a "pong". No answer in time means the connection is dead. In a background tab the ping
     * still goes out (it keeps the connection from idling out), but a late answer there isn't treated as dead:
     * the browser may just be slowing the page down. Coming back to the page checks again.
     */
    const check = () => {
      if (stopped.current || replaced) return;
      const ws = socket.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        reconnectNow();
        return;
      }
      if (ws.readyState !== WebSocket.OPEN) return; // still connecting
      ping(ws);
      clearTimeout(pongTimer);
      if (!document.hidden) pongTimer = setTimeout(reconnectNow, PONG_TIMEOUT_MS);
    };

    const heartbeat = setInterval(check, HEARTBEAT_MS);
    // Coming back to the tab or app, or back online: check straight away instead of waiting.
    const onVisible = () => !document.hidden && check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", check);

    // Get a session cookie first, so the room knows who this is and can save the game to their history; and a page
    // left open since an older deploy reloads first, so it speaks the room's current language.
    void Promise.all([ensureSession(), ensureLatestVersion()]).then(() => {
      if (!stopped.current) connect();
    });
    return () => {
      stopped.current = true;
      clearTimeout(retry);
      clearTimeout(pongTimer);
      clearTimeout(confirmTimer);
      sendNow.current = null;
      takeBack.current = null;
      clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", check);
      socket.current?.close();
      socket.current = null;
    };
    // path, tickets, screenKey and screen never change for a game, so they are left out here.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [code, name]);

  const send = useCallback((msg: Client) => sendNow.current?.(msg), []);

  const leave = useCallback(() => {
    stopped.current = true;
    queue.current = [];
    inFlight.current = [];
    setSending(false);
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "leave" }));
    tickets.forget(code);
    ws?.close();
    // tickets never changes for a game.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const playHere = useCallback(() => takeBack.current?.(), []);

  return { room, you, status, error, notice, sending, send, leave, playHere, moved };
}

/** The time on the room server's clock (see clock.ts), updated a few times a second while `active`. For countdowns. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(serverNow()), 250);
    return () => clearInterval(id);
  }, [active]);
  return now;
}
