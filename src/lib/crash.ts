// What kind of crash a report is about, worked out the same way by the Worker when one comes in (worker/errors.ts) and
// by scripts/errors.mjs when it reads the logs.

/**
 * An error's message without what changes each time (numbers, long ids, and built files' names, which are new in each
 * deploy): the same for every error of its kind.
 */
export const errorKind = (message: string): string =>
  message.replace(/\/assets\/[\w.-]+/g, "/assets/#").replace(/[0-9a-f-]{16,}|\d+/gi, "#");

/** A crash's id: the same for every crash of its kind in one game (its slug, or undefined outside the games). A hash, so it gives away nothing of the message. */
export async function crashId(message: string, game: string | undefined): Promise<string> {
  const kind = new TextEncoder().encode(`${game ?? ""}:${errorKind(message)}`);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", kind));
  return Array.from(hash.slice(0, 6), (b) => b.toString(16).padStart(2, "0")).join("");
}
