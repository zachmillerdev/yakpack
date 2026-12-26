// Reports the page's crashes to the Worker (POST /api/errors), which logs them (worker/errors.ts), so bugs players hit
// get found. Sent without cookies and with the ids in the address taken out, so a report isn't linked to anyone.

export interface ErrorReport {
  message: string;
  stack: string;
  /** The page, with ids left out: "/slice/results/:id". */
  path: string;
  /** The build that crashed (__BUILD_ID__). */
  build: string;
}

/** At most this many reports each time the page is opened. */
const MAX_REPORTS = 5;

/** The network dropping, a request cancelled as you leave, or a browser quirk: not bugs. */
const NOISE =
  /^(TypeError: )?(Failed to fetch$|Load failed|NetworkError when attempting|The network connection was lost)|^AbortError|^Script error|^ResizeObserver loop/;
const EXTENSION = /\b(chrome|moz|safari|safari-web)-extension:/;

/** What to send for something thrown at `url`, or null if it isn't worth a report. */
export function describeError(thrown: unknown, url: string, build: string): ErrorReport | null {
  const { origin, pathname } = new URL(url);
  const isError = thrown instanceof Error;
  // No address keeps its ?search: a room's code or a sign-in's can be in there.
  const clean = (text: string) => text.replaceAll(origin, "").replace(/\?[^\s:)"']*/g, "");
  const message = clean(isError ? `${thrown.name}: ${thrown.message}` : String(thrown)).slice(0, 300);
  const stack = clean(isError ? (thrown.stack ?? "") : "").slice(0, 2000);
  if (NOISE.test(message) || EXTENSION.test(stack)) return null;
  return { message, stack, path: pathname.replace(/\/results\/[^/]+/, "/results/:id"), build };
}

/** Report every uncaught error from now on. */
export function reportErrors(): void {
  const sent = new Set<string>();
  const report = (thrown: unknown) => {
    const body = describeError(thrown, location.href, __BUILD_ID__);
    if (!body || sent.has(body.message) || sent.size >= MAX_REPORTS) return;
    sent.add(body.message);
    // keepalive: it still goes if the page is closing. If it can't, there's nobody to tell.
    fetch("/api/errors", { method: "POST", body: JSON.stringify(body), credentials: "omit", keepalive: true }).catch(() => {});
  };
  // React hands its own uncaught errors to the first of these.
  addEventListener("error", (e) => report(e.error ?? e.message));
  addEventListener("unhandledrejection", (e) => report(e.reason));
}
