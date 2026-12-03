// Offside: the Daily (offside.ts, played in the browser and scored here).
import { env, runDurableObjectAlarm } from "cloudflare:test";
import { DEFAULT_NAMES } from "../src/lib/rooms/names";
import { describe, expect, it } from "vitest";
import { OFFSIDE_DAILY } from "./offside-daily";
import { ensureDays } from "./daily";
import {
  FRIENDS_QUESTIONS,
  PLAYERS,
  filterOf,
  kindOf,
  getDailyQuestion,
  getPlayer,
  knows,
  pickFits,
  pickPoints,
  teamResult,
  type Question,
} from "../src/games/offside/data";
import { dailyDay } from "../src/lib/daily/daily";
import { isSingleSeason } from "../src/games/offside/filters";
import type { DailyToday, OffsideFriendsResult, OffsideGameResult } from "../src/lib/apiTypes";
import type { RoomView } from "../src/games/offside/protocol";
import { call, connect, getJson, newGuest } from "./test/helpers";
import { createRoom, editRoom, eventually, join as joinRoom, readRoom, roomStub, type Player } from "./test/rooms";
import { forgetMemos } from "./memo";

const post = (path: string, cookie: string, body?: unknown) =>
  call(path, {
    method: "POST",
    cookie,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const day = dailyDay();

describe("the Daily", () => {
  it("picks a question a day, never the same one within two weeks, nor the same kind or prompt within a week", async () => {
    await ensureDays(env, OFFSIDE_DAILY, "2027-03-01", 20);
    const { results } = await env.DB.prepare("SELECT item_ids FROM daily WHERE game = 'offside' AND day >= '2027-03-01' ORDER BY day").all<{
      item_ids: string;
    }>();
    const ids = results.map((r) => (JSON.parse(r.item_ids) as string[])[0]);
    expect(ids).toHaveLength(20);
    expect(ids.every((id) => getDailyQuestion(id))).toBe(true);
    const kind = (id: string) => kindOf(getDailyQuestion(id)!);
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j <= i + 14 && j < ids.length; j++) {
        expect(ids[j]).not.toBe(ids[i]);
        if (j <= i + 7) {
          expect(kind(ids[j])).not.toBe(kind(ids[i]));
          expect(getDailyQuestion(ids[j])!.most).not.toBe(getDailyQuestion(ids[i])!.most);
        }
      }
  });

  it("shows the question without the answer, scores the team, saves once and counts toward streaks", async () => {
    const [ann, bob] = [await newGuest(), await newGuest()];
    const peek = (await getJson<{ question: Record<string, unknown> }>(`/api/offside/daily/${day}/question`, ann.cookie)).question;
    expect(peek).not.toHaveProperty("best");
    const start = await post(`/api/offside/daily/${day}/start`, ann.cookie);
    expect(start.status).toBe(200);
    const { question } = (await start.json()) as { question: { id: string } };
    expect(question).toEqual(peek);
    const q = getDailyQuestion(question.id)!;

    // Not five different real players: refused.
    expect((await post(`/api/offside/daily/${day}/finish`, ann.cookie, { picks: q.best.slice(0, 4) })).status).toBe(400);
    expect((await post(`/api/offside/daily/${day}/finish`, ann.cookie, { picks: [...q.best.slice(0, 4), q.best[0]] })).status).toBe(400);
    expect((await post(`/api/offside/daily/${day}/finish`, ann.cookie, { picks: [...q.best.slice(0, 4), "Nobody FC"] })).status).toBe(400);

    // The best team scores its best score, and the server works it out itself.
    const finish = await post(`/api/offside/daily/${day}/finish`, ann.cookie, { picks: q.best });
    expect(finish.status).toBe(200);
    const { gameId, total } = (await finish.json()) as { gameId: string; total: number };
    expect(total).toBe(q.bestScore);
    expect((await post(`/api/offside/daily/${day}/finish`, ann.cookie, { picks: q.best })).status).toBe(409);
    expect((await post(`/api/offside/daily/${day}/start`, ann.cookie)).status).toBe(409);

    const today = await getJson<DailyToday>("/api/offside/daily", ann.cookie);
    expect(today.play).toMatchObject({ finished: true, total, gameId });
    expect(today.streak).toBe(1);

    const game = await getJson<OffsideGameResult>(`/api/games/${gameId}`, bob.cookie);
    expect(game).toMatchObject({ gameType: "offside", mode: "daily", day, score: total, isYou: false, bestScore: q.bestScore });
    expect(game.picks.map((p) => p.id)).toEqual(q.best);
  });

  it.each(["goals-titles-1", "goals-only-spanish"])("takes points off a team that's offside (%s)", async (id) => {
    const ann = await newGuest();
    await getJson(`/api/offside/daily/${day}/question`, ann.cookie);
    const { item_ids } = (await env.DB.prepare("SELECT item_ids FROM daily WHERE game = 'offside' AND day = ?").bind(day).first<{
      item_ids: string;
    }>())!;
    await env.DB.prepare("UPDATE daily SET item_ids = ? WHERE game = 'offside' AND day = ?")
      .bind(JSON.stringify([id]), day)
      .run();
    forgetMemos(); // The day was read (and kept) before the change.
    try {
      const q = getDailyQuestion(id)!;
      // Over the limit, or (with a filter) two picks that don't fit, among the best team's first three.
      const picks = [...q.best.slice(0, 3), ...offsidePicks(q, 2).map((p) => p.id)];
      const res = await post(`/api/offside/daily/${day}/finish`, ann.cookie, { picks });
      const result = teamResult(
        picks.map((p) => getPlayer(p)!),
        q,
      );
      expect(result.offside).toBe(true);
      expect(((await res.json()) as { total: number }).total).toBe(result.score);
      if (filterOf(q)) expect(result.score).toBe(q.best.slice(0, 3).reduce((n, p) => n + getPlayer(p)![q.most], 0));
    } finally {
      await env.DB.prepare("UPDATE daily SET item_ids = ? WHERE game = 'offside' AND day = ?").bind(item_ids, day).run();
      forgetMemos();
    }
  });
});

/** Players offside for a question, each with something of what counts: well over its limit, or not fitting its filter. */
function offsidePicks(q: Question, n: number) {
  return PLAYERS.filter((p) => knows(p, q) && p[q.most] > 0 && !q.best.includes(p.id))
    .filter((p) => (filterOf(q) ? !pickFits(p, q) : p[q.limited!] > q.limit! + 1))
    .slice(0, n);
}

// ── With friends ─────────────────────────────────────────────────────────

type P = Player<RoomView>;
const join = (code: string, name: string, opts?: { cookie?: string }) => joinRoom<RoomView>("offside", code, name, opts);

async function lobby(...names: string[]): Promise<{ code: string; players: P[]; cookies: string[] }> {
  const code = await createRoom("offside");
  const players: P[] = [];
  const cookies: string[] = [];
  for (const name of names) {
    const guest = await newGuest();
    cookies.push(guest.cookie);
    players.push(await join(code, name, { cookie: guest.cookie }));
  }
  return { code, players, cookies };
}

describe("with friends", () => {
  it("lets only the host change settings, to allowed counts and times", async () => {
    const { players } = await lobby("Ann", "Bob");
    let view = await players[0].state((r) => r.players.length === 2);
    expect(view.settings).toEqual({ questions: 5, seconds: 30 });
    players[1].send({ type: "settings", settings: { questions: 10, seconds: 60 } });
    players[0].send({ type: "settings", settings: { questions: 7, seconds: 60 } });
    players[0].send({ type: "settings", settings: { questions: 3, seconds: 45 } });
    view = await players[0].state((r) => r.settings.questions === 3);
    expect(view.settings).toEqual({ questions: 3, seconds: 45 });
    players[0].send({ type: "settings", settings: { questions: 3, seconds: 0 } });
    view = await players[0].state((r) => r.settings.seconds === 0);
    expect(view.settings).toEqual({ questions: 3, seconds: 0 });
  });

  it("keeps both of two quick setting changes: each sends only what changed", async () => {
    const { players } = await lobby("Ann");
    players[0].send({ type: "settings", settings: { questions: 3 } });
    players[0].send({ type: "settings", settings: { seconds: 0 } });
    expect((await players[0].state((r) => r.settings.seconds === 0)).settings).toEqual({ questions: 3, seconds: 0 });
  });

  it("gives a default name to anyone who joins without one, or under a name in use, which they can change in the lobby", async () => {
    const { code, players } = await lobby("Ann");
    const yak = await join(code, "");
    const given = (await yak.state((r) => r.players.length === 2)).players.find((p) => p.id === yak.id)!.name;
    expect(DEFAULT_NAMES).toContain(given);
    // Someone else joining under a name that's taken (on another device): a default one too.
    const second = await join(code, "ann");
    const secondName = (await second.state((r) => r.players.length === 3)).players.find((p) => p.id === second.id)!.name;
    expect(DEFAULT_NAMES).toContain(secondName);
    expect(secondName).not.toBe(given);
    // Someone else's name is refused (the lobby says so before sending); a new one is cleaned up and shown to everyone.
    yak.send({ type: "rename", name: "ann" });
    yak.send({ type: "rename", name: "  Zed  " });
    const view = await players[0].state((r) => r.players.some((p) => p.name === "Zed"));
    expect(view.players.map((p) => p.name)).toEqual(["Ann", "Zed", secondName]);
  });

  it("waits for everyone with no time limit", async () => {
    const { players } = await lobby("Ann", "Bob");
    players[0].send({ type: "settings", settings: { questions: 3, seconds: 0 } });
    await players[0].state((r) => r.settings.seconds === 0);
    players[0].send({ type: "start" });
    let view = await players[0].state((r) => r.phase === "question");
    expect(view.deadline).toBeNull();
    const q = FRIENDS_QUESTIONS.find((f) => f.id === view.question!.id)!;
    players[0].send({ type: "answer", pick: q.best[0] });
    view = await players[1].state((r) => r.players[0].answered);
    expect(view.phase).toBe("question");
    players[1].send({ type: "answer", pick: q.best[0] });
    view = await players[0].state((r) => r.phase === "reveal");
    expect(view.answers.map((a) => a.points)).toEqual([100, 100]);
  });

  it("doesn't keep a game played alone", async () => {
    const { players } = await lobby("Ann");
    players[0].send({ type: "settings", settings: { questions: 3, seconds: 0 } });
    await players[0].state((r) => r.settings.questions === 3);
    players[0].send({ type: "start" });
    let view = await players[0].state((r) => r.phase === "question");
    for (let i = 0; i < 3; i++) {
      players[0].send({ type: "answer", pick: FRIENDS_QUESTIONS.find((f) => f.id === view.question!.id)!.best[0] });
      await players[0].state((r) => r.phase === "reveal" && r.index === i);
      players[0].send({ type: "next" });
      if (i < 2) view = await players[0].state((r) => r.phase === "question" && r.index === i + 1);
    }
    view = await players[0].state((r) => r.phase === "over");
    expect(view.gameId).toBeNull();
  });

  it("hides picks until everyone's in, scores them out of 100, and saves the game at the end", async () => {
    const { code, players, cookies } = await lobby("Ann", "Bob");
    players[0].send({ type: "settings", settings: { questions: 3, seconds: 30 } });
    await players[0].state((r) => r.settings.questions === 3);
    players[0].send({ type: "start" });
    let view = await players[0].state((r) => r.phase === "question");
    expect(view.count).toBe(3);
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      const shown = view.question!;
      ids.push(shown.id);
      const q = FRIENDS_QUESTIONS.find((f) => f.id === shown.id)!;
      expect(shown).not.toHaveProperty("best");
      // Ann picks the best answer; Bob picks someone offside (over the limit, or not fitting the filter).
      players[0].send({ type: "answer", pick: "Nobody FC" });
      players[0].send({ type: "answer", pick: q.best[0] });
      view = await players[1].state((r) => r.players[0].answered);
      expect(view.answers).toEqual([]);
      const bob = offsidePicks(q, 1)[0];
      players[1].send({ type: "answer", pick: bob.id });
      view = await players[0].state((r) => r.phase === "reveal" && r.index === i);
      expect(view.answers.map((a) => [a.playerId, a.points])).toEqual([
        [players[0].id, 100],
        [players[1].id, pickPoints(bob, q)],
      ]);
      expect(view.best?.id).toBe(q.best[0]);
      // Only the host moves on.
      players[1].send({ type: "next" });
      players[0].send({ type: "next" });
      if (i < 2) view = await players[0].state((r) => r.phase === "question" && r.index === i + 1);
    }
    view = await players[0].state((r) => r.phase === "over");
    expect(new Set(ids).size).toBe(3);
    // Different pairings (not "most goals, 0 titles" then "most goals, 1 title", nor two nation filters).
    const pairing = (id: string) => {
      const q = FRIENDS_QUESTIONS.find((f) => f.id === id)!;
      const f = filterOf(q);
      // Seasons rounds are three kinds: one season, a few, and a club's era.
      const kind = f?.trait === "window" ? (f.club ? "club" : isSingleSeason(f) ? "season" : "seasons") : f?.trait;
      return `${q.most}-${kind ?? q.limited}`;
    };
    expect(new Set(ids.map(pairing)).size).toBe(3);
    // And different kinds (not goals three times over).
    expect(new Set(ids.map((id) => kindOf(FRIENDS_QUESTIONS.find((f) => f.id === id)!))).size).toBe(3);
    expect(view.players[0].score).toBe(300);
    expect(view.gameId).toMatch(/^g_/);

    const game = await getJson<OffsideFriendsResult>(`/api/games/${view.gameId}`, cookies[1]);
    expect(game).toMatchObject({ gameType: "offside", mode: "friends" });
    expect(game.players.map((p) => [p.name, p.score, p.place, p.isYou])).toEqual([
      ["Ann", 300, 1, false],
      ["Bob", view.players[1].score, 2, true],
    ]);
    expect(game.questions.map((q) => q.question.id)).toEqual(ids);
    expect(game.questions[0].answers[0]).toMatchObject({ name: "Ann", points: 100 });

    // Play again: new questions first, scores back to 0.
    players[0].send({ type: "playAgain" });
    view = await players[0].state((r) => r.phase === "question" && r.index === 0);
    expect(ids).not.toContain(view.question!.id);
    expect(view.players.map((p) => p.score)).toEqual([0, 0]);
    void code;
  });

  it("reveals when time's up, with 0 for no answer", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    players[0].send({ type: "start" });
    let view = await players[0].state((r) => r.phase === "question");
    const q = FRIENDS_QUESTIONS.find((f) => f.id === view.question!.id)!;
    players[0].send({ type: "answer", pick: q.best[0] });
    await players[0].state((r) => r.players[0].answered);
    await editRoom<{ deadline: number }>("offside", code, (r) => (r.deadline = Date.now() - 1));
    await runDurableObjectAlarm(roomStub("offside", code));
    view = await players[0].state((r) => r.phase === "reveal");
    expect(view.answers.map((a) => [a.playerId, a.pick?.id ?? null, a.points])).toEqual([
      [players[0].id, q.best[0], 100],
      [players[1].id, null, 0],
    ]);
    // Too late to answer now.
    players[1].send({ type: "answer", pick: q.best[0] });
    players[0].send({ type: "next" });
    view = await players[0].state((r) => r.phase === "question" && r.index === 1);
    expect(view.players.map((p) => p.score)).toEqual([100, 0]);
  });
});

