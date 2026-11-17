// The browser side of a multiplayer room: one WebSocket to the room's server, kept alive through the drops
// phones are prone to. Shared by every game with rooms (Ballpark, Slice).
import { useCallback, useEffect, useRef, useState } from "react";
import { ensureSession } from "../session";
import { PING, PONG } from "./heartbeat";
import type { TicketStore } from "./tickets";

export type ConnectionStatus = "connecting" | "open" | "reconnecting" | "closed";

/** What every game's room server can send. */
export type ServerMessage<View, Err> =
  | { type: "welcome"; playerId: string; token: string }
  | { type: "state"; room: View; you: string }
  | { type: "error"; error: Err }
  | { type: "notice"; message: string };

export interface RoomConnection<View, Client, Err> {
  room: View | null;
  you: string | null;
  status: ConnectionStatus;
  /** Set when the server refused us or removed us. The connection stays closed. */
  error: Err | null;
  /** The latest message the server sent just to you (like "Already taken"), with when it arrived. */
  notice: { message: string; at: number } | null;
  send: (msg: Client) => void;
  leave: () => void;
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

interface Queued<C> {
  msg: C;
  /** The screen it was sent from (see `screenKey`): it only goes through if the room is still on that screen. */
  screen: string | undefined;
  at: number;
}

/**
 * Connects to a Ballpark room over a WebSocket and keeps the latest room state.
 *
 * Phones drop connections a lot (screen locks, app switches, Wi-Fi to cellular), so this:
 * - reconnects automatically, and right away when the page comes back into view,
 * - pings the server now and then, even in a background tab, so an idle connection isn't closed, and reconnects
 *   if no answer comes back (a connection can look open when it's actually dead),
 * - keeps trying for as long as the page is open (backing off to every 10 seconds),
 * - holds on to anything you send while disconnected and sends it once reconnected, so a tap isn't lost.
 */
export function useRoomSocket<View, Client, Err extends string>(options: RoomSocketOptions<View>): RoomConnection<View, Client, Err> {
  const { code, name, path, tickets, screenKey } = options;
  const onMessage = useRef(options.onMessage);
  onMessage.current = options.onMessage;
  const [room, setRoom] = useState<View | null>(null);
  const [you, setYou] = useState<string | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [error, setError] = useState<Err | null>(null);
  const [notice, setNotice] = useState<{ message: string; at: number } | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const stopped = useRef(false);
  const latest = useRef<View | null>(null);
  const queue = useRef<Queued<Client>[]>([]);

  useEffect(() => {
    stopped.current = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let pongTimer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      clearTimeout(retry);
      clearTimeout(pongTimer);
      const ticket = tickets.load(code);
      const params = new URLSearchParams({ name: ticket?.name ?? name, token: ticket?.token ?? "" });
      const scheme = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${scheme}://${location.host}${path}?${params}`);
      socket.current = ws;

      ws.onopen = () => {
        attempt = 0;
      };
      ws.onmessage = (event) => {
        // Any message at all means the connection is alive.
        clearTimeout(pongTimer);
        if (event.data === PONG) return;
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
          setNotice({ message: msg.message, at: Date.now() });
        } else {
          onMessage.current?.(msg);
        }
      };
      ws.onclose = () => {
        if (socket.current !== ws) return;
        clearTimeout(pongTimer);
        if (stopped.current) {
          setStatus("closed");
          return;
        }
        // Lost connection (sleep, network blip, deploy): try again with backoff, for as long as the page is open.
        setStatus("reconnecting");
        attempt += 1;
        retry = setTimeout(connect, Math.min(1000 * 2 ** (attempt - 1), 10000));
      };
    };

    /** Send what was tapped while offline, if the room is still on the same screen. */
    const flush = (ws: WebSocket, current: View) => {
      const waiting = queue.current;
      queue.current = [];
      for (const q of waiting) {
        if (q.screen === screenKey(current) && Date.now() - q.at < QUEUE_MAX_AGE_MS) {
          ws.send(JSON.stringify(q.msg));
        }
      }
    };

    /** Drop the current connection (it may be dead without knowing it) and start a fresh one now. */
    const reconnectNow = () => {
      if (stopped.current) return;
      const old = socket.current;
      socket.current = null; // so the old socket's close handler doesn't schedule its own retry
      old?.close();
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
      if (stopped.current) return;
      const ws = socket.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        reconnectNow();
        return;
      }
      if (ws.readyState !== WebSocket.OPEN) return; // still connecting
      ws.send(PING);
      clearTimeout(pongTimer);
      if (!document.hidden) pongTimer = setTimeout(reconnectNow, PONG_TIMEOUT_MS);
    };

    const heartbeat = setInterval(check, HEARTBEAT_MS);
    // Coming back to the tab or app, or back online: check straight away instead of waiting.
    const onVisible = () => !document.hidden && check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", check);

    // Get a session cookie first, so the room knows who this is and can save the game to their history.
    void ensureSession().then(() => {
      if (!stopped.current) connect();
    });
    return () => {
      stopped.current = true;
      clearTimeout(retry);
      clearTimeout(pongTimer);
      clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", check);
      socket.current?.close();
      socket.current = null;
    };
    // path, tickets and screenKey never change for a game, so they are left out here.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [code, name]);

  const send = useCallback((msg: Client) => {
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
      return;
    }
    // Not connected right now: keep it, and send it once we're back (see flush).
    const r = latest.current;
    queue.current = [...queue.current, { msg, screen: r ? screenKey(r) : undefined, at: Date.now() }].slice(-5);
    // screenKey never changes for a game.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leave = useCallback(() => {
    stopped.current = true;
    queue.current = [];
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "leave" }));
    tickets.forget(code);
    ws?.close();
    // tickets never changes for a game.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  return { room, you, status, error, notice, send, leave };
}

/** The current time, updated a few times a second while `active`. For countdowns. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return now;
}
