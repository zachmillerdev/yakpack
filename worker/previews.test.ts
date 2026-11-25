// Link previews (previews.ts): each page's HTML gets its own title, description and image. The built app is
// stood in for by a small index.html, so these tests don't need a build first.
import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import worker from "./index";
import { saveBallparkGame, saveGameSummary } from "./history";
import { newGuest } from "./test/helpers";

const INDEX = `<!doctype html><html><head>
<title>Yak Pack</title>
<meta name="description" content="Default" />
<meta property="og:title" content="Default" />
<meta name="twitter:title" content="Default" />
</head><body><div id="root"></div></body></html>`;

const ASSETS = {
  fetch: async (request: Request) =>
    new URL(request.url).pathname.endsWith(".png")
      ? new Response("png", { headers: { "content-type": "image/png" } })
      : new Response(INDEX, { headers: { "content-type": "text/html; charset=utf-8" } }),
} as unknown as Fetcher;

async function page(
  path: string,
  method = "GET",
): Promise<{ title: string; description: string; tags: Record<string, string>; html: string }> {
  const res = await worker.fetch(new Request(`http://yakpack.fun${path}`, { method }), { ...env, ASSETS });
  const html = await res.text();
  const tags: Record<string, string> = {};
  for (const m of html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)"/g)) tags[m[1]] = m[2];
  return { title: html.match(/<title>(.*?)<\/title>/)?.[1] ?? "", description: tags.description, tags, html };
}

describe("link previews", () => {
  it("puts each page's preview in its HTML, in place of the defaults", async () => {
    const p = await page("/ballpark");
    expect(p.title).toBe("Ballpark");
    expect(p.description).toMatch(/^The closer you get/);
    expect(p.tags["og:title"]).toBe("Ballpark");
    expect(p.tags["og:image"]).toBe("https://yakpack.fun/og/ballpark.jpg?v=2");
    expect(p.tags["og:url"]).toBe("https://yakpack.fun/ballpark");
    expect(p.tags["og:site_name"]).toBe("Yak Pack");
    expect(p.tags["twitter:card"]).toBe("summary_large_image");
    expect(p.html.match(/og:title/g)).toHaveLength(1);
    expect(p.html).not.toContain('content="Default"');
  });

  it.each([
    ["/", "Yak Pack"],
    ["/slice/", "Slice"],
    ["/think-twice", "Think Twice"],
    ["/slice?room=kqtr", "Join my Slice game"],
    ["/think-twice?room=KQTR", "Think Twice"],
    ["/ballpark/history", "My Ballpark games"],
    ["/slice/daily/2026-11-15", "Slice daily pie"],
    ["/ballpark/daily/2026-11-15", "Ballpark daily lineup"],
    ["/slice/old-pies", "Slice old pies"],
    ["/ballpark/past-lineups", "Ballpark past lineups"],
    ["/ballpark/results/g_missing", "Ballpark"],
    ["/her-name", "Her name"],
    ["/her-name/daily/2026-11-15", "Her name daily roll call"],
    ["/her-name/past-roll-calls", "Her name past roll calls"],
    ["/her-name/all", "Name them all · Her name"],
    ["/dibs", "Dibs"],
    ["/dibs/daily/2026-11-15", "Dibs daily"],
    ["/dibs/past-dailies", "Dibs past dailies"],
    ["/offside/past-lineups", "Offside past lineups"],
    ["/offside/past-dailies", "Offside past lineups"],
    ["/dibs?room=KQTR", "Join my Dibs game"],
  ])("titles %s as %s", async (path, title) => {
    expect((await page(path)).title).toBe(title);
  });

  it("names the day of a daily, and the room of an invite", async () => {
    expect((await page("/slice/daily/2026-11-15")).description).toBe(
      "The daily pie for Sunday, November 15: 5 categories, the same for everyone.",
    );
    expect((await page("/ballpark/daily/2026-11-15")).description).toMatch(/^The daily lineup for Sunday, November 15: 10 questions/);
    expect((await page("/ballpark/daily/2026-11-24")).description).toMatch(/: 5 questions/);
    expect((await page("/slice?room=KQTR")).description).toMatch(/^Room KQTR\./);
  });

  it("escapes what it puts in the HTML", async () => {
    const ann = await newGuest();
    const id = await saveGameSummary(env, {
      gameType: "slice",
      settings: { rounds: 5, timer: 30, categories: [] },
      startedAt: 1,
      finishedAt: 2,
      players: [{ userId: ann.id, name: 'A"<b>', score: 7 }],
    });
    const p = await page(`/slice/results/${id}`);
    expect(p.tags["og:title"]).toBe("A&quot;&lt;b&gt; scored 7 points in Slice");
  });

  it("says who won a game, or who tied", async () => {
    const [a, b, c] = [await newGuest(), await newGuest(), await newGuest()];
    const game = (scores: number[]) =>
      saveBallparkGame(env, {
        settings: { rounds: 10, timer: 30 },
        startedAt: 1,
        finishedAt: 2,
        players: [a, b, c].slice(0, scores.length).map((g, i) => ({ userId: g.id, name: ["Ann", "Bob", "Cat"][i], score: scores[i] })),
        questions: [],
      });
    const won = await page(`/ballpark/results/${await game([300, 200])}`);
    expect(won.title).toBe("Ann won Ballpark with 300 points");
    expect(won.description).toBe("2 players · 10 questions. See every answer and how everyone scored.");
    expect((await page(`/ballpark/results/${await game([300, 300, 300])}`)).title).toBe(
      "Ann, Bob &amp; Cat tied in Ballpark, with 300 points",
    );
    expect((await page(`/ballpark/results/${await game([5])}`)).description).toMatch(/^1 player · /);
  });

  it("leaves anything that isn't a page alone", async () => {
    const res = await worker.fetch(new Request("http://yakpack.fun/og/ballpark.png"), { ...env, ASSETS });
    expect(await res.text()).toBe("png");
    expect((await page("/ballpark", "HEAD")).tags["og:title"]).toBe("Default");
    expect((await page("/unknown-game")).title).toBe("Yak Pack");
  });

  it("gives a roll call's points, not a stand-in name", async () => {
    const ann = await newGuest();
    const id = await saveGameSummary(env, {
      gameType: "her-name",
      settings: { mode: "daily", day: "2026-11-15", number: 12, rounds: [] },
      startedAt: 1,
      finishedAt: 2,
      players: [{ userId: ann.id, name: "You", score: 79 }],
      keepDisplayNames: true,
    });
    const p = await page(`/her-name/results/${id}`);
    expect(p.title).toBe("79 points in Her name roll call #12");
    expect(p.tags["og:image"]).toBe("https://yakpack.fun/og/her-name.png?v=2");
  });
});
