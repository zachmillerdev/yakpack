// Sign in with Google (auth.ts), with Google's token endpoint faked: guests become accounts, accounts follow players to
// new browsers (bringing that browser's guest games along), and the round trip can't be tampered with.
import { env } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "./index";
import { saveBallparkGame } from "./history";
import { getJson, newGuest } from "./test/helpers";

const ORIGIN = "https://yakpack.fun";
const cookieOf = (res: Response, name: string) =>
  (res.headers.getSetCookie?.() ?? [res.headers.get("set-cookie") ?? ""]).map((c) => c.split(";")[0]).find((c) => c.startsWith(`${name}=`));

/** A sign-in token as Google's token endpoint would send it (unsigned is fine: it only ever comes from Google directly). */
function idToken(claims: Record<string, unknown>): string {
  const part = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${part({ alg: "RS256" })}.${part(claims)}.sig`;
}

/** Make Google's token endpoint answer with this person (or fail with `status`). */
function googleSays(claims: Partial<Record<string, unknown>>, status = 200) {
  const full = {
    iss: "https://accounts.google.com",
    aud: env.GOOGLE_CLIENT_ID,
    exp: Math.floor(Date.now() / 1000) + 3600,
    email_verified: true,
    ...claims,
  };
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () =>
      status === 200 ? Response.json({ id_token: idToken(full), access_token: "a" }) : new Response("nope", { status }),
    );
}

/** Go through sign-in as the browser with `cookie`, coming back with `code` and Google's answer already set up. */
async function signIn(cookie: string | undefined, opts: { back?: string; state?: string; error?: string } = {}) {
  const start = await worker.fetch(
    new Request(`${ORIGIN}/api/auth/google?return=${encodeURIComponent(opts.back ?? "/slice")}`, { headers: cookie ? { cookie } : {} }),
    env,
  );
  const google = new URL(start.headers.get("location")!);
  const flow = cookieOf(start, "yak_signin")!;
  const state = opts.state ?? google.searchParams.get("state")!;
  const query = opts.error ? `error=${opts.error}&state=${state}` : `code=the-code&state=${state}`;
  const res = await worker.fetch(
    new Request(`${ORIGIN}/api/auth/google/callback?${query}`, { headers: { cookie: [cookie, flow].filter(Boolean).join("; ") } }),
    env,
  );
  return { start, google, res, location: res.headers.get("location"), session: cookieOf(res, "yak_session") };
}

const me = (cookie: string) => getJson<{ id: string; account: { name: string | null; email: string | null } | null }>("/api/me", cookie);

afterEach(() => vi.restoreAllMocks());

describe("starting sign-in", () => {
  it("sends the browser to Google, with a one-time state and PKCE", async () => {
    const { google } = await signIn(undefined);
    expect(google.origin + google.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(google.searchParams.get("client_id")).toBe(env.GOOGLE_CLIENT_ID);
    expect(google.searchParams.get("redirect_uri")).toBe(`${ORIGIN}/api/auth/google/callback`);
    expect(google.searchParams.get("scope")).toBe("openid email profile");
    expect(google.searchParams.get("code_challenge_method")).toBe("S256");
    expect(google.searchParams.get("state")).toMatch(/^st_/);
  });

  it("only ever returns to a page on this site", async () => {
    googleSays({ sub: "g-return" });
    expect((await signIn(undefined, { back: "https://evil.example/" })).location).toBe("/");
    googleSays({ sub: "g-return" });
    expect((await signIn(undefined, { back: "//evil.example" })).location).toBe("/");
    // These start like a path here, but a browser follows them to evil.example.
    for (const back of ["/\\evil.example", "/.//evil.example", "/x/..//evil.example"]) {
      expect((await signIn(undefined, { back, error: "access_denied" })).location).toBe("/");
    }
  });
});

describe("coming back from Google", () => {
  it("turns this browser's guest into the account, keeping its games and session", async () => {
    const guest = await newGuest();
    await saveBallparkGame(env, {
      settings: { rounds: 5, timer: 30 },
      startedAt: 1,
      finishedAt: 2,
      players: [{ userId: guest.id, name: "Ann", score: 77 }],
      questions: [],
    });
    googleSays({ sub: "g-ann", email: "ann@example.com", given_name: "Ann" });
    const { location, session } = await signIn(guest.cookie, { back: "/ballpark?room=KQTR" });
    expect(location).toBe("/ballpark?room=KQTR");
    expect(session).toBeUndefined();
    expect(await me(guest.cookie)).toMatchObject({ id: guest.id, account: { name: "Ann", email: "ann@example.com" } });
  });

  it("signs a new browser in as the account, bringing that browser's guest games along", async () => {
    const first = await newGuest();
    googleSays({ sub: "g-bob", email: "bob@example.com", given_name: "Bob" });
    await signIn(first.cookie);

    const phone = await newGuest();
    await saveBallparkGame(env, {
      settings: { rounds: 5, timer: 30 },
      startedAt: 1,
      finishedAt: 2,
      players: [{ userId: phone.id, name: "Bob", score: 55 }],
      questions: [],
    });
    googleSays({ sub: "g-bob", email: "bob@example.com", given_name: "Bob" });
    const { session } = await signIn(phone.cookie);
    expect(session).toMatch(/^yak_session=s_/);
    expect((await me(session!)).id).toBe(first.id);
    expect(await getJson<{ score: number }[]>("/api/me/games", session!)).toMatchObject([{ score: 55 }]);
    // The phone's old guest now points to the account.
    expect((await me(phone.cookie)).id).toBe(first.id);
  });

  it("signs in a browser with no guest yet as a new account", async () => {
    googleSays({ sub: "g-new", email: "new@example.com", name: "New Person" });
    const { session } = await signIn(undefined);
    expect(await me(session!)).toMatchObject({ account: { name: "New Person", email: "new@example.com" } });
  });

  it("keeps two accounts apart when a signed-in browser signs in as someone else", async () => {
    const guest = await newGuest();
    googleSays({ sub: "g-one" });
    await signIn(guest.cookie);
    googleSays({ sub: "g-two", email: "two@example.com" });
    const { session } = await signIn(guest.cookie);
    expect((await me(session!)).id).not.toBe(guest.id);
    expect((await me(guest.cookie)).id).toBe(guest.id);
  });

  it("changes nothing when cancelled on Google's page", async () => {
    const guest = await newGuest();
    const fetch = googleSays({ sub: "g-cancel" });
    const { location, session } = await signIn(guest.cookie, { error: "access_denied" });
    expect(location).toBe("/slice");
    expect(session).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
    expect((await me(guest.cookie)).account).toBeNull();
  });

  it.each([
    ["a state that doesn't match", { state: "st_forged" }, {}],
    ["a token for another app", {}, { aud: "someone-else" }],
    ["an expired token", {}, { exp: 1 }],
    ["a token from someone else", {}, { iss: "https://evil.example" }],
  ])("refuses %s", async (_, opts, claims) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const guest = await newGuest();
    googleSays({ sub: "g-refused", ...claims });
    const { location, session } = await signIn(guest.cookie, opts);
    expect(location).toBe("/slice?signin=failed");
    expect(session).toBeUndefined();
    expect((await me(guest.cookie)).account).toBeNull();
  });

  it("says when Google won't trade the code", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    googleSays({}, 400);
    expect((await signIn(undefined)).location).toBe("/slice?signin=failed");
  });
});

it("gives an email to the Google account that has it now", async () => {
  const [old, now] = [await newGuest(), await newGuest()];
  googleSays({ sub: "g-old", email: "shared@example.com" });
  await signIn(old.cookie);
  googleSays({ sub: "g-now", email: "shared@example.com" });
  expect((await signIn(now.cookie)).location).toBe("/slice");
  expect((await me(now.cookie)).account?.email).toBe("shared@example.com");
  expect(await me(old.cookie)).toMatchObject({ id: old.id, account: { email: null } });
});

it("deletes an account and its Dailies, but not its games with friends", async () => {
  const [ann, bob] = [await newGuest(), await newGuest()];
  const save = (names: [string, string][]) =>
    saveBallparkGame(env, {
      settings: { rounds: 5, timer: 30 },
      startedAt: 1,
      finishedAt: 2,
      players: names.map(([userId, name]) => ({ userId, name, score: 5 })),
      questions: [],
    });
  await save([
    [ann.id, "Ann"],
    [bob.id, "Bob"],
  ]);
  await save([[ann.id, "Ann"]]);
  const solo = await env.DB.prepare("SELECT game_id FROM game_players GROUP BY game_id HAVING COUNT(*) = 1 AND MIN(user_id) = ?")
    .bind(ann.id)
    .first<string>("game_id");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO daily (game, day, number, item_ids, created_at) VALUES ('ballpark', '2026-01-01', 1, '[]', 1)"),
    env.DB.prepare(
      "INSERT INTO daily_plays (game, day, user_id, started_at, on_time, finished_at, total, game_id) VALUES ('ballpark', '2026-01-01', ?, 1, 1, 2, 5, ?)",
    ).bind(ann.id, solo),
  ]);
  const remove = () => worker.fetch(new Request(`${ORIGIN}/api/auth/delete`, { method: "POST", headers: { cookie: ann.cookie } }), env);
  expect((await remove()).status).toBe(401); // A guest has no account to delete.
  googleSays({ sub: "g-del", email: "del@example.com", given_name: "Ann" });
  await signIn(ann.cookie);

  expect((await remove()).status).toBe(200);
  expect(await me(ann.cookie)).toBeNull();
  const left = await env.DB.prepare("SELECT google_sub, email, account_name FROM users WHERE id = ?").bind(ann.id).first();
  expect(left).toEqual({ google_sub: null, email: null, account_name: null });
  expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM games WHERE id = ?").bind(solo).first("n")).toBe(0);
  const [theirs] = await getJson<{ id: string }[]>("/api/me/games", bob.cookie);
  expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM game_players WHERE game_id = ?").bind(theirs!.id).first("n")).toBe(2);
});

it("signs out: the session ends, and the browser is no one until it saves", async () => {
  const guest = await newGuest();
  googleSays({ sub: "g-out", email: "out@example.com" });
  await signIn(guest.cookie);
  const res = await worker.fetch(new Request(`${ORIGIN}/api/auth/signout`, { method: "POST", headers: { cookie: guest.cookie } }), env);
  expect(res.status).toBe(200);
  expect(res.headers.get("set-cookie")).toMatch(/^yak_session=; Path=\/; Max-Age=0/);
  expect(await me(guest.cookie)).toBeNull();
  expect((await worker.fetch(new Request(`${ORIGIN}/api/auth/signout`), env)).status).toBe(405);
});
