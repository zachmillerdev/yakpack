// Her name's Woman of the day: after each day's roll call, one woman from one of its rounds, with a photo and a short
// summary, so people learn who she is. The nightly run picks her for each day it picks (today and the week ahead) and
// saves everything her screen shows (the her_name_featured table), so players never wait on Wikipedia or Claude:
//   1. Who: the best-known woman who hasn't been featured yet, from whichever of the day's categories has the most such
//      women, from data/featured.json (Familiar women, made by scripts/her-name/build.mjs; the Worker can't hold the
//      whole list). Not a woman known mainly for crimes (Ghislaine Maxwell, a serial killer): Claude (Haiku) is asked
//      about each one first.
//   2. Her description, opening paragraph and photo from Wikipedia's page summary, and the photo's author and license
//      from Wikimedia Commons. Only Commons photos (free to reuse); without one the screen shows her initials.
//   3. Two plain sentences about her, written by Claude (Haiku) from that paragraph alone; if that fails, Wikipedia's
//      first sentence.
// Anything that goes wrong leaves the day without her (its screen is skipped) and is tried again the next night. Days
// from before there was a Woman of the day get one too, the first night (with how many of their players named her).
import Anthropic from "@anthropic-ai/sdk";
import FEATURED from "../src/games/her-name/data/featured.json";
import type { Env } from "./env";
import { memo } from "./memo";

/** [Wikidata number, English Wikipedia title], best known first, by category. */
const CANDIDATES = FEATURED as unknown as Record<string, [number, string][]>;

export const SUMMARY_MODEL = "claude-haiku-5-5";
/** The daily_counts slot that counts the players who named the day's Woman of the day (score 1). */
export const NAMED_HER_SLOT = -2;
/** How much of her article's introduction Claude gets to write from. */
const INTRO_CHARS = 2500;
/** How many women to look up for a day, for one with a photo. */
const PHOTO_TRIES = 3;
/** The most women to look up for a day in all, counting those left out for their crimes. */
const MAX_LOOKUPS = 10;

/** What Wikipedia and Wikimedia ask automated clients to send. */
const HEADERS = { "User-Agent": "her-name-daily/1.0", "Api-User-Agent": "her-name-daily/1.0" };

export interface FeaturedWoman {
  id: number;
  name: string;
  description: string | null;
  summary: string;
  photo: string | null;
  credit: string | null;
  photoPage: string | null;
  url: string;
}

interface FeaturedRow {
  woman_id: number;
  name: string;
  description: string | null;
  summary: string;
  photo_url: string | null;
  photo_credit: string | null;
  photo_page: string | null;
  wiki_url: string;
}

/** Each day's Woman of the day, kept 10 minutes per Worker instance (the nightly run may rewrite a summary). */
const featured = memo<FeaturedWoman | null>(10 * 60 * 1000);

export async function featuredOn(env: Env, day: string): Promise<FeaturedWoman | null> {
  const hit = featured.get(day);
  if (hit !== undefined) return hit;
  const woman = await readFeatured(env, day);
  featured.set(day, woman);
  return woman;
}

async function readFeatured(env: Env, day: string): Promise<FeaturedWoman | null> {
  const r = await env.DB.prepare(
    "SELECT woman_id, name, description, summary, photo_url, photo_credit, photo_page, wiki_url FROM her_name_featured WHERE day = ?",
  )
    .bind(day)
    .first<FeaturedRow>();
  return r
    ? {
        id: r.woman_id,
        name: r.name,
        description: r.description,
        summary: r.summary,
        photo: r.photo_url,
        credit: r.photo_credit && (tidyCredit(r.photo_credit) || null),
        photoPage: r.photo_page,
        url: r.wiki_url,
      }
    : null;
}

/**
 * Pick and save the Woman of the day for every day up to `through` whose roll call is picked and who doesn't have her
 * yet (the days ahead, and past days from before she existed). Days are done one at a time, in order, so no woman is
 * featured twice.
 */
