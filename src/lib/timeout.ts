// Giving up on a request that never answers (a connection dropped during a deploy, say), so the page can try again
// or say so, instead of waiting forever.

/** How long to wait for an answer. */
export const REQUEST_TIMEOUT_MS = 10_000;

/** Run a request, giving up (and cancelling it) if it hasn't finished within REQUEST_TIMEOUT_MS. */
export function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("Timed out"));
    }, REQUEST_TIMEOUT_MS);
  });
  return Promise.race([run(controller.signal), timeout]).finally(() => clearTimeout(timer));
}
