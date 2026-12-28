// Helpers for tests of rooms: players connected to one. They're disconnected after each test.
import { afterEach, expect } from "vitest";
import { call } from "./helpers";

export type Message = Record<string, any>;

/** A connection to a room: the messages it's had, and a way to wait for one. */
export class Client {
  messages: Message[] = [];
  closed: { code: number; reason: string } | null = null;
  constructor(private ws: WebSocket) {
    ws.addEventListener("message", (e) => {
      if (typeof e.data === "string" && e.data !== "pong") this.messages.push(JSON.parse(e.data) as Message);
    });
    ws.addEventListener("close", (e) => {
      this.closed = { code: e.code, reason: e.reason };
    });
    ws.accept();
  }
  send(message: Message) {
    this.ws.send(JSON.stringify(message));
  }
  close() {
    this.ws.close(1000, "bye");
  }
  private get state(): Message | undefined {
    return this.messages.filter((m) => m.type === "state").at(-1);
  }
  /** The room as this connection last heard it. */
  get room(): Message | undefined {
    return this.state?.room;
  }
  get you(): string {
    return this.state?.you;
  }
  get token(): string {
    return this.messages.find((m) => m.type === "welcome")!.token;
  }
  names(): string[] {
    return this.room?.players.map((p: Message) => p.name) ?? [];
  }
  host(): string | undefined {
    return this.room?.players.find((p: Message) => p.isHost)?.name;
  }
}

const open: Client[] = [];
afterEach(() => {
  for (const c of open.splice(0)) if (!c.closed) c.close();
});

export async function connect(game: string, code: string, query: Record<string, string>, cookie?: string): Promise<Client> {
  const res = await call(`/api/${game}/rooms/${code}/ws?${new URLSearchParams(query)}`, { cookie, headers: { upgrade: "websocket" } });
  expect(res.status).toBe(101);
  const client = new Client(res.webSocket!);
  open.push(client);
  // (Not just the welcome: the room itself comes in the next message, which can be a moment later.)
  await expect.poll(() => client.messages.some((m) => m.type !== "welcome")).toBe(true);
  return client;
}

export async function newRoom(game: string): Promise<string> {
  const res = await call(`/api/${game}/rooms`, { method: "POST" });
  return ((await res.json()) as { code: string }).code;
}

export const join = (game: string, code: string, name: string, cookie?: string) => connect(game, code, { name }, cookie);
