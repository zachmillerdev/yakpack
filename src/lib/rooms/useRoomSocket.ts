// The browser side of a multiplayer room: one WebSocket to the room's server, kept alive through the drops
// phones are prone to. Shared by every game with rooms (Ballpark, Slice).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bookmarkCookie, type SavedMessage } from "../dbBookmark";
import { friendsMessage } from "../friends/api";
import type { FriendsMessage } from "../friends/types";
import { ensureLatestVersion } from "../version";
import { ensureSession } from "../session";
import { serverNow, syncClock } from "./clock";
import { PING, PONG } from "./heartbeat";
import { Patience, retryDelay } from "./patience";
import type { MovedMessage } from "./switch";
import type { TicketStore } from "./tickets";

/** `replaced`: the room was opened in another tab (or window), which took over. This one waits (see `playHere`). */
export type ConnectionStatus = "connecting" | "open" | "reconnecting" | "replaced" | "closed";

/** What every game's room server can send. */
export type ServerMessage<View, Err> =
  | { type: "welcome"; playerId: string; token: string }
  | { type: "state"; room: View; you: string; /** The server's clock as it was sent (see clock.ts). */ now?: number }
  | { type: "error"; error: Err }
  /** `miss`: an answer of yours that didn't count (a phone plays a sound for it). */
  | { type: "notice"; message: string; miss?: boolean }
  /** What happened to a message of yours, by its number: done, or refused. Comes after the state it led to. */
  | { type: "done"; seq: number; ok: boolean }
  /** The room saved the game: the database bookmark to read from from now on (worker/db.ts). */
  | SavedMessage
  /** Someone here did something about being friends with you. */
  | FriendsMessage
  | MovedMessage;

export interface RoomConnection<View, Client, Err> {
  /** The latest from the room, with what you've just done already in it (predict.ts). */
  room: View | null;
  you: string | null;
  status: ConnectionStatus;
  /** Set when the server refused us or removed us. The connection stays closed. */
  error: Err | null;
  /** The latest message the server sent just to you (like "Already taken"), with when it arrived. */
  notice: { message: string; at: number; miss?: boolean } | null;
  /** What you've sent that the room hasn't answered yet, oldest first. For buttons that have to wait (see isPending). */
  pending: Client[];
  /** The last thing you did that didn't go through, to tell you (Failed.tsx). */
  failed: { message: string; at: number } | null;
  send: (msg: Client) => void;
  leave: () => void;
  /** After being replaced by another tab: take the room back to this one. */
  playHere: () => void;
  /** The host moved the room to another game: where to (the connection stays closed). */
  moved: MovedMessage | null;
}

export interface RoomSocketOptions<View, Client> {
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
  /** What a message will do to the room, to show it straight away (predict.ts). */
  predict?: (room: View, msg: Client, you: string) => View;
  /** Any other message the game's server sends (Dibs' "claimed"). */
  onMessage?: (msg: { type: string }) => void;
  /** Connect as a TV showing the room (see /tv), not as a player: no name, and nothing to reconnect as. */
  screen?: boolean;
}

/**
 * How often to check the connection is alive: often while you're looking, as someone only watching has no other way to
 * notice it's dead. (The room sleeps through pings.) Cloudflare closes a WebSocket that's been silent for 100 seconds, so
 * the ping also keeps an idle connection open, including in a background tab (where browsers may slow timers to about
 * once a minute, still often enough).
 */
const HEARTBEAT_MS = 8_000;
const HIDDEN_HEARTBEAT_MS = 24_000;
/** How long a new connection has to hear from the room, before trying another. */
const CONNECT_MS = 10_000;
/** A tap made while offline is sent once we're back, unless it's older than this. */
const QUEUE_MAX_AGE_MS = 15_000;
/** The close code a room server uses when the same player connects again (another tab): this one has been replaced. */
const REPLACED = 4001;
/** Said when something sent while disconnected can't be delivered, because the room has moved on. */
const LOST = "Lost connection, so that didn't go through.";
/** Said when the room refused something. */
const REFUSED = "That didn't go through. Try again.";
/** Said when an answer got there after its question was over. */
const TOO_LATE = "Too late, that didn't count.";
/** The messages that TOO_LATE is for. A tap on Next that comes late has got what it wanted. */
const ANSWERS = new Set(["guess", "answer", "claim", "bid", "bet"]);
/** The room has a message (its pong's back) but hasn't said how it went: stop waiting after this long. */
const NO_ANSWER_MS = 5_000;

