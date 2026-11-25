// The reveal on a TV, as a VAR check: each pick in turn, lowest points first, "Checking…" for a moment and then the
// call (onside or offside), then the best answer, then the scoreboard. Phones leave the reveal to the TV.
import type { Answer } from "../protocol";

/** How long each pick shows "Checking…", then how long its call stays up. */
export const CHECK_MS = 1000;
export const CALL_MS = 1400;
/** How long the best answer shows before the scoreboard. */
export const BEST_MS = 2200;

/** The picks in the order they're checked: lowest points first (no pick before any), so the best comes last. */
export const checkOrder = (answers: Answer[]) => answers.map((_, i) => answers[answers.length - 1 - i]);

/** How long the whole check takes, before the scoreboard. */
export const varMs = (picks: number) => picks * (CHECK_MS + CALL_MS) + BEST_MS;
