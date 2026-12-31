// Every game on the site, in Yak Pack's order: the one list the app, the Worker and the tests all work from. Plain data,
// with nothing loaded: each game's page is in index.ts. Adding a game: docs/adding-a-game.md.

export type GameMode = "daily" | "solo" | "friends";

interface GameInfo {
  /** The game's address, like "think-twice" for /think-twice. Also its name in the API, the database and its folder. */
  slug: string;
  name: string;
  /** One line, for its card on the home page. */
  tagline: string;
  /** How it can be played, shown as chips on the card. Solo only for games meant to be played alone. */
  modes: readonly GameMode[];
  /** It has a Daily (/api/<slug>/daily, /<slug>/daily/<day>). */
  daily: boolean;
  /** It has rooms with friends (/api/<slug>/rooms), so it's also on the TV page and in the lobby's list of games. */
  rooms: boolean;
}

export const GAME_LIST = [
  {
    slug: "slice",
    name: "Slice",
    tagline: "Grab the biggest slices of the pie.",
    modes: ["daily", "friends"],
    daily: true,
    rooms: true,
  },
  {
    slug: "ballpark",
    name: "Ballpark",
    tagline: "The closer you get, the more you score.",
    modes: ["daily", "friends"],
    daily: true,
    rooms: true,
  },
  {
    slug: "dibs",
    name: "Dibs",
    tagline: "Call dibs on words before your friends do.",
    modes: ["daily", "friends"],
    daily: true,
    rooms: true,
  },
  {
    slug: "betcha",
    name: "Betcha",
    tagline: "Bid on how many you can name. Then prove it.",
    modes: ["friends"],
    daily: false,
    rooms: true,
  },
  {
    slug: "hivemind",
    name: "Hivemind",
    tagline: "Think alike, or think alone.",
    modes: ["friends"],
    daily: false,
    rooms: true,
  },
  {
    slug: "wildcard",
    name: "Wildcard",
    tagline: "Name the rarest animal you can.",
    modes: ["daily", "friends"],
    daily: true,
    rooms: true,
  },
  {
    slug: "her-name",
    name: "Her name",
    tagline: "Name a woman. The less famous, the better.",
    modes: ["daily", "friends"],
    daily: true,
    rooms: true,
  },
  {
    slug: "offside",
    name: "Offside",
    tagline: "Pick the biggest numbers since 2012–13 without going offside.",
    modes: ["daily", "friends"],
    daily: true,
    rooms: true,
  },
  {
    slug: "think-twice",
    name: "Think Twice",
    tagline: "Brain teasers, graded.",
    modes: ["solo"],
    daily: false,
    rooms: false,
  },
] as const satisfies readonly GameInfo[];

type Listed = (typeof GAME_LIST)[number];
export type GameSlug = Listed["slug"];
/** A game with a Daily. */
export type DailyGameSlug = Extract<Listed, { daily: true }>["slug"];
/** A game with rooms. */
export type RoomGameSlug = Extract<Listed, { rooms: true }>["slug"];

export const DAILY_GAMES = GAME_LIST.filter((g): g is Extract<Listed, { daily: true }> => g.daily);
export const ROOM_GAMES = GAME_LIST.filter((g): g is Extract<Listed, { rooms: true }> => g.rooms);

/** The game whose page this address is, or undefined for the rest of the site. */
export const gameAt = (path: string): Listed | undefined => GAME_LIST.find((g) => path === `/${g.slug}` || path.startsWith(`/${g.slug}/`));

/** The slugs as part of a regular expression: "(slice|ballpark|…)". */
export const slugPattern = (games: readonly { slug: string }[]): string => `(${games.map((g) => g.slug).join("|")})`;
