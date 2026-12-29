// A TV's connection to a room (see /tv). A TV that's switched off doesn't close its connection, so the room can't count
// on hearing it go: it also watches the TV's pings (useRoomSocket sends one every few seconds) and lets it go once
// they stop.

/** The tag on a TV's connection, where a player's connection has their id. */
export const SCREEN = "screen";
/** How often a room with a TV checks the TV is still there. */
export const SCREEN_CHECK_MS = 30_000;
/** A TV that hasn't pinged for this long is gone (switched off, or off the network). */
export const SCREEN_SILENT_MS = 60_000;

/** Take on a TV's connection. */
export function acceptScreen(ctx: DurableObjectState, server: WebSocket): void {
  ctx.acceptWebSocket(server, [SCREEN]);
  server.serializeAttachment({ since: Date.now() });
}

/**
 * When the room next checks its TVs: on the next whole SCREEN_CHECK_MS, so saving the room again and again (as it
 * does during a game) doesn't keep putting the check off.
 */
export function nextScreenCheck(now = Date.now()): number {
  return (Math.floor(now / SCREEN_CHECK_MS) + 1) * SCREEN_CHECK_MS;
}

/** Close the TVs that have stopped pinging. True if there were any. */
export function dropSilentScreens(ctx: DurableObjectState, now = Date.now()): boolean {
  let dropped = false;
  for (const ws of ctx.getWebSockets(SCREEN)) {
    if (ws.readyState !== WebSocket.OPEN) continue;
    const since = (ws.deserializeAttachment() as { since?: number } | null)?.since ?? 0;
    const heard = Math.max(since, ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0);
    if (now - heard < SCREEN_SILENT_MS) continue;
    // (If it's only been slow, it connects again.)
    ws.close(4003, "silent");
    dropped = true;
  }
  return dropped;
}
