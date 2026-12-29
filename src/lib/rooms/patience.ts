// How long a room's connection is given before it counts as dead, and how soon to try again. A phone's connection often
// dies without saying so (a locked screen, Wi-Fi to cellular), and until that's noticed the game is frozen: so it's judged
// by how quick this connection has been, not by the slowest there could be.

/** With no answers yet to go by. */
const START_MS = 4_000;
/** The most any connection gets. */
const MOST_MS = 10_000;
/** The least: phones often go quiet for a second or so and carry on. */
const LEAST_MS = 2_000;
/** Answers this many times slower than usual are still only slow. */
const TIMES_SLOWER = 4;
/** How many answers to go by. */
const KEEP = 10;

/** How long the room's answers have been taking, and how long to wait for the next. */
export class Patience {
  private took: number[] = [];

  /** An answer came, after this long. */
  heard(ms: number): void {
    this.took = [...this.took, ms].slice(-KEEP);
  }

  /** None came in time. Wait twice as long for the next, or a connection that's only slow would be dropped again and again. */
  gaveUp(): void {
    this.heard((this.ms() * 2) / TIMES_SLOWER);
  }

  /** How long to wait for an answer before the connection counts as dead. */
  ms(): number {
    if (!this.took.length) return START_MS;
    return Math.min(MOST_MS, Math.max(LEAST_MS, Math.max(...this.took) * TIMES_SLOWER));
  }
}

/** How long to wait before connecting again, after `failed` tries in a row: at once the first time, then less and less often. */
export function retryDelay(failed: number): number {
  return failed === 0 ? 250 : Math.min(1000 * 2 ** (failed - 1), 10_000);
}
