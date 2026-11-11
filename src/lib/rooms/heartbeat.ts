// Shared by the browser and the room servers: keep it free of browser- and Worker-only code.

/** The browser sends PING now and then; the server answers PONG (Cloudflare does it without waking the room). */
export const PING = "ping";
export const PONG = "pong";
