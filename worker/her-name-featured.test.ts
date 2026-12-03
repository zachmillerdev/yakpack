// Her name's Woman of the day (her-name-featured.ts): picked by the nightly run, with Wikipedia and Claude stood in
// for, and shown (with how many named her) once you've finished the day.
import { env } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ensureDays } from "./daily";
import { HER_NAME_DAILY } from "./her-name-daily";
import {
  commonsPhoto,
  ensureFeatured,
  featuredOn,
  firstSentence,
  fromWikipedia,
  goodSummary,
  openingSentences,
  hardestRound,
  plainText,
  shortArtist,
  summaryPrompt,
  talksToItself,
  tidyCredit,
} from "./her-name-featured";
import FEATURED from "../src/games/her-name/data/featured.json";
import { CATEGORIES, levelOf } from "../src/games/her-name/categories";
import { addDays, dailyDay } from "../src/lib/daily/daily";
import { call, getJson, newGuest } from "./test/helpers";

const CURIE_IMAGE = "https://upload.wikimedia.org/wikipedia/commons/c/c8/Marie_Curie_c._1920s.jpg";

/** Stand-ins for Wikipedia, Commons and Claude: what each request gets back, and every address asked. */
function fakeWeb(opts: { summary?: string | null; replies?: string[]; image?: string; claudeFails?: boolean; noPhotoFirst?: number } = {}) {
  const asked: string[] = [];
  const prompts: string[] = [];
  const replies = [...(opts.replies ?? [])];
  let pages = 0;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    asked.push(url);
    if (url.startsWith("https://en.wikipedia.org/api/rest_v1/page/summary/")) {
      const title = decodeURIComponent(url.split("/").pop()!).replace(/_/g, " ");
      const photo = pages++ >= (opts.noPhotoFirst ?? 0);
      return Response.json({
        type: "standard",
        title,
        description: "polish-French physicist and chemist (1867–1934)",
        extract: `${title} was a physicist. She won two Nobel Prizes.`,
        originalimage: photo ? { source: opts.image ?? CURIE_IMAGE, width: 1549 } : undefined,
        content_urls: { desktop: { page: `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}` } },
      });
    }
    if (url.startsWith("https://en.wikipedia.org/w/api.php")) {
      const title = new URL(url).searchParams.get("titles");
      return Response.json({
        query: { pages: [{ title, extract: `${title} was a physicist.\nShe won two Nobel Prizes, in 1903 and 1911.` }] },
      });
    }
    if (url.startsWith("https://commons.wikimedia.org/w/api.php")) {
      return Response.json({
        query: {
          pages: [
            {
              imageinfo: [
                {
                  extmetadata: {
                    Artist: { value: '<a href="x">Henri Manuel</a>' },
                    LicenseShortName: { value: "Public domain" },
                  },
                },
              ],
            },
          ],
        },
      });
    }
    if (url.startsWith("https://api.anthropic.com/")) {
      if (opts.claudeFails) return new Response("down", { status: 500 });
      const body = JSON.parse(input instanceof Request ? await input.clone().text() : String(init?.body ?? "{}")) as {
        messages: { content: string }[];
      };
      prompts.push(body.messages[0].content);
      return Response.json({
        id: "msg_1",
        type: "message",
        role: "assistant",
        model: "claude-haiku-5-5",
        content: [{ type: "text", text: replies.shift() ?? opts.summary ?? "The first woman to win a Nobel Prize. She won two." }],
        stop_reason: "end_turn",
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 10 },
      });
    }
    return new Response("not found", { status: 404 });
  });
  return Object.assign(asked, { prompts });
}

afterEach(() => vi.restoreAllMocks());

const pickDays = async (from: string, count: number) => {
  await ensureDays(env, HER_NAME_DAILY, from, count);
  await ensureFeatured(env, addDays(from, count - 1));
  const { results } = await env.DB.prepare(
    "SELECT f.day, f.woman_id, f.category, d.item_ids FROM her_name_featured f JOIN daily d ON d.game = 'her-name' AND d.day = f.day WHERE f.day BETWEEN ? AND ? ORDER BY f.day",
  )
    .bind(from, addDays(from, count - 1))
    .all<{ day: string; woman_id: number; category: string; item_ids: string }>();
  return results;
};

