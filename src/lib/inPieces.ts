/** Longest the page is held up at a time. A frame is 16 ms, and it has its own work to do in that. */
const PIECE_MS = 8;

/**
 * Runs long work a little at a time, so taps, scrolling and a room's messages aren't held up by it. The work is a
 * generator that yields wherever it could stop for a moment.
 */
export async function inPieces<T>(work: Generator<void, T>): Promise<T> {
  // Not setTimeout, which waits 4 ms or more each time (1 second in a tab that's out of sight), nor scheduler.yield,
  // which goes ahead of whatever else is waiting.
  const { port1, port2 } = new MessageChannel();
  const pause = () =>
    new Promise<void>((resolve) => {
      port1.onmessage = () => resolve();
      port2.postMessage(null);
    });
  try {
    for (;;) {
      const until = performance.now() + PIECE_MS;
      do {
        const step = work.next();
        if (step.done) return step.value;
      } while (performance.now() < until);
      await pause();
    }
  } finally {
    port1.close();
  }
}
