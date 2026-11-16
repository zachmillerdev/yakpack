// The two sites one Worker serves: yakpack.fun, the games, and zachmiller.dev, the homepage, where the games used to
// live. zachmiller.dev's old game addresses (/games/…) redirect to the same page on yakpack.fun. Shared by the browser
// and the Worker. Locally, zachmiller.localhost stands in for zachmiller.dev; anything else is the games site.

/** The games' own domain. */
export const GAMES_HOST = "yakpack.fun";
/** The homepage, where the games used to live. */
export const HOME_HOST = "zachmiller.dev";

const bare = (hostname: string) => hostname.toLowerCase().replace(/^www\./, "");

/** Whether a hostname is the personal site (zachmiller.dev, its www, or zachmiller.localhost). */
export function isHomeSite(hostname: string): boolean {
  const h = bare(hostname);
  return h === HOME_HOST || h === "zachmiller.localhost";
}

const local = (url: URL) => url.hostname.endsWith("localhost");
const port = (url: URL) => (url.port ? `:${url.port}` : "");

/** The games site's origin, for a page on either site: https://yakpack.fun, or http://yakpack.localhost:8787 locally. */
export function gamesOrigin(url: URL): string {
  return local(url) ? `${url.protocol}//yakpack.localhost${port(url)}` : `https://${GAMES_HOST}`;
}

/** An old game address, as the same page's address on yakpack.fun: "/games/ballpark/history" → "/ballpark/history", "/games" → "/". */
export function gamesPath(pathname: string): string {
  return pathname.replace(/^\/games(?=\/|$)/, "") || "/";
}

/** Whether a path is one of the games' pages (on zachmiller.dev, these redirect to yakpack.fun). */
export function isGamesPath(pathname: string): boolean {
  return /^\/(games|ballpark|slice|think-twice)(\/|$)/.test(pathname);
}
