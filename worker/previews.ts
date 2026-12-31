// Link previews: the card iMessage, WhatsApp, Slack, Discord and the like show for a link to the site. They read it
// from tags in the page's HTML and don't run the site's JavaScript, so every page would otherwise get the same
// preview. For pages (not /api or files), the Worker takes the app's index.html and puts in that page's title,
// description and image: a room invite says which game to join, a game's results say who won.
//
// The images are in public/og/, 1200×630 (the size every app crops to).
import type { Env } from "./env";
import { PAGE_SECURITY_HEADERS } from "./http";
import { PAGE_DATA_ID } from "../src/lib/pageDataId";
import { DAILY_GAMES, ROOM_GAMES, slugPattern, type GameSlug } from "../src/games/list";
import { preloadTags } from "./page-preloads";
import { DAILY_ROUNDS, ROUND_SECONDS } from "../src/games/her-name/settings";
import { DAILY_ROUNDS as WILDCARD_ROUNDS, ROUND_SECONDS as WILDCARD_SECONDS } from "../src/games/wildcard/settings";
import { dailyQuestions } from "../src/games/ballpark/dailySettings";
import { loadGame } from "./history";

interface Preview {
  title: string;
  description: string;
  /** Path of the image, under public/. */
  image: string;
}

/** The games, as their links are previewed. */
const GAMES: Record<GameSlug, Preview & { name: string }> = {
  ballpark: {
    name: "Ballpark",
    title: "Ballpark",
    description: "The closer you get, the more you score. A guessing game for up to 8 players.",
    image: "/og/ballpark.jpg?v=2",
  },
  slice: {
    name: "Slice",
    title: "Slice",
    description: "Grab the biggest slices of the pie. A party game for up to 8 players.",
    image: "/og/slice.png?v=2",
  },
  "her-name": {
    name: "Her name",
    title: "Her name",
    description: "Name a woman. The less famous, the better. A new roll call every day, and a list that keeps growing.",
    image: "/og/her-name.png?v=3",
  },
  dibs: {
    name: "Dibs",
    title: "Dibs",
    description: "How many words can you find? A new grid every day, or call dibs on words before your friends do.",
    image: "/og/dibs.png",
  },
  offside: {
    name: "Offside",
    title: "Offside",
    description: "Rack up the biggest number without going offside. A football game from Europe's top leagues, daily or with friends.",
    image: "/og/offside.png",
  },
  wildcard: {
    name: "Wildcard",
    title: "Wildcard",
    description: "Name the rarest animal you can. A new hand of 5 categories every day.",
    image: "/og/games.png?v=2",
  },
  betcha: {
    name: "Betcha",
    title: "Betcha",
    description: "Betcha can't name that many. A face-off game for 2 to 8 players: bid, then prove it.",
    image: "/og/games.png?v=2",
  },
  hivemind: {
    name: "Hivemind",
    title: "Hivemind",
    description: "Say what your friends will say, or what nobody will, and bet on it. For 2 to 8 players.",
    image: "/og/games.png?v=2",
  },
  "think-twice": {
    name: "Think Twice",
    title: "Think Twice",
    description: "Classic brain teasers. Explain your reasoning and get it graded.",
    image: "/og/think-twice.png",
  },
};

const ROOM_CODE = /^[A-Z]{4}$/;
const DAILY_PAGE = new RegExp(`^/${slugPattern(DAILY_GAMES)}/daily/(\\d{4}-\\d{2}-\\d{2})$`);

