// The room server's clock. Countdowns and deadlines are times on the server's clock, but a device's own clock can be
// seconds off (TVs especially), which would run its countdowns early or late. Each state message carries the server's
// time, so every device can tell how far off it is and count down with everyone else.

/** How many recent readings to keep (a clock can be corrected mid-game, so old ones are let go). */
const KEEP = 10;

let readings: number[] = [];
let offset = 0;

/** The time now on the room server's clock (ms since epoch), as near as this device can tell. */
export function serverNow(): number {
  return Date.now() + offset;
}

/**
 * Takes the server's time from a message that just arrived. The message took a moment to get here, so each reading
 * is a little short: the largest recent one is the closest.
 */
export function syncClock(serverTime: number, receivedAt: number = Date.now()): void {
  readings.push(serverTime - receivedAt);
  if (readings.length > KEEP) readings = readings.slice(-KEEP);
  offset = Math.max(...readings);
}

/** Forgets the readings (for tests). */
export function resetClock(): void {
  readings = [];
  offset = 0;
}