describe("picking the Woman of the day", () => {
  it("takes a woman from each day's hard round, never the same one twice", async () => {
    fakeWeb();
    const days = await pickDays("2031-01-01", 40);
    expect(days).toHaveLength(40);
    for (const d of days) {
      expect(levelOf(d.category)).toBe("hard");
      expect(JSON.parse(d.item_ids)).toContain(d.category);
      const candidates = (FEATURED as unknown as Record<string, [number, string][]>)[d.category].map(([id]) => id);
      expect(candidates).toContain(d.woman_id);
    }
    expect(new Set(days.map((d) => d.woman_id)).size).toBe(40);
  });

  it("saves her name, Claude's summary, a Commons photo and its credit", async () => {
    const asked = fakeWeb();
    await pickDays("2032-01-01", 1);
    const woman = (await featuredOn(env, "2032-01-01"))!;
    expect(woman.summary).toBe("The first woman to win a Nobel Prize. She won two.");
    expect(woman.description).toBe("Polish-French physicist and chemist (1867–1934)");
    expect(woman.photo).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Marie_Curie_c._1920s.jpg/500px-Marie_Curie_c._1920s.jpg",
    );
    expect(woman.credit).toBe("Henri Manuel, Public domain");
    expect(woman.photoPage).toBe("https://commons.wikimedia.org/wiki/File:Marie_Curie_c._1920s.jpg");
    expect(asked.some((u) => u.startsWith("https://api.anthropic.com/"))).toBe(true);
    // Run again: the day keeps her.
    await ensureFeatured(env, "2032-01-01");
    expect((await featuredOn(env, "2032-01-01"))!.id).toBe(woman.id);
  });

  it("falls back to Wikipedia's opening, and leaves out a photo that isn't on Commons", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeWeb({ claudeFails: true, image: "https://upload.wikimedia.org/wikipedia/en/1/12/Poster.jpg" });
    await pickDays("2033-01-01", 1);
    const woman = (await featuredOn(env, "2033-01-01"))!;
    expect(woman.summary).toMatch(/^.+ was a physicist\. She won two Nobel Prizes\.$/);
    expect(woman.photo).toBeNull();
    expect(woman.credit).toBeNull();
    // Else the next tests' runs would write it again (asking Wikipedia and Claude).
    await env.DB.prepare("UPDATE her_name_featured SET summary = 'She was a physicist.' WHERE day = '2033-01-01'").run();
  });

  it("passes over a woman without a photo for the next one with one, and only asks Claude about her", async () => {
    const asked = fakeWeb({ noPhotoFirst: 1 });
    await pickDays("2035-01-01", 1);
    const woman = (await featuredOn(env, "2035-01-01"))!;
    const pages = asked.filter((u) => u.includes("/page/summary/"));
    expect(pages).toHaveLength(2);
    expect(woman.url).toBe(
      `https://en.wikipedia.org/wiki/${encodeURIComponent(decodeURIComponent(pages[1].split("/").pop()!).replace(/_/g, " "))}`,
    );
    expect(woman.photo).not.toBeNull();
    expect(asked.filter((u) => u.startsWith("https://api.anthropic.com/"))).toHaveLength(1);
  });

  it("takes the first woman anyway when none of the next few has a photo", async () => {
    const asked = fakeWeb({ noPhotoFirst: 99 });
    await pickDays("2036-01-01", 1);
    const woman = (await featuredOn(env, "2036-01-01"))!;
    const pages = asked.filter((u) => u.includes("/page/summary/"));
    expect(pages).toHaveLength(3);
    expect(woman.url).toBe(
      `https://en.wikipedia.org/wiki/${encodeURIComponent(decodeURIComponent(pages[0].split("/").pop()!).replace(/_/g, " "))}`,
    );
    expect(woman.photo).toBeNull();
  });

  it("writes from her article's introduction, and asks again when a reply talks to itself", async () => {
    const web = fakeWeb({
      replies: [
        "She was a physicist. Wait, I need to stick to the facts. Revised: She was a physicist.",
        "She won two Nobel Prizes, in physics and chemistry.",
      ],
    });
    await pickDays("2037-01-01", 1);
    expect((await featuredOn(env, "2037-01-01"))!.summary).toBe("She won two Nobel Prizes, in physics and chemistry.");
    expect(web.prompts).toHaveLength(2);
    expect(web.prompts[0]).toContain("She won two Nobel Prizes, in 1903 and 1911.");
  });

  it("falls back to Wikipedia's opening sentences when both replies are bad", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeWeb({ replies: ["Here is the note:\nShe was a physicist.", "Let me revise that. She was a physicist."] });
    await pickDays("2038-01-01", 1);
    expect((await featuredOn(env, "2038-01-01"))!.summary).toMatch(/^.+ was a physicist\. She won two Nobel Prizes\.$/);
    await env.DB.prepare("UPDATE her_name_featured SET summary = 'She was a physicist.' WHERE day = '2038-01-01'").run();
  });

  it("writes a saved summary that talks to itself again", async () => {
    fakeWeb();
    await pickDays("2039-01-01", 2);
    const bad = "She was a goalkeeper. Wait, I need to stick strictly to the provided facts. Revised: She was a goalkeeper.";
    await env.DB.prepare("UPDATE her_name_featured SET summary = ? WHERE day = '2039-01-01'").bind(bad).run();
    const good = (await featuredOn(env, "2039-01-02"))!.summary;
    fakeWeb({ summary: "She won two Nobel Prizes, in physics and chemistry." });
    await ensureFeatured(env, "2039-01-02");
    expect((await featuredOn(env, "2039-01-01"))!.summary).toBe("She won two Nobel Prizes, in physics and chemistry.");
    expect((await featuredOn(env, "2039-01-02"))!.summary).toBe(good);
  });

  it("writes a saved fallback (Wikipedia's opening) again, once Claude can be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeWeb({ claudeFails: true });
    await pickDays("2039-02-01", 1);
    const her = (await featuredOn(env, "2039-02-01"))!;
    // Wikipedia's opening names her by her page's title, which can differ from her name ("Rosé (singer)").
    expect(her.summary).toMatch(/^.+ was a physicist\. She won two Nobel Prizes\.$/);
    fakeWeb({ summary: "She won two Nobel Prizes, in physics and chemistry." });
    await ensureFeatured(env, "2039-02-01");
    expect((await featuredOn(env, "2039-02-01"))!.summary).toBe("She won two Nobel Prizes, in physics and chemistry.");
  });

  it("skips a day it can't look up, for the next night to try again", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await pickDays("2034-01-01", 2)).toEqual([]);
  });

  it("has women for every hard category", () => {
    const featured = FEATURED as unknown as Record<string, [number, string][]>;
    for (const c of CATEGORIES.filter((c) => !c.retired && levelOf(c.id) === "hard"))
      expect(featured[c.id]?.length, c.id).toBeGreaterThan(5);
  });
});

