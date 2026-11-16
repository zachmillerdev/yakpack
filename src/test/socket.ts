// A stand-in for the browser's WebSocket, for tests: it records what the app sends, and lets a test play the room
// server's part (open the connection, send it messages, close it).
import { act } from "@testing-library/react";

export class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  /** Every socket the app has opened since the test started, oldest first. */
  static all: FakeWebSocket[] = [];

  readonly url: string;
  readyState = FakeWebSocket.CONNECTING;
  /** Everything the app sent, as sent. */
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;

  constructor(url: string) {
    this.url = url;
    FakeWebSocket.all.push(this);
  }

  /** The latest socket the app opened. */
  static last(): FakeWebSocket {
    const ws = FakeWebSocket.all.at(-1);
    if (!ws) throw new Error("No WebSocket opened yet");
    return ws;
  }

  // ── What the app calls ──
  send(data: string): void {
    if (this.readyState !== FakeWebSocket.OPEN) throw new Error("Sent on a socket that isn't open");
    this.sent.push(data);
  }

  close(): void {
    if (this.readyState === FakeWebSocket.CLOSED) return;
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.({ code: 1000, reason: "" });
  }

  // ── What a test calls, as the server ──
  /** The address's path and its search parameters. */
  get path(): string {
    return new URL(this.url).pathname;
  }
  get params(): URLSearchParams {
    return new URL(this.url).searchParams;
  }

  /** The messages the app sent (parsed), leaving out heartbeat pings. */
  get messages(): Record<string, unknown>[] {
    return this.sent.filter((s) => s !== "ping").map((s) => JSON.parse(s) as Record<string, unknown>);
  }

  /** Open the connection. */
  accept(): void {
    act(() => {
      this.readyState = FakeWebSocket.OPEN;
      this.onopen?.();
    });
  }

  /** Send the app a message (an object is sent as JSON). */
  receive(message: unknown): void {
    act(() => this.onmessage?.({ data: typeof message === "string" ? message : JSON.stringify(message) }));
  }

  /** Drop the connection from the server's side. */
  drop(code = 1006): void {
    act(() => {
      this.readyState = FakeWebSocket.CLOSED;
      this.onclose?.({ code, reason: "" });
    });
  }
}
