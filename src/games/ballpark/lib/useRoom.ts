import { useCallback, useEffect, useRef, useState } from "react";
import { PING, PONG, type ClientMessage, type JoinError, type RoomView, type ServerMessage } from "../protocol";
import { ensureSession } from "../../../lib/session";
import { forgetTicket, loadTicket, saveTicket } from "./storage";

export type ConnectionStatus = "connecting" | "open" | "reconnecting" | "closed";

export interface RoomConnection {
  room: RoomView | null;
  you: string | null;
  status: ConnectionStatus;
  /** Set when the server refused us or removed us. The connection stays closed. */
  error: JoinError | null;
  send: (msg: ClientMessage) => void;
  leave: () => void;
}

/** How often to check the connection is alive, and how long to wait for the answer. */
const HEARTBEAT_MS = 25_000;
const PONG_TIMEOUT_MS = 6_000;
/** A tap made while offline is sent once we're back, unless it's older than this. */
const QUEUE_MAX_AGE_MS = 15_000;

interface Queued {
  msg: ClientMessage;
  /** The screen it was sent from: it only goes through if the room is still on that screen. */
  phase: RoomView["phase"] | undefined;
  round: number | undefined;
  at: number;
}

/**
 * Connects to a Ballpark room over a WebSocket and keeps the latest room state.
 *
 * Phones drop connections a lot (screen locks, app switches, Wi-Fi to cellular), so this:
 * - reconnects automatically, and right away when the page comes back into view,
 * - pings the server now and then, and reconnects if no answer comes back (a connection can look open
 *   when it's actually dead),
 * - holds on to anything you send while disconnected and sends it once reconnected, so a tap isn't lost.
 */
export function useRoom(code: string, name: string): RoomConnection {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [you, setYou] = useState<string | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [error, setError] = useState<JoinError | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const stopped = useRef(false);
  const latest = useRef<RoomView | null>(null);
  const queue = useRef<Queued[]>([]);

  useEffect(() => {
    stopped.current = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let pongTimer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      clearTimeout(retry);
      clearTimeout(pongTimer);
      const ticket = loadTicket(code);
      const params = new URLSearchParams({ name: ticket?.name ?? name, token: ticket?.token ?? "" });
      const scheme = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${scheme}://${location.host}/api/ballpark/rooms/${code}/ws?${params}`);
      socket.current = ws;

      ws.onopen = () => {
        attempt = 0;
      };
      ws.onmessage = (event) => {
        // Any message at all means the connection is alive.
        clearTimeout(pongTimer);
        if (event.data === PONG) return;
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerMessage;
        } catch {
          return;
        }
        if (msg.type === "welcome") {
          saveTicket(code, { name: ticket?.name ?? name, token: msg.token });
          setYou(msg.playerId);
        } else if (msg.type === "state") {
          latest.current = msg.room;
          setRoom(msg.room);
          setYou(msg.you);
          setStatus("open");
          flush(ws, msg.room);
        } else if (msg.type === "error") {
          stopped.current = true;
          forgetTicket(code);
          setError(msg.error);
          setStatus("closed");
        }
      };
      ws.onclose = () => {
        if (socket.current !== ws) return;
        clearTimeout(pongTimer);
        if (stopped.current) {
          setStatus("closed");
          return;
        }
        // Lost connection (sleep, network blip, deploy): try again with backoff.
        setStatus("reconnecting");
        attempt += 1;
        if (attempt > 12) {
          setStatus("closed");
          return;
        }
        retry = setTimeout(connect, Math.min(1000 * 2 ** (attempt - 1), 10000));
      };
    };

    /** Send what was tapped while offline, if the room is still on the same screen. */
    const flush = (ws: WebSocket, current: RoomView) => {
      const waiting = queue.current;
      queue.current = [];
      for (const q of waiting) {
        if (q.phase === current.phase && q.round === current.round && Date.now() - q.at < QUEUE_MAX_AGE_MS) {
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

    /** Ask the server for a "pong". No answer in time means the connection is dead. */
    const check = () => {
      if (stopped.current || document.hidden) return;
      const ws = socket.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        reconnectNow();
        return;
      }
      if (ws.readyState !== WebSocket.OPEN) return; // still connecting
      ws.send(PING);
      clearTimeout(pongTimer);
      pongTimer = setTimeout(reconnectNow, PONG_TIMEOUT_MS);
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
  }, [code, name]);

  const send = useCallback((msg: ClientMessage) => {
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
      return;
    }
    // Not connected right now: keep it, and send it once we're back (see flush).
    const r = latest.current;
    queue.current = [...queue.current, { msg, phase: r?.phase, round: r?.round, at: Date.now() }].slice(-5);
  }, []);

  const leave = useCallback(() => {
    stopped.current = true;
    queue.current = [];
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "leave" } satisfies ClientMessage));
    forgetTicket(code);
    ws?.close();
  }, [code]);

  return { room, you, status, error, send, leave };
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
