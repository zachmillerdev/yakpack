import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientMessage, JoinError, RoomView, ServerMessage } from "../protocol";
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

/** Connects to a Ballpark room over a WebSocket and keeps the latest room state. Reconnects automatically. */
export function useRoom(code: string, name: string): RoomConnection {
  const [room, setRoom] = useState<RoomView | null>(null);
  const [you, setYou] = useState<string | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [error, setError] = useState<JoinError | null>(null);
  const socket = useRef<WebSocket | null>(null);
  const stopped = useRef(false);

  useEffect(() => {
    stopped.current = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      const ticket = loadTicket(code);
      const params = new URLSearchParams({ name: ticket?.name ?? name, token: ticket?.token ?? "" });
      const scheme = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${scheme}://${location.host}/api/ballpark/rooms/${code}/ws?${params}`);
      socket.current = ws;

      ws.onopen = () => {
        attempt = 0;
      };
      ws.onmessage = (event) => {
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
          setRoom(msg.room);
          setYou(msg.you);
          setStatus("open");
        } else if (msg.type === "error") {
          stopped.current = true;
          forgetTicket(code);
          setError(msg.error);
          setStatus("closed");
        }
      };
      ws.onclose = () => {
        if (socket.current !== ws) return;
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

    // Get a session cookie first, so the room knows who this is and can save the game to their history.
    void ensureSession().then(() => {
      if (!stopped.current) connect();
    });
    return () => {
      stopped.current = true;
      clearTimeout(retry);
      socket.current?.close();
      socket.current = null;
    };
  }, [code, name]);

  const send = useCallback((msg: ClientMessage) => {
    const ws = socket.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }, []);

  const leave = useCallback(() => {
    stopped.current = true;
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
