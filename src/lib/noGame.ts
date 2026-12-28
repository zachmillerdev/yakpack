/** What a results page says when its game didn't come: no such game (a 404), or it couldn't be loaded just now. */
export function noGame(err: unknown, what = "game"): string {
  return err instanceof Error && err.message === "404"
    ? `Couldn't find that ${what}.`
    : `Couldn't load that ${what}. Try again in a moment.`;
}