/** The preview for a page, or null to keep the default (the whole site's, in index.html). */
export async function previewFor(url: URL, env: Env): Promise<Preview | null> {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (path === "/") {
    return {
      title: "Yak Pack",
      description: "A herd of games for curious minds: Slice, Ballpark, Dibs, Wildcard, Her name and more.",
      image: "/og/games.png?v=2",
    };
  }

  // The daily pages: /slice/daily/2026-11-15, /slice/old-pies, and Ballpark's /ballpark/daily/… and
  // /ballpark/past-lineups.
  const daily = path.match(DAILY_PAGE);
  if (daily) {
    const date = new Date(`${daily[2]}T12:00:00Z`);
    const day = Number.isNaN(date.getTime())
      ? ""
      : ` for ${date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })}`;
    if (daily[1] === "her-name")
      return {
        ...GAMES["her-name"],
        title: "Her name daily roll call",
        description: `The roll call${day}: ${DAILY_ROUNDS} rounds, ${ROUND_SECONDS} seconds each, the same for everyone.`,
      };
    if (daily[1] === "offside")
      return {
        ...GAMES.offside,
        title: "Offside daily lineup",
        description: `The daily lineup${day}: pick 5 players, the same for everyone.`,
      };
    if (daily[1] === "wildcard")
      return {
        ...GAMES.wildcard,
        title: "Wildcard daily hand",
        description: `The daily hand${day}: ${WILDCARD_ROUNDS} categories, ${WILDCARD_SECONDS} seconds each, the same for everyone.`,
      };
    if (daily[1] === "dibs")
      return { ...GAMES.dibs, title: "Dibs daily", description: `The daily grid${day}: 2 minutes, the same for everyone.` };
    return daily[1] === "slice"
      ? { ...GAMES.slice, title: "Slice daily pie", description: `The daily pie${day}: 5 categories, the same for everyone.` }
      : {
          ...GAMES.ballpark,
          title: "Ballpark daily lineup",
          description: `The daily lineup${day}: ${dailyQuestions(daily[2])} questions, the same for everyone.`,
        };
  }
  if (path === "/slice/old-pies") {
    return { ...GAMES.slice, title: "Slice old pies", description: "Every daily pie so far. Play any you missed." };
  }
  if (path === "/her-name/past-roll-calls") {
    return { ...GAMES["her-name"], title: "Her name past roll calls", description: "Every roll call so far. Play any you missed." };
  }
  if (path === "/her-name/all") {
    return { ...GAMES["her-name"], title: "Name them all · Her name", description: "List every famous woman you can think of. No timer." };
  }
  if (path === "/offside/past-lineups" || path === "/offside/past-dailies") {
    return { ...GAMES.offside, title: "Offside past lineups", description: "Every daily lineup so far. Play any you missed." };
  }
  if (path === "/wildcard/past-hands") {
    return { ...GAMES.wildcard, title: "Wildcard past hands", description: "Every daily hand so far. Play any you missed." };
  }
  if (path === "/dibs/past-dailies") {
    return { ...GAMES.dibs, title: "Dibs past dailies", description: "Every daily grid so far. Play any you missed." };
  }
  if (path === "/ballpark/past-lineups") {
    return { ...GAMES.ballpark, title: "Ballpark past lineups", description: "Every daily lineup so far. Play any you missed." };
  }

  const match = path.match(/^\/([a-z-]+)(?:\/(history|results)(?:\/([A-Za-z0-9_-]+))?)?$/);
  // (hasOwn: "/constructor" isn't a game, but every object has one.)
  if (!match || !Object.hasOwn(GAMES, match[1])) return null;
  const game = GAMES[match[1] as GameSlug];
  const [, , section, id] = match;

  // A room invite: /slice?room=KQTR.
  const room = url.searchParams.get("room")?.toUpperCase();
  if (!section && room && ROOM_CODE.test(room) && ROOM_GAMES.some((g) => g.slug === match[1])) {
    return { ...game, title: `Join my ${game.name} game`, description: `Room ${room}. Tap to join: just pick a name, no sign-up.` };
  }
  if (section === "history") return { ...game, title: `My ${game.name} games` };
  if (section === "results" && id) return (await resultsPreview(env, game, id)) ?? game;
  return game;
}

