// A page opened directly (a link, a reload) would otherwise load in rounds: the HTML, then the site's main code, which
// only once it runs asks for the page's own code (it loads when opened: lazyPage), which only once that runs asks the
// API for the page's data. The Worker knows the page from its address, so it lists both in the HTML, and the browser
// downloads them all at once, alongside the main code. The app's own requests then find them already on their way:
// browsers hand a preloaded file or response to the request for the same address.
//
// Each page's API addresses here must match what its code asks for first, letter for letter, or the browser downloads
// them twice (src/games/list.test.ts checks the code files; e2e/home.spec.ts, that nothing's asked for twice).
import { DAILY_GAMES, slugPattern, type DailyGameSlug } from "../src/games/list";

interface Page {
  /** The page's address. */
  path: RegExp;
  /** Its code (lazyPage in App.tsx or games/index.ts), as page-files.json names it, from the game in its address; none
   * for pages in the main code. */
  code?: (game: string) => string;
  /** What it asks the API for as it opens, from the address's parts ([whole, ...groups]). */
  api?: (parts: string[]) => string[];
}

/** The games with a Daily: each has a results page too. */
const DAILY = slugPattern(DAILY_GAMES);

/** Each game's page of past dailies: its address and its file. */
const PAST: Record<DailyGameSlug, [address: string, file: string]> = {
  slice: ["old-pies", "OldPies"],
  ballpark: ["past-lineups", "PastDailies"],
  dibs: ["past-dailies", "PastDailies"],
  offside: ["past-lineups", "PastLineups"],
  "her-name": ["past-roll-calls", "PastRollCalls"],
  wildcard: ["past-hands", "PastHands"],
};

export const PAGES: Page[] = [
  // (Today's dailies are in the home page itself: servePage's data.)
  { path: /^\/$/, api: () => ["/api/me"] },
  {
    path: /^\/slice$/,
    code: () => "src/games/slice/Slice.tsx",
    api: () => ["/api/slice/daily", "/api/me/games?type=slice"],
  },
  {
    path: /^\/ballpark$/,
    code: () => "src/games/ballpark/Ballpark.tsx",
    api: () => ["/api/ballpark/daily", "/api/me/games?type=ballpark"],
  },
  { path: /^\/dibs$/, code: () => "src/games/dibs/Dibs.tsx", api: () => ["/api/dibs/daily", "/api/dibs/stats"] },
  {
    path: /^\/offside$/,
    code: () => "src/games/offside/Offside.tsx",
    api: () => ["/api/offside/daily", "/api/me/games?type=offside"],
  },
  {
    path: /^\/her-name$/,
    code: () => "src/games/her-name/HerName.tsx",
    api: () => ["/api/her-name/daily", "/api/her-name/list"],
  },
  {
    path: /^\/wildcard$/,
    code: () => "src/games/wildcard/Wildcard.tsx",
    api: () => ["/api/wildcard/daily", "/api/me/games?type=wildcard"],
  },
  { path: /^\/betcha$/, code: () => "src/games/betcha/Betcha.tsx" },
  { path: /^\/hivemind$/, code: () => "src/games/hivemind/Hivemind.tsx" },
  { path: /^\/think-twice$/, code: () => "src/games/think-twice/ThinkTwice.tsx" },
  { path: /^\/tv$/, code: () => "src/pages/Tv.tsx" },
  {
    path: new RegExp(`^/${DAILY}/daily/(\\d{4}-\\d{2}-\\d{2})$`),
    code: (game) => `src/games/${game}/pages/Daily.tsx`,
    api: ([, game, day]) => [`/api/${game}/daily/${day}/results`],
  },
  ...DAILY_GAMES.map(({ slug }): Page => {
    const [address, file] = PAST[slug];
    return {
      path: new RegExp(`^/${slug}/${address}$`),
      code: () => `src/games/${slug}/pages/${file}.tsx`,
      api: () => [`/api/${slug}/daily/leftovers`],
    };
  }),
  {
    path: /^\/(slice|ballpark|offside|wildcard)\/history$/,
    code: (game) => `src/games/${game}/pages/History.tsx`,
    api: ([, game]) => [`/api/me/games?type=${game}`],
  },
  {
    path: new RegExp(`^/${DAILY}/results/([^/]+)$`),
    code: (game) => `src/games/${game}/pages/Results.tsx`,
    api: ([, , id]) => [`/api/games/${id}`],
  },
  { path: /^\/her-name\/all$/, code: () => "src/games/her-name/pages/NameThemAll.tsx", api: () => ["/api/her-name/list"] },
];

/** The page's code file and API addresses, for a page's address (nothing for an address that isn't a page). */
export function preloadsFor(pathname: string): { code: string | null; api: string[] } {
  for (const page of PAGES) {
    const parts = pathname.match(page.path);
    if (!parts) continue;
    const game = parts.slice(1).find(Boolean) ?? "";
    const code = page.code?.(game) ?? null;
    return { code, api: page.api?.([...parts]) ?? [] };
  }
  return { code: null, api: [] };
}

/** page-files.json (vite.config.ts): every page's code files. Read once per Worker instance: it's this deploy's. */
let pageFiles: Promise<Record<string, string[]>> | null = null;

function filesOf(fetchFile: (url: URL) => Promise<Response>, request: Request): Promise<Record<string, string[]>> {
  pageFiles ??= fetchFile(new URL("/page-files.json", request.url))
    .then((res) => (res.ok ? (res.json() as Promise<Record<string, string[]>>) : {}))
    .catch(() => ({}));
  return pageFiles;
}

/**
 * Whether this is Safari's engine: Safari itself, and every browser on an iPhone or iPad. It never hands a preloaded API
 * answer to the page's own request (seen in Safari 26 too), so preloading one only asks for it twice. Code and styles are fine.
 */
const isSafari = (request: Request) => /AppleWebKit\/(?!.*Chrom(e|ium)\/)/.test(request.headers.get("user-agent") ?? "");

/** The <link> tags for the page at this request's address: its code and styles, and the API answers it asks for. */
export async function preloadTags(request: Request, fetchFile: (url: URL) => Promise<Response>): Promise<string> {
  const { code, api } = preloadsFor(new URL(request.url).pathname);
  const files = code ? ((await filesOf(fetchFile, request))[code] ?? []) : [];
  // `crossorigin` as the app's own requests have it (scripts are modules; fetch() sends cookies to its own site), or
  // the browser won't match them up.
  return [
    ...files.map((f) =>
      f.endsWith(".css")
        ? `<link rel="preload" as="style" href="${f}" crossorigin />`
        : `<link rel="modulepreload" href="${f}" crossorigin />`,
    ),
    ...(isSafari(request) ? [] : api).map((a) => `<link rel="preload" as="fetch" href="${a.replace(/&/g, "&amp;")}" crossorigin />`),
  ].join("\n    ");
}