describe("showing her", () => {
  it("only after you finish, with how many players named her", async () => {
    fakeWeb();
    const day = dailyDay();
    await ensureDays(env, HER_NAME_DAILY, day, 1);
    await ensureFeatured(env, day);
    const her = (await featuredOn(env, day))!;
    const [ann, bob] = [await newGuest(), await newGuest()];
    const finish = (cookie: string, named: number[]) =>
      call(`/api/her-name/daily/${day}/finish`, {
        method: "POST",
        cookie,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          rounds: [
            { points: 0, named: [] },
            { points: 0, named: [] },
            { points: 2, named },
          ],
        }),
      });
    expect((await call(`/api/her-name/daily/${day}/woman`, { cookie: ann.cookie })).status).toBe(403);
    await finish(ann.cookie, [her.id]);
    await finish(bob.cookie, [36153]);
    const shown = await getJson<{ woman: { id: number; summary: string }; named: number; players: number }>(
      `/api/her-name/daily/${day}/woman`,
      bob.cookie,
    );
    expect(shown.woman.id).toBe(her.id);
    expect(shown).toMatchObject({ named: 1, players: 2 });
  });

  it("gives a day played before she existed one too, counting who already named her", async () => {
    fakeWeb();
    const day = "2026-11-10";
    await ensureDays(env, HER_NAME_DAILY, day, 1);
    const { item_ids } = (await env.DB.prepare("SELECT item_ids FROM daily WHERE game = 'her-name' AND day = ?")
      .bind(day)
      .first<{ item_ids: string }>())!;
    const featured = FEATURED as unknown as Record<string, [number, string][]>;
    const everyone = (JSON.parse(item_ids) as string[]).flatMap((c) => (featured[c] ?? []).map(([id]) => id));
    const [ann, bob, cat] = [await newGuest(), await newGuest(), await newGuest()];
    for (const [guest, named] of [
      [ann, everyone],
      [bob, everyone],
      [cat, []],
    ] as const)
      await call(`/api/her-name/daily/${day}/finish`, {
        method: "POST",
        cookie: guest.cookie,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          rounds: [
            { points: 0, named: [] },
            { points: 0, named: [] },
            { points: 1, named },
          ],
        }),
      });
    await ensureFeatured(env, "2026-11-12");
    expect(await featuredOn(env, day)).not.toBeNull();
    const shown = await getJson<{ named: number; players: number }>(`/api/her-name/daily/${day}/woman`, cat.cookie);
    expect(shown).toMatchObject({ named: 2, players: 3 });
  });

  it("has none for a day without her", async () => {
    const guest = await newGuest();
    const day = "2026-11-20";
    await ensureDays(env, HER_NAME_DAILY, day, 1);
    await call(`/api/her-name/daily/${day}/finish`, {
      method: "POST",
      cookie: guest.cookie,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ rounds: [0, 0, 0].map((points) => ({ points, named: [] })) }),
    });
    expect(await getJson(`/api/her-name/daily/${day}/woman`, guest.cookie)).toEqual({ woman: null, named: 0, players: 0 });
  });
});

