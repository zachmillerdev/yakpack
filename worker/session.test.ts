// Guest users and their session cookies (session.ts), through /api/me: POST makes a guest, GET only looks.
import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { call, getJson, newGuest } from "./test/helpers";

const DAY_MS = 24 * 60 * 60 * 1000;

describe("GET /api/me", () => {
  it("makes no one for a visit that only looks", async () => {
    const before = await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first<number>("n");
    const res = await call("/api/me");
    expect(res.status).toBe(200);
    expect(await res.json()).toBeNull();
    expect(res.headers.getSetCookie().filter((c) => c.startsWith("yak_session="))).toEqual([]);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM users").first<number>("n")).toBe(before);
  });

  it("makes a guest with a session cookie before the first save", async () => {
    const res = await call("/api/me", { method: "POST" });
    expect(res.status).toBe(200);
    const cookie = res.headers.getSetCookie().find((c) => c.startsWith("yak_session=")) ?? "";
    expect(cookie).toMatch(/^yak_session=s_[\w-]+; Path=\/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax$/);
    const me = (await res.json()) as { id: string; displayName: string | null };
    expect(me.id).toMatch(/^u_/);
    expect(me.displayName).toBeNull();
  });

  it("knows a returning guest by their cookie, without a new one", async () => {
    const guest = await newGuest();
    const res = await call("/api/me", { cookie: guest.cookie });
    expect(res.headers.getSetCookie().filter((c) => c.startsWith("yak_session="))).toEqual([]);
    expect(((await res.json()) as { id: string }).id).toBe(guest.id);
  });

  it("stores only a hash of the session token", async () => {
    const guest = await newGuest();
    const token = guest.cookie.split("=")[1];
    const row = await env.DB.prepare("SELECT token_hash FROM sessions WHERE user_id = ?").bind(guest.id).first<string>("token_hash");
    expect(row).toMatch(/^[0-9a-f]{64}$/);
    expect(row).not.toContain(token);
  });

  it("makes a new guest for an unknown or expired cookie", async () => {
    const post = (cookie: string) => call("/api/me", { method: "POST", cookie }).then((r) => r.json() as Promise<{ id: string }>);
    const unknown = await post("yak_session=s_nope");
    const guest = await newGuest();
    await env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE user_id = ?")
      .bind(Date.now() - 1, guest.id)
      .run();
    const again = await post(guest.cookie);
    expect(again.id).not.toBe(guest.id);
    expect(unknown.id).not.toBe(guest.id);
  });

  it("pushes back a session's expiry once it's within 30 days", async () => {
    const guest = await newGuest();
    const soon = Date.now() + 10 * DAY_MS;
    await env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE user_id = ?").bind(soon, guest.id).run();
    await call("/api/me", { cookie: guest.cookie });
    const expires = await env.DB.prepare("SELECT expires_at FROM sessions WHERE user_id = ?").bind(guest.id).first<number>("expires_at");
    expect(expires!).toBeGreaterThan(Date.now() + 360 * DAY_MS);
  });

  it("follows a guest merged into another user", async () => {
    const guest = await newGuest();
    const other = await newGuest();
    await env.DB.prepare("UPDATE users SET merged_into = ? WHERE id = ?").bind(other.id, guest.id).run();
    await env.DB.prepare("UPDATE users SET display_name = 'Zed' WHERE id = ?").bind(other.id).run();
    expect(await getJson("/api/me", guest.cookie)).toEqual({ id: other.id, displayName: "Zed", account: null });
  });

  it("records when a guest was last seen", async () => {
    const guest = await newGuest();
    await env.DB.prepare("UPDATE users SET last_seen_at = 0 WHERE id = ?").bind(guest.id).run();
    await call("/api/me", { cookie: guest.cookie });
    const seen = await env.DB.prepare("SELECT last_seen_at FROM users WHERE id = ?").bind(guest.id).first<number>("last_seen_at");
    expect(seen!).toBeGreaterThan(Date.now() - 60_000);
  });

  it("writes when a guest was last seen at most once a day", async () => {
    const guest = await newGuest();
    const recent = Date.now() - 60 * 60 * 1000;
    await env.DB.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").bind(recent, guest.id).run();
    await call("/api/me", { cookie: guest.cookie });
    expect(await env.DB.prepare("SELECT last_seen_at FROM users WHERE id = ?").bind(guest.id).first<number>("last_seen_at")).toBe(recent);
  });

  it("only answers GET and POST", async () => {
    expect((await call("/api/me", { method: "PUT" })).status).toBe(405);
  });

  it("limits how many guests one address can make", async () => {
    const headers = { "cf-connecting-ip": "203.0.113.7" };
    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) statuses.push((await call("/api/me", { method: "POST", headers })).status);
    expect(statuses.slice(0, 20).every((s) => s === 200)).toBe(true);
    expect(statuses[20]).toBe(429);
  });
});