/** "Zach won Slice with 512 points", from the saved game. Null if it can't be found. */
async function resultsPreview(env: Env, game: Preview & { name: string }, id: string): Promise<Preview | null> {
  try {
    const loaded = await loadGame(env, id);
    const players = (loaded?.players ?? []).map((p) => ({
      settings: loaded!.game.settings,
      name: p.display_name,
      score: p.score,
      place: p.place,
    }));
    if (!players.length) return null;
    const { mode, number = null } = JSON.parse(players[0].settings || "{}") as { mode?: string; number?: number };
    if (game.name === "Her name" && mode !== "friends") {
      return {
        ...game,
        title: `${players[0].score} points in Her name${number ? ` roll call #${number}` : ""}`,
        description: "One woman a round. Can you beat it?",
      };
    }
    const winners = players.filter((p) => p.place === players[0].place);
    const names = winners.map((p) => p.name);
    const together = names.length > 1 ? `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}` : names[0];
    const title =
      players.length === 1
        ? `${names[0]} scored ${players[0].score} points in ${game.name}`
        : winners.length > 1
          ? `${together} tied in ${game.name}, with ${players[0].score} points`
          : `${names[0]} won ${game.name} with ${players[0].score} points`;
    const rounds = Number((JSON.parse(players[0].settings || "{}") as { rounds?: number }).rounds) || null;
    const roundsText = rounds ? ` · ${rounds} ${game.name === "Slice" ? "categories" : "questions"}` : "";
    const playersText = `${players.length} ${players.length === 1 ? "player" : "players"}`;
    return { ...game, title, description: `${playersText}${roundsText}. See every answer and how everyone scored.` };
  } catch (err) {
    console.error("Couldn't read a game for its link preview", err);
    return null;
  }
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The app's index.html for this page, with its preview put in. Anything that isn't the app's HTML passes through.
 *
 * Also every address that isn't a file (wrangler.toml: not_found_handling). A built file that isn't there (an old page
 * asking after a deploy, or a new one asking a server still on the old one for a moment) gets a 404 that isn't kept: if
 * it got the page, browsers would keep that as the file for a year (public/_headers) and the site would stay broken.
 */
export async function servePage(request: Request, env: Env, data?: Promise<unknown>): Promise<Response> {
  if (new URL(request.url).pathname.startsWith("/assets/")) {
    return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  }
  // Each page's HTML is put together here (its preloads change with each deploy and day, its data each time), so it's
  // never answered with "not modified" from index.html's own ETag.
  if (request.method === "GET") request = new Request(request, { headers: withoutConditionals(request.headers) });
  let page = await env.ASSETS.fetch(request);
  // (Without the request's body, which the first fetch used up: a bot's POST would crash.)
  if (page.status === 404) {
    page = await env.ASSETS.fetch(new Request(new URL("/", request.url), { method: request.method, headers: request.headers }));
  }
  if (request.method !== "GET" || !page.headers.get("content-type")?.includes("text/html")) return page;

  const url = new URL(request.url);
  const [preview, pageData, preloads] = await Promise.all([
    previewFor(url, env),
    data?.catch((err) => console.error("Page data", err)),
    preloadTags(request, (url) => env.ASSETS.fetch(url)).catch((err) => {
      console.error("Page preloads", err);
      return "";
    }),
  ]);
  page = withExtras(page, preloads, pageData);
  if (!preview) return page;

  // Always https: some apps won't show an image from a plain http address.
  url.protocol = "https:";
  const image = new URL(preview.image, url.origin).toString();
  const tags = [
    ["property", "og:type", "website"],
    ["property", "og:site_name", "Yak Pack"],
    ["property", "og:title", preview.title],
    ["property", "og:description", preview.description],
    ["property", "og:url", url.toString()],
    ["property", "og:image", image],
    ["property", "og:image:width", "1200"],
    ["property", "og:image:height", "630"],
    ["name", "twitter:card", "summary_large_image"],
    ["name", "twitter:title", preview.title],
    ["name", "twitter:description", preview.description],
    ["name", "twitter:image", image],
  ]
    .map(([attr, key, value]) => `<meta ${attr}="${key}" content="${escape(value)}" />`)
    .join("\n    ");

  return (
    new HTMLRewriter()
      // The defaults in index.html (the whole site's preview) make way for this page's.
      .on('meta[property^="og:"], meta[name^="twitter:"]', {
        element(el) {
          el.remove();
        },
      })
      .on('meta[name="description"]', {
        element(el) {
          el.setAttribute("content", preview.description);
        },
      })
      .on("title", {
        element(el) {
          el.setInnerContent(preview.title);
        },
      })
      .on("head", {
        element(el) {
          el.append(tags, { html: true });
        },
      })
      .transform(page)
  );
}

function withoutConditionals(headers: Headers): Headers {
  const copy = new Headers(headers);
  copy.delete("if-none-match");
  copy.delete("if-modified-since");
  return copy;
}

/**
 * The page with its preloads (page-preloads.ts) and `data` (src/lib/pageData.ts) in it. Browsers check for a new copy
 * each time (there's no ETag to answer "not modified" to), and never keep one with data: that's this browser's, as of now.
 */
function withExtras(page: Response, preloads: string, data: unknown): Response {
  let head = preloads;
  if (data !== undefined) {
    // In a <script>, "</script>" would end it early: \u003c reads as "<" in JSON all the same.
    const json = JSON.stringify(data).replace(/</g, "\\u003c");
    head += `<script id="${PAGE_DATA_ID}" type="application/json">${json}</script>`;
  }
  const response = new HTMLRewriter()
    .on("head", {
      element(el) {
        el.append(head, { html: true });
      },
    })
    .transform(page);
  const headers = new Headers(response.headers);
  headers.set("cache-control", data === undefined ? "no-cache" : "private, no-store");
  headers.delete("etag");
  headers.delete("last-modified");
  for (const [name, value] of Object.entries(PAGE_SECURITY_HEADERS)) headers.set(name, value);
  return new Response(response.body, { status: response.status, headers });
}