export async function ensureFeatured(env: Env, through: string): Promise<void> {
  const [{ results: days }, { results: done }] = await Promise.all([
    env.DB.prepare(
      `SELECT day, item_ids FROM daily
       WHERE game = 'her-name' AND day <= ? AND day NOT IN (SELECT day FROM her_name_featured) ORDER BY day`,
    )
      .bind(through)
      .all<{ day: string; item_ids: string }>(),
    env.DB.prepare("SELECT day, woman_id FROM her_name_featured").all<{ day: string; woman_id: number }>(),
  ]);
  // Each woman's latest day, for picking someone fresh (or, once a category runs out, whoever was longest ago).
  const lastFeatured = new Map<number, string>();
  for (const r of done) if ((lastFeatured.get(r.woman_id) ?? "") < r.day) lastFeatured.set(r.woman_id, r.day);

  // Filled in this run: a fallback among them was just tried twice, so it waits for the next night.
  const filled = new Set<string>();
  for (const { day, item_ids } of days) {
    const category = categoryToFeature(JSON.parse(item_ids) as string[], lastFeatured);
    const candidates = category ? CANDIDATES[category] : [];
    if (!candidates.length) continue;
    // Women not featured yet first, best known first; then whoever was featured longest ago.
    const order = [
      ...candidates.filter(([id]) => !lastFeatured.has(id)),
      ...candidates.filter(([id]) => lastFeatured.has(id)).sort((a, b) => lastFeatured.get(a[0])!.localeCompare(lastFeatured.get(b[0])!)),
    ];
    try {
      // The first of the next few who has a photo (her screen is much better with one), else the first found.
      // Women known mainly for crimes are skipped and don't count as tries.
      let page: WikiPage | null = null;
      let tries = 0;
      for (const [id, title] of order.slice(0, MAX_LOOKUPS)) {
        if (tries === PHOTO_TRIES) break;
        const found = await wikiPage(id, title);
        if (found && (await knownForCrimes(env, found))) continue;
        tries++;
        page ??= found;
        if (found?.photo) {
          page = found;
          break;
        }
      }
      if (!page) continue;
      const woman = await complete(env, page);
      await env.DB.batch([
        env.DB.prepare(
          `INSERT OR IGNORE INTO her_name_featured
             (day, woman_id, category, name, description, summary, photo_url, photo_credit, photo_page, wiki_url, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(
          day,
          woman.id,
          category,
          woman.name,
          woman.description,
          woman.summary,
          woman.photo,
          woman.credit,
          woman.photoPage,
          woman.url,
          Date.now(),
        ),
        // A day already played (one from before the Woman of the day): count who named her, from their saved rounds.
        env.DB.prepare(
          `INSERT INTO daily_counts (game, day, slot, score, n)
           SELECT 'her-name', ?1, ?2, 1, n FROM (
             SELECT COUNT(DISTINCT p.user_id) AS n
             FROM daily_plays p JOIN games g ON g.id = p.game_id, json_each(g.settings, '$.rounds') r, json_each(r.value, '$.named') w
             WHERE p.game = 'her-name' AND p.day = ?1 AND p.finished_at IS NOT NULL AND w.value = ?3
           ) WHERE n > 0
           ON CONFLICT (game, day, slot, score) DO NOTHING`,
        ).bind(day, NAMED_HER_SLOT, woman.id),
      ]);
      featured.delete(day);
      lastFeatured.set(woman.id, day);
      filled.add(day);
    } catch (err) {
      console.error("Woman of the day", day, category, err);
    }
  }

  // A saved summary that talks to itself ("Wait, I need to stick to the facts. Revised: …", from before replies were
  // checked), or Wikipedia's own opening because Claude couldn't be reached: write it again.
  const { results: saved } = await env.DB.prepare("SELECT day, woman_id, name, summary, wiki_url FROM her_name_featured WHERE day <= ?")
    .bind(through)
    .all<{ day: string; woman_id: number; name: string; summary: string; wiki_url: string }>();
  for (const row of saved.filter((r) => !filled.has(r.day) && (talksToItself(r.summary) || fromWikipedia(r.summary, r.name)))) {
    try {
      const title = decodeURIComponent(row.wiki_url.split("/wiki/")[1] ?? "").replace(/_/g, " ");
      const page = title ? await wikiPage(row.woman_id, title) : null;
      if (!page) continue;
      await env.DB.prepare("UPDATE her_name_featured SET summary = ? WHERE day = ?")
        .bind(await writeSummary(env, page), row.day)
        .run();
      featured.delete(row.day);
    } catch (err) {
      console.error("Woman of the day summary redo", row.day, err);
    }
  }
}

/** Which of a day's categories to feature a woman from: the one with the most women not featured yet, the first if tied. */
export function categoryToFeature(categories: string[], featured: { has(id: number): boolean }): string | undefined {
  const fresh = (c: string) => CANDIDATES[c].filter(([id]) => !featured.has(id)).length;
  return categories
    .filter((c) => CANDIDATES[c]?.length)
    .reduce<string | undefined>((a, b) => (a && fresh(a) >= fresh(b) ? a : b), undefined);
}

interface PageSummary {
  type?: string;
  title?: string;
  description?: string;
  extract?: string;
  originalimage?: { source: string; width: number };
  content_urls?: { desktop?: { page?: string } };
}

/** What her Wikipedia page gives (everything but the summary and the photo credit), or null if it has no usable one. */
interface WikiPage {
  id: number;
  /** Her English Wikipedia title, as it is after redirects. */
  title: string;
  name: string;
  description: string | null;
  extract: string;
  photo: { url: string; file: string } | null;
  url: string;
}

async function wikiPage(id: number, title: string): Promise<WikiPage | null> {
  const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, {
    headers: HEADERS,
  });
  if (!res.ok) return null;
  const page = (await res.json()) as PageSummary;
  const extract = page.extract?.trim();
  if (page.type !== "standard" || !extract) return null;
  return {
    id,
    title: page.title ?? title,
    name: (page.title ?? title).replace(/\s*\(.*\)$/, ""),
    description: page.description ? page.description.charAt(0).toUpperCase() + page.description.slice(1) : null,
    extract,
    photo: commonsPhoto(page.originalimage),
    url: page.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
  };
}

/** Everything her screen shows: her page plus Claude's summary and the photo's credit. */
async function complete(env: Env, page: WikiPage): Promise<FeaturedWoman> {
  const { photo } = page;
  const [summary, credit] = await Promise.all([writeSummary(env, page), photo ? photoCredit(photo.file) : null]);
  return {
    id: page.id,
    name: page.name,
    description: page.description,
    summary,
    photo: photo?.url ?? null,
    credit,
    photoPage: photo ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(photo.file.replace(/ /g, "_"))}` : null,
    url: page.url,
  };
}

/**
 * Her page's photo, if it's on Wikimedia Commons (free to reuse: an English Wikipedia one may be a copyrighted image
 * used under fair use), at 500 pixels wide or its own size if smaller.
 */
export function commonsPhoto(image: PageSummary["originalimage"]): { url: string; file: string } | null {
  // The original file ("upload.wikimedia.org/wikipedia/commons/a/a8/Name.jpg"), or since late 2026 often a
  // thumbnail: "thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Name.jpg/1280px-Name.jpg".
  const m = image?.source.match(
    /^https:\/\/(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?([0-9a-f])\/([0-9a-f]{2})\/([^/?#]+)/,
  );
  if (!image || !m) return null;
  const [, a, ab, file] = m;
  // Thumbnails of SVGs and the like come out as PNGs; only resize the usual photo files. Browsers can't show a TIFF
  // (an old painting's scan, say), so it's always a JPEG thumbnail.
  const thumb = `https://upload.wikimedia.org/wikipedia/commons/thumb/${a}/${ab}/${file}`;
  const url = /\.tiff?$/i.test(file)
    ? `${thumb}/${Math.min(500, image.width)}px-${file}.jpg`
    : image.width > 500 && /\.(jpe?g|png|webp)$/i.test(file)
      ? `${thumb}/500px-${file}`
      : `https://upload.wikimedia.org/wikipedia/commons/${a}/${ab}/${file}`;
  return { url, file: decodeURIComponent(file) };
}

/** "Henri Manuel, Public domain", from the photo's page on Commons, or null if it can't be read. */
async function photoCredit(file: string): Promise<string | null> {
  try {
    const params = new URLSearchParams({
      action: "query",
      titles: `File:${file}`,
      prop: "imageinfo",
      iiprop: "extmetadata",
      iiextmetadatafilter: "Artist|LicenseShortName",
      format: "json",
      formatversion: "2",
    });
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: HEADERS });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: { pages?: { imageinfo?: { extmetadata?: Record<string, { value?: string }> }[] }[] };
    };
    const meta = data.query?.pages?.[0]?.imageinfo?.[0]?.extmetadata ?? {};
    // Saved as Commons has it (tidied when shown, by tidyCredit), so a better tidy-up later fixes every day's.
    const artist = plainText(meta.Artist?.value ?? "").slice(0, 200);
    const license = plainText(meta.LicenseShortName?.value ?? "");
    return [artist, license].filter(Boolean).join(", ") || null;
  } catch {
    return null;
  }
}

/** The start of a Commons license name ("CC BY-SA 4.0", "Public domain"), to tell it from the artist in a saved credit. */
const LICENSE = /^(CC0|CC|Public domain|PD|GFDL|Attribution|No restrictions|Copyrighted free use|FAL|OGL)\b/i;

/**
 * A saved photo credit ("artist, license", as Commons gives them) made short and readable: "Gage Skidmore from
 * Peoria, AZ, United States of America, CC BY-SA 2.0" → "Gage Skidmore, CC BY-SA 2.0". Saying it twice changes nothing.
 */
export function tidyCredit(credit: string): string {
  const cut = credit.lastIndexOf(", ");
  const last = cut < 0 ? credit : credit.slice(cut + 2);
  const [artist, license] = LICENSE.test(last) ? [cut < 0 ? "" : credit.slice(0, cut), last] : [credit, ""];
  return [shortArtist(artist), license].filter(Boolean).join(", ");
}

/**
 * The photographer's name, short: just the name, without the file it was cropped from ("Steffi_Graf.jpg : Mark
 * Henckel"), labels ("Immediate source:", "By"), where it was posted ("at English Wikipedia", "from Tokyo, Japan"), wiki
 * prefixes ("User:", "en:"), or anything after a comma or in brackets. A bare web address becomes its site.
 */
export function shortArtist(artist: string): string {
  let name = artist
    .replace(/^.*\.(jpe?g|png|tiff?|webp)\s*:\s*/i, "")
    .replace(/^(immediate source|source|author|photo(graph)?)\s*:\s*|^(photo(graph)? )?by\s+/i, "")
    .trim();
  const url = name.match(/^https?:\/\/(?:www\.)?([^/\s]+)\S*$/);
  if (url) return url[1];
  name = name
    .replace(/\s*[(;,].*$/, "")
    .replace(/\s+at [\w-]+ Wikipedia\b.*$/i, "")
    .replace(/\s+from \p{Lu}.*$/u, "")
    .replace(/\b(User|[a-z]{2,3}):(?=\S)/g, "")
    .replace(/^(.+?) \1$/, "$1")
    .replace(/[.\s]+$/, "")
    .trim();
  return name.length <= 40 ? name : `${name.slice(0, 40).replace(/\s+\S*$/, "")}…`;
}

/** Text without its HTML tags and entities, on one line. */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&[a-z]+;/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function firstSentence(text: string): string {
  return text.match(/^.+?[.!?](?=\s+[A-Z]|$)/s)?.[0] ?? text;
}

/** The first sentences of `text`, as many as fit in `maxWords` (always at least one): the fallback summary. */
export function openingSentences(text: string, maxWords = 45): string {
  const words = (t: string) => t.split(/\s+/).length;
  let out = firstSentence(text);
  for (let rest = text.slice(out.length).trim(); rest;) {
    const next = firstSentence(rest);
    if (words(out) + words(next) > maxWords) break;
    out += ` ${next}`;
    rest = rest.slice(next.length).trim();
  }
  return out;
}

/**
 * Whether a saved summary is Wikipedia's opening (the fallback) rather than Claude's note: Wikipedia starts with her
 * name ("Kim Ji-won is a South Korean actress."), and Claude is told never to use it.
 */
export function fromWikipedia(summary: string, name: string): boolean {
  const first = summary.split(/\s+/)[0].replace(/[^\p{L}'-]/gu, "");
  return name.split(/\s+/).some((word) => word.length > 2 && word === first);
}

/**
 * Her summary: one or two sentences by Claude from her article's introduction (or, if that can't be had, the page
 * summary's opening paragraph), asked twice at most; if neither reply passes goodSummary, Wikipedia's opening sentences
 * (written again the next night: see fromWikipedia).
 */
async function writeSummary(env: Env, page: Pick<WikiPage, "title" | "name" | "extract">): Promise<string> {
  const source = (await introText(page.title)) ?? page.extract;
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await summarize(env, page.name, source);
    if (text == null) break; // Claude can't be reached: no point asking again.
    if (goodSummary(text)) return text;
    console.error("Woman of the day summary rejected", page.name, text);
  }
  return openingSentences(page.extract);
}

/** Her article's whole introduction as plain text (more to go on than the page summary's first paragraph), or null. */
async function introText(title: string): Promise<string | null> {
  try {
    const params = new URLSearchParams({
      action: "query",
      prop: "extracts",
      exintro: "1",
      explaintext: "1",
      redirects: "1",
      titles: title,
      format: "json",
      formatversion: "2",
    });
    const url = `https://en.wikipedia.org/w/api.php?${params}`;
    let res = await fetch(url, { headers: HEADERS });
    // Wikipedia can turn away a burst of requests (a night with many days to fill): wait a moment and ask once more.
    if (!res.ok) {
      await new Promise((r) => setTimeout(r, 1000));
      res = await fetch(url, { headers: HEADERS });
    }
    if (!res.ok) {
      console.error("Woman of the day intro", title, res.status);
      return null;
    }
    const data = (await res.json()) as { query?: { pages?: { extract?: string }[] } };
    const text = data.query?.pages?.[0]?.extract?.trim();
    if (!text) return null;
    // Enough for two sentences; a long introduction is cut at a sentence.
    return text.length <= INTRO_CHARS ? text : text.slice(0, INTRO_CHARS).replace(/[^.!?]*$/, "") || text.slice(0, INTRO_CHARS);
  } catch {
    return null;
  }
}

/**
 * Whether Claude's reply can go on screen as it is: one to three sentences of plain prose, not too long, and no talk
 * about itself or the task ("Wait, I need to stick to the facts. Revised: …"), which it can slip into when the text
 * has little to say.
 */
export function goodSummary(text: string): boolean {
  const words = text.split(/\s+/).length;
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z"“])/).length;
  return text.length >= 20 && words <= 60 && sentences <= 3 && !talksToItself(text);
}

/** Whether a reply talks about itself or the task, or comes in several parts (drafts, notes): never shown as it is. */
export function talksToItself(text: string): boolean {
  return (
    /\n/.test(text) ||
    /\b(wait|revised|revision|rewrite|rewritten|actually,|let me|I need|I'll|I will|I should|I can|I've|here is|here's|the text|the provided|provided text|the facts|stick to|note:|summary:|sentence)\b/i.test(
      text,
    )
  );
}

/** One or two short sentences about her, written by Claude from `source`, or null if Claude can't be reached. */
async function summarize(env: Env, name: string, source: string): Promise<string | null> {
  if (!env.ANTHROPIC_API_KEY) return null;
  try {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1 });
    const response = await client.messages.create({
      model: SUMMARY_MODEL,
      max_tokens: 4000,
      output_config: { effort: "medium" },
      messages: [{ role: "user", content: summaryPrompt(name, source) }],
    });
    if (response.stop_reason !== "end_turn") return null;
    return (
      response.content
        .flatMap((b) => (b.type === "text" ? [b.text] : []))
        .join("")
        .trim()
        .replace(/^"|"$/g, "")
        // Markdown emphasis ("*Frankenstein*"): the screen shows plain text.
        .replace(/\*+/g, "")
    );
  } catch (err) {
    console.error("Woman of the day summary", name, err);
    return null;
  }
}

/**
 * Whether she's known mainly for crimes (a murderer, a fraudster, a war criminal), from Claude, so she isn't featured.
 * If Claude can't be reached, she isn't left out.
 */
async function knownForCrimes(env: Env, page: Pick<WikiPage, "name" | "description" | "extract">): Promise<boolean> {
  if (!env.ANTHROPIC_API_KEY) return false;
  try {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1 });
    const response = await client.messages.create({
      model: SUMMARY_MODEL,
      max_tokens: 2000,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: crimesPrompt(page) }],
    });
    const reply = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const left = saysYes(reply);
    if (left) console.log("Woman of the day: left out for crimes", page.name);
    return left;
  } catch (err) {
    console.error("Woman of the day crimes check", page.name, err);
    return false;
  }
}