describe("a TV showing a room", () => {
  /** Connect a TV to the room, and wait for its first look at the room (or its error). */
  async function tv(code: string): Promise<{ client: Awaited<ReturnType<typeof connect>>; first: Record<string, unknown> }> {
    const client = await connect(`/api/offside/rooms/${code}/ws?screen=1`);
    return { client, first: await client.next((m) => m.type === "state" || m.type === "error") };
  }

  it("gets every update without being a player, sees the picks at the reveal, and gives players colours", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const screen = await tv(code);
    expect(screen.first).toMatchObject({ type: "state", you: "", room: { screens: 1 } });
    const room = screen.first.room as RoomView;
    expect(room.players.map((p) => [p.name, p.color])).toEqual([
      ["Ann", 0],
      ["Bob", 1],
    ]);
    await players[1].state((r) => r.screens === 1);
    // Sending anything does nothing.
    screen.client.send({ type: "start" });
    players[0].send({ type: "start" });
    const q = (await players[0].state((r) => r.phase === "question")).question!;
    const pick = FRIENDS_QUESTIONS.find((f) => f.id === q.id)!.best[0];
    screen.client.send({ type: "answer", pick });
    for (const p of players) p.send({ type: "answer", pick });
    const seen = await screen.client.next((m) => m.type === "state" && (m.room as RoomView).phase === "reveal");
    expect((seen.room as RoomView).answers.map((a) => a.points)).toEqual([100, 100]);
  });

  it("tells players when it has finished a reveal's VAR check, only then, and not for the next one", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const screen = await tv(code);
    players[0].send({ type: "start" });
    const q = (await players[0].state((r) => r.phase === "question")).question!;
    // Not before the reveal.
    screen.client.send({ type: "revealDone" });
    const pick = FRIENDS_QUESTIONS.find((f) => f.id === q.id)!.best[0];
    for (const p of players) p.send({ type: "answer", pick });
    let view = await players[0].state((r) => r.phase === "reveal");
    expect(view.revealDone).toBe(false);
    // A player can't say it for the TV.
    players[1].send({ type: "revealDone" });
    screen.client.send({ type: "revealDone" });
    view = await players[1].state((r) => r.revealDone);
    expect(view.revealDone).toBe(true);
    // The next question starts without it.
    players[0].send({ type: "next" });
    view = await players[0].state((r) => r.phase === "question");
    expect(view.revealDone).toBe(false);
  });

  it("isn't counted once it's gone, and can be disconnected by the host, and only the host", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const first = await tv(code);
    await players[0].state((r) => r.screens === 1);
    first.client.ws.close(1000);
    await players[0].state((r) => r.screens === 0);
    const screen = await tv(code);
    await players[0].state((r) => r.screens === 1);
    players[1].send({ type: "dropScreens" });
    players[0].send({ type: "dropScreens" });
    expect(await screen.client.next((m) => m.type === "error")).toMatchObject({ error: "kicked" });
    await players[1].state((r) => r.screens === 0);
  });

  it("keeps a room nobody's joined while it shows it (a room made on the TV), then lets it go", async () => {
    const code = await createRoom("offside");
    const screen = await tv(code);
    const longAgo = (r: { emptySince: number | null } | null) => {
      if (r) r.emptySince = Date.now() - 60 * 60 * 1000;
    };
    await editRoom("offside", code, longAgo);
    await runDurableObjectAlarm(roomStub("offside", code));
    expect(await readRoom("offside", code)).not.toBeNull();
    // The first to join is the host.
    const ann = await join(code, "Ann");
    expect((await ann.state((r) => r.players.length === 1)).players[0].isHost).toBe(true);
    ann.send({ type: "leave" });
    // The TV's gone: the room goes too.
    screen.client.ws.close(1000);
    await eventually(async () => {
      await editRoom("offside", code, longAgo);
      await runDurableObjectAlarm(roomStub("offside", code));
      return (await readRoom("offside", code)) === null;
    });
  });

  it("can't show a room that doesn't exist", async () => {
    expect((await tv("ZZZZ")).first).toMatchObject({ type: "error", error: "no_room" });
  });
});