describe("helpers", () => {
  it("keeps only Commons photos, at 500 pixels wide when they're bigger", () => {
    expect(commonsPhoto({ source: CURIE_IMAGE, width: 400 })).toEqual({ url: CURIE_IMAGE, file: "Marie_Curie_c._1920s.jpg" });
    expect(commonsPhoto({ source: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Logo.svg", width: 900 })?.url).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/a/ab/Logo.svg",
    );
    expect(commonsPhoto({ source: "https://upload.wikimedia.org/wikipedia/en/1/12/Poster.jpg", width: 900 })).toBeNull();
    expect(commonsPhoto(undefined)).toBeNull();
  });

  it("reads plain text and first sentences", () => {
    expect(plainText('<bdi><a href="x">Henri&nbsp;Manuel</a></bdi> &amp; co')).toBe("Henri Manuel & co");
    expect(firstSentence("She won in 1903. Then in 1911.")).toBe("She won in 1903.");
    expect(firstSentence("No full stop")).toBe("No full stop");
    const kim =
      "Kim Ji-won is a South Korean actress. She gained recognition through her roles in the television series The Heirs (2013) and Descendants of the Sun (2016), both written by Kim Eun-sook. She later established herself in leading roles in Fight for My Way (2017), Arthdal Chronicles (2019), My Liberation Notes (2022), and Queen of Tears (2024).";
    expect(openingSentences(kim)).toBe(
      "Kim Ji-won is a South Korean actress. She gained recognition through her roles in the television series The Heirs (2013) and Descendants of the Sun (2016), both written by Kim Eun-sook.",
    );
    expect(openingSentences(`She ${"won again and ".repeat(30)}won. She lost.`)).toMatch(/won\.$/);
    expect(fromWikipedia("Kim Ji-won is a South Korean actress.", "Kim Ji-won")).toBe(true);
    expect(fromWikipedia("Elisabeth of Austria was Empress of Austria.", "Empress Elisabeth of Austria")).toBe(true);
    expect(fromWikipedia("She starred in Queen of Tears.", "Kim Ji-won")).toBe(false);
    expect(fromWikipedia("The first woman to win a Nobel Prize.", "Marie Curie")).toBe(false);
    expect(summaryPrompt("Marie Curie", "Text.")).toContain("<text>\nText.\n</text>");
  });

  it("features from the hard round, or an old day's hardest", () => {
    expect(hardestRound(["actresses", "writers", "tennis"])).toBe("tennis");
    expect(hardestRound(["tennis", "actresses"])).toBe("tennis");
    expect(hardestRound(["actresses", "writers"])).toBe("writers");
    expect(hardestRound(["no-such-category"])).toBeUndefined();
  });

  it("only shows replies that are a plain note", () => {
    expect(goodSummary("She ruled Russia for 34 years. Under her, Russia became a great power of Europe.")).toBe(true);
    expect(goodSummary("She is a Brazilian-American model and designer.")).toBe(true);
    expect(goodSummary("She was a goalkeeper. Wait, I need to stick strictly to the provided facts. Revised: She was a goalkeeper.")).toBe(
      false,
    );
    expect(goodSummary("Here's the note: She was a goalkeeper.")).toBe(false);
    expect(goodSummary("She was a goalkeeper.\n\nShe won.")).toBe(false);
    expect(goodSummary("Short.")).toBe(false);
    expect(goodSummary("She won. She won. She won. She won.")).toBe(false);
    expect(goodSummary(`She ${"won again and ".repeat(20)}won.`)).toBe(false);
    expect(goodSummary("She was sentenced to prison in 1923 and freed in 1925.")).toBe(true);
    expect(talksToItself("She won. Wait, I need to check.")).toBe(true);
    expect(talksToItself(`She ${"won again and ".repeat(20)}won.`)).toBe(false);
  });

  it("tidies a photo credit", () => {
    const cases: [string, string][] = [
      ["Henri Manuel, Public domain", "Henri Manuel, Public domain"],
      ["Gage Skidmore from Peoria, AZ, United States of America, CC BY-SA 2.0", "Gage Skidmore, CC BY-SA 2.0"],
      [
        "Steffi_Graf_in_Hamburg.jpg : Mark Henckel from Hamburg-Altona, Deutschland ( https://x ), CC BY-SA 2.0",
        "Mark Henckel, CC BY-SA 2.0",
      ],
      [
        "Immediate source: MOFA/Japanese Embassy to South Africa, via the press office, CC BY 4.0",
        "MOFA/Japanese Embassy to South Africa, CC BY 4.0",
      ],
      ["By Christopherpeterson at English Wikipedia, CC BY 3.0, https://x, CC BY-SA 3.0", "Christopherpeterson, CC BY-SA 3.0"],
      ["Unknown author Unknown author, Public domain", "Unknown author, Public domain"],
      ["https://www.flickr.com/photos/33530571@N02/, CC BY 2.0", "flickr.com, CC BY 2.0"],
      ["User:Zafer, CC BY-SA 4.0", "Zafer, CC BY-SA 4.0"],
      ["Eric Carpenter for en:Metro-Goldwyn-Mayer, Public domain", "Eric Carpenter for Metro-Goldwyn-Mayer, Public domain"],
      ["Claire Flanders, photographer, Washington, D.C., Public domain", "Claire Flanders, Public domain"],
      ["Capitol Records., Public domain", "Capitol Records, Public domain"],
      ['Photo portrait credited to "Talbot", Public domain', 'Photo portrait credited to "Talbot", Public domain'],
      ["KD756, CC0", "KD756, CC0"],
      ["Unknown author; uploaded by someone", "Unknown author"],
      ["Public domain", "Public domain"],
      // Credits saved before tidying moved here: cut short, with "…".
      ["Immediate source: MOFA/Japanese Embassy to South Africa,…, CC BY 4.0", "MOFA/Japanese Embassy to South Africa, CC BY 4.0"],
      ["Kingkongphoto & www.celebrity-photos.com from Laurel…, CC BY-SA 2.0", "Kingkongphoto & www.celebrity-photos.com, CC BY-SA 2.0"],
    ];
    for (const [saved, shown] of cases) {
      expect(tidyCredit(saved), saved).toBe(shown);
      expect(tidyCredit(shown), shown).toBe(shown);
    }
    expect(shortArtist("A ".repeat(40) + "end")).toMatch(/^(A ){19}A…$/);
  });
});