/** Whether Claude's one-word reply is yes. */
export const saysYes = (reply: string): boolean => /^\W*yes\b/i.test(reply.trim());

export function crimesPrompt(page: Pick<WikiPage, "name" | "description" | "extract">): string {
  return `A word game about famous women ends each day by celebrating one woman, so players learn who she is. Should ${page.name} be left out because she is known mainly for crimes or wrongdoing?

${page.description ? `Wikipedia's description: ${page.description}\n\n` : ""}The start of her Wikipedia article:

<text>
${page.extract}
</text>

Answer yes if what she's famous for is a crime or wrongdoing: a murderer, an abuser or someone who helped one, a fraudster or con artist, a war criminal, a terrorist, a cult or crime leader. Answer no if she's famous mainly for something else, even if she was once convicted or caused a scandal (an actress jailed for taxes, a TV host jailed for lying to investigators), or if her "crime" is widely seen as brave or unjust to punish (a resistance hero, an activist, a whistleblower).

Reply with one word: yes or no.`;
}

export function summaryPrompt(name: string, source: string): string {
  return `A word game about famous women ends by showing players one woman they may only half know, with a short note so they learn who she is. Write that note for ${name}.

Here is the start of her Wikipedia article:

<text>
${source}
</text>

Write one or two short sentences, under 45 words in all: what she is best known for, then her biggest achievement or one striking fact. Use only facts stated in the text; if it says little, write one plain sentence rather than adding anything. Plain, warm words for a general reader. Her name is shown in big letters just above, so don't use it: start with "She" (like "She ruled Russia for 34 years…"). Don't give her birth and death years.

Your reply goes on screen exactly as you write it, so reply with the note alone: no notes to me, no drafts or corrections.`;
}