describe("games from before an offside pick scored nothing", () => {
  // Saved straight to the database, finished long before the change.
  async function saveOld(id: string, settings: unknown, userId: string, score: number) {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO games (id, game_type, settings, started_at, finished_at) VALUES (?, 'offside', ?, 1, 2)").bind(
        id,
        JSON.stringify(settings),
      ),
      env.DB.prepare("INSERT INTO game_players (game_id, user_id, display_name, score, place) VALUES (?, ?, 'Ann', ?, 1)").bind(
        id,
        userId,
        score,
      ),
    ]);
  }

  it("keeps a Daily's saved score", async () => {
    const { id, cookie } = await newGuest();
    const question = getDailyQuestion("goals-titles-3")!;
    await saveOld("g_olddaily", { mode: "daily", day: "2026-01-01", number: 1, question: question.id, picks: question.best }, id, 123);
    const game = await getJson<OffsideGameResult>("/api/games/g_olddaily", cookie);
    expect(game).toMatchObject({ score: 123, offside: false, offsidePicks: [false, false, false, false, false] });
  });

  it("keeps a friends round's old points: going over a small limit cost a quarter for each one over", async () => {
    const { id, cookie } = await newGuest();
    const q = FRIENDS_QUESTIONS.find((f) => f.limited === "titles" && f.limit === 1)!;
    const over = PLAYERS.find((p) => knows(p, q) && p.titles === 2 && p[q.most] > 0)!;
    await saveOld("g_oldfriends", { mode: "friends", questions: [{ id: q.id, picks: { Ann: over.id } }] }, id, 0);
    const game = await getJson<OffsideFriendsResult>("/api/games/g_oldfriends", cookie);
    expect(game.questions[0].answers[0].points).toBe(Math.min(100, Math.round((100 * Math.round(over[q.most] * 0.75)) / q.bestScore)));
    expect(pickPoints(over, q)).toBe(0);
  });
});
