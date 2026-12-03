// Database bookmarks (db.ts): each browser's newest database state, so reads from a nearby copy never miss its saves.
import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { CATEGORIES } from "../src/games/slice/categories";
import { announceSaved } from "./db";
import { call, newGuest } from "./test/helpers";

const bookmarkOf = (res: Response) =>
  res.headers
    .getSetCookie()
    .find((c) => c.startsWith("yak_db="))
    ?.split(";")[0];

describe("database bookmarks", () => {
  it("sends the bookmark after a save, and reads from it see the save", async () => {
    const guest = await newGuest();
    const vote = await call("/api/votes", {
      method: "POST",
      cookie: guest.cookie,
      body: JSON.stringify({ type: "slice", categoryId: CATEGORIES[0].id, vote: "like" }),
    });
    const bookmark = bookmarkOf(vote);
    expect(bookmark).toMatch(/^yak_db=\S+/);

    const read = await call("/api/me/votes?type=slice", { cookie: `${guest.cookie}; ${bookmark}` });
    expect(await read.json()).toEqual({ [CATEGORIES[0].id]: "like" });
  });

  it("lets a room tell its players the bookmark once it has saved", async () => {
    const sent: string[] = [];
    const socket = { send: (m: string) => sent.push(m) } as unknown as WebSocket;
    const closing = {
      send: () => {
        throw new Error("closing");
      },
    } as unknown as WebSocket;
    const result = await announceSaved(env, [closing, socket], (db) =>
      db.DB.prepare("SELECT 1 AS one")
        .first<number>("one")
        .then((one) => one),
    );
    expect(result).toBe(1);
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0])).toMatchObject({ type: "saved", bookmark: expect.any(String) });
  });

  it("ignores a mangled bookmark", async () => {
    const guest = await newGuest();
    const res = await call("/api/me", { cookie: `${guest.cookie}; yak_db=%E0%A4%A` });
    expect(res.status).toBe(200);
    expect(bookmarkOf(res)).toMatch(/^yak_db=[0-9a-f-]+$/);
  });
});
