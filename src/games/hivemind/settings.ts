// Hivemind's settings, shared by the browser and the room server.

/** Its address (/hivemind) and its name for rooms. */
export const GAME = "hivemind";
/** With 2, a round scores for both or for neither: nobody can be the odd one out. */
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
/** Match: score by saying what someone else says. Unique: by saying what nobody else does. */
export const MODES = ["match", "unique"] as const;
export type Mode = (typeof MODES)[number];
export const MODE_NAMES: Record<Mode, string> = { match: "Matching", unique: "Unique" };
export const MODE_GOALS: Record<Mode, string> = {
  match: "Say what someone else will say.",
  unique: "Say what nobody else will say.",
};
export const ROUND_COUNTS = [5, 10, 15] as const;
export const ANSWER_SECONDS = [30, 45, 60] as const;
/** The longest answer that's kept. */
export const ANSWER_MAX_CHARS = 40;