interface Queued<C> {
  /** Its number, which the room's answer to it has. */
  n: number;
  msg: C;
  /** The screen it was sent from (see `screenKey`): it only goes through if the room is still on that screen. */
  screen: string | undefined;
  at: number;
  /** Sent over a connection that then died: the server may have had it after all, so losing it isn't reported. */
  maybeDelivered?: boolean;
  /** The screen showed it straight away. */
  predicted?: boolean;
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
 *   if no answer comes back in a few seconds (a connection can look open when it's actually dead: see patience.ts),
 * - keeps trying for as long as the page is open (backing off to every 10 seconds),
 * - holds on to anything you send while disconnected and sends it once reconnected, so a tap isn't lost,
 * - shows what you did at once, and takes it back and says so if the room refuses it (`predict`, `failed`),
 * - follows everything it sends with a ping, and if the pong doesn't come back soon, reconnects and sends it again
 *   (the pong comes back after the server has read the message, so it confirms it arrived).
 */
export function useRoomSocket<View, Client extends { type: string }, Err extends string>(
  options: RoomSocketOptions<View, Client>,
): RoomConnection<View, Client, Err> {
  const { code, name, path, tickets, screenKey, predict, screen = false } = options;
  const onMessage = useRef(options.onMessage);
  onMessage.current = options.onMessage;
  const [room, setRoom] = useState<View | null>(null);
  const [you, setYou] = useState<string | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [error, setError] = useState<Err | null>(null);
  const [notice, setNotice] = useState<{ message: string; at: number; miss?: boolean } | null>(null);
  const [moved, setMoved] = useState<MovedMessage | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const stopped = useRef(false);
  const latest = useRef<View | null>(null);
  const me = useRef("");
  // Everything the room hasn't answered yet, sent or not.
  const unanswered = useRef<Queued<Client>[]>([]);
  const [waiting, setWaiting] = useState<Queued<Client>[]>([]);
  const [failed, setFailed] = useState<{ message: string; at: number } | null>(null);
  const lastN = useRef(0);
  const queue = useRef<Queued<Client>[]>([]);
  const inFlight = useRef<InFlight<Client>[]>([]);
  const sendNow = useRef<((msg: Client) => void) | null>(null);
  const takeBack = useRef<(() => void) | null>(null);

  useEffect(() => {
    stopped.current = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let pongTimer: ReturnType<typeof setTimeout> | undefined;
    let confirmTimer: ReturnType<typeof setTimeout> | undefined;
    let connectTimer: ReturnType<typeof setTimeout> | undefined;
    // Pings sent and pongs received on the current connection. Pongs come back in order.
    let pings = 0;
    let pongs = 0;
    /** When each ping that hasn't been answered was sent. */
    let sentAt: number[] = [];
    let lastPing = 0;
    const patience = new Patience();
    // Another tab took over (the server allows one connection per player): wait, rather than take it back, or the two
    // tabs would keep knocking each other off.
    let replaced = false;

    const setUnanswered = (items: Queued<Client>[]) => {
      unanswered.current = items;
      setWaiting(items);
    };
    const answeredFor = (n: number) => setUnanswered(unanswered.current.filter((q) => q.n !== n));
    const fail = (message: string) => setFailed({ message, at: Date.now() });

    /** The room said no to something: say so, unless there's nothing to say. */
    const refused = (item: Queued<Client>) => {
      const now = latest.current;
      // (The room had it before the connection dropped: this was it arriving a second time.)
      if (!now || stopped.current || item.maybeDelivered || item.msg.type === "seen") return;
      // The room (or the game) has said why.
      if (told) return;
      if (screenKey(now) !== item.screen) {
        if (ANSWERS.has(item.msg.type)) fail(TOO_LATE);
        return;
      }
      // Already how it was meant to be: someone else did it first.
      const after = predict?.(now, item.msg, me.current);
      if (item.predicted && after === now) return;
      fail(REFUSED);
    };
    // The room has said something just to you since its last answer: it's about the message it's about to answer.
    let told = false;

    const ping = (ws: WebSocket) => {
      ws.send(PING);
      pings += 1;
      lastPing = Date.now();
      sentAt.push(lastPing);
    };

    /** Send a message, then a ping, and wait for the pong to confirm it arrived. */
    const deliver = (ws: WebSocket, item: Queued<Client>) => {
      ws.send(JSON.stringify({ ...item.msg, seq: item.n }));
      ping(ws);
      inFlight.current = [...inFlight.current, { ...item, ping: pings }];
      if (!confirmTimer) confirmTimer = setTimeout(unconfirmed, patience.ms());
    };

    /** No pong in time: the connection is dead. Keep what wasn't confirmed, to send again once reconnected. */
    const unconfirmed = () => {
      confirmTimer = undefined;
      if (inFlight.current.length) dead();
    };

    const stopPongTimer = () => {
      clearTimeout(pongTimer);
      pongTimer = undefined;
    };

    /** The connection is gone: what was sent but not confirmed goes back in the queue (it may not have arrived). */
    const requeue = () => {
      clearTimeout(confirmTimer);
      confirmTimer = undefined;
      const lost = inFlight.current.map(({ n, msg, screen, at, predicted }) => ({ n, msg, screen, at, predicted, maybeDelivered: true }));
      inFlight.current = [];
      queue.current = [...lost, ...queue.current];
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
      // The screen as you see it, with what you've just done.
      const shown = r && withPending(r, unanswered.current, me.current, screenKey, predict);
      const item: Queued<Client> = {
        n: ++lastN.current,
        msg,
        screen: shown ? screenKey(shown) : undefined,
        at: Date.now(),
        predicted: !!shown && !!predict && predict(shown, msg, me.current) !== shown,
      };
      setUnanswered([...unanswered.current, item]);
      const ws = socket.current;
      if (ws?.readyState === WebSocket.OPEN) {
        deliver(ws, item);
        return;
      }
      // Not connected right now: keep it, and send it once we're back (see flush).
      queue.current = [...queue.current, item];
    };

    const connect = () => {
      clearTimeout(retry);
      stopPongTimer();
      const ticket = tickets.load(code);
      const params = new URLSearchParams(screen ? { screen: "1" } : { name: ticket?.name ?? name, token: ticket?.token ?? "" });
      const scheme = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${scheme}://${location.host}${path}?${params}`);
      socket.current = ws;
      pings = 0;
      pongs = 0;
      sentAt = [];
      let fresh = true;
      // (A connection made while the network's changing can hang for a minute or more.)
      clearTimeout(connectTimer);
      connectTimer = setTimeout(reconnectNow, CONNECT_MS);

      ws.onmessage = (event) => {
        // Any message at all means the connection is alive.
        stopPongTimer();
        clearTimeout(connectTimer);
        if (event.data === PONG) {
          pongs += 1;
          const sent = sentAt.shift();
          if (sent && !document.hidden) patience.heard(Date.now() - sent);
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
          me.current = msg.playerId;
          setYou(msg.playerId);
        } else if (msg.type === "state") {
          if (typeof msg.now === "number") syncClock(msg.now);
          latest.current = msg.room;
          me.current = msg.you;
          setRoom(msg.room);
          setYou(msg.you);
          setStatus("open");
          // The first since reconnecting has everything the room did before the drop: its answers to those are lost.
          if (fresh) {
            fresh = false;
            attempt = 0;
            ping(ws); // To know from the start how quick this connection is (patience.ts).
            setUnanswered(unanswered.current.filter((u) => queue.current.some((q) => q.n === u.n)));
          }
          flush(ws, msg.room);
        } else if (msg.type === "error") {
          stopped.current = true;
          tickets.forget(code);
          setError(msg.error);
          setStatus("closed");
        } else if (msg.type === "done") {
          const item = unanswered.current.find((q) => q.n === msg.seq);
          answeredFor(msg.seq);
          if (item && !msg.ok) refused(item);
          told = false;
        } else if (msg.type === "notice") {
          told = true;
          setNotice({ message: msg.message, at: Date.now(), miss: msg.miss });
        } else if (msg.type === "saved") {
          // So the pages opened next (like the results) read a database copy that already has the game.
          document.cookie = bookmarkCookie(msg.bookmark);
        } else if (msg.type === "friends") {
          friendsMessage(msg);
        } else if (msg.type === "moved") {
          // This room's done: everyone goes to the other game's room.
          stopped.current = true;
          tickets.forget(code);
          setMoved(msg);
          setStatus("closed");
        } else {
          told = true;
          onMessage.current?.(msg);
        }
      };
      ws.onclose = (event) => {
        if (socket.current !== ws) return;
        stopPongTimer();
        clearTimeout(connectTimer);
        requeue();
        if (stopped.current) {
          setStatus("closed");
          return;
        }
        if (event.code === REPLACED) {
          replaced = true;
          socket.current = null;
          queue.current = [];
          setUnanswered([]);
          setStatus("replaced");
          return;
        }
        // Lost connection (sleep, network blip, deploy): try again with backoff, for as long as the page is open.
        setStatus("reconnecting");
        retry = setTimeout(connect, retryDelay(attempt++));
      };
    };

    /** Messages up to the latest pong have arrived. */
    const confirm = () => {
      if (!inFlight.current.length) return;
      for (const { n, ping: sent } of inFlight.current) {
        if (sent <= pongs) setTimeout(() => !stopped.current && unanswered.current.some((q) => q.n === n) && answeredFor(n), NO_ANSWER_MS);
      }
      inFlight.current = inFlight.current.filter((m) => m.ping > pongs);
      if (!inFlight.current.length) {
        clearTimeout(confirmTimer);
        confirmTimer = undefined;
      }
    };

    /** Send what was tapped while offline, if the room is still on the same screen. Say so if it can't be. */
    const flush = (ws: WebSocket, current: View) => {
      const queued = queue.current;
      if (!queued.length) return;
      queue.current = [];
      let lost = false;
      let shown = current;
      for (const q of queued) {
        if (q.screen === screenKey(shown) && Date.now() - q.at < QUEUE_MAX_AGE_MS) {
          deliver(ws, q);
          // The next one may be from the screen this one leads to.
          if (predict) shown = predict(shown, q.msg, me.current);
        } else {
          answeredFor(q.n);
          if (!q.maybeDelivered) lost = true;
        }
      }
      if (lost) fail(LOST);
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

    /** No answer in time: this connection is taken for dead. */
    const dead = () => {
      patience.gaveUp();
      reconnectNow();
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
      // (One that's already waiting carries on, or checking often would keep putting it off.)
      if (!document.hidden) pongTimer ??= setTimeout(dead, patience.ms());
    };

    const heartbeat = setInterval(() => {
      // (Not connected: the next try is already on its way.)
      if (socket.current?.readyState !== WebSocket.OPEN) return;
      if (!document.hidden || Date.now() - lastPing >= HIDDEN_HEARTBEAT_MS - HEARTBEAT_MS / 2) check();
    }, HEARTBEAT_MS);
    // Coming back to the tab or app, or back online: check straight away instead of waiting.
    const onVisible = () => {
      stopPongTimer();
      if (!document.hidden) check();
    };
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
      clearTimeout(connectTimer);
      sendNow.current = null;
      takeBack.current = null;
      clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", check);
      socket.current?.close();
      socket.current = null;
    };
    // path, tickets, screenKey, predict and screen never change for a game, so they are left out here.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [code, name]);

  const send = useCallback((msg: Client) => sendNow.current?.(msg), []);

  const leave = useCallback(() => {
    stopped.current = true;
    queue.current = [];
    inFlight.current = [];
    unanswered.current = [];
    setWaiting([]);
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "leave" }));
    tickets.forget(code);
    ws?.close();
    // tickets never changes for a game.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const playHere = useCallback(() => takeBack.current?.(), []);

  // What you've done but the room hasn't answered, on top of what it last said.
  const shown = useMemo(
    () => room && withPending(room, waiting, you ?? "", screenKey, predict),
    // screenKey and predict never change for a game.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [room, waiting, you],
  );
  const pending = useMemo(() => waiting.map((q) => q.msg), [waiting]);

  return { room: shown, you, status, error, notice, pending, failed, send, leave, playHere, moved };
}

/** The room with everything in `items` done to it, each only if it's still on the screen it was sent from. */
function withPending<View, Client>(
  room: View,
  items: Queued<Client>[],
  you: string,
  screenKey: (room: View) => string,
  predict?: (room: View, msg: Client, you: string) => View,
): View {
  if (!predict) return room;
  return items.reduce((shown, q) => (q.screen === screenKey(shown) ? predict(shown, q.msg, you) : shown), room);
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
