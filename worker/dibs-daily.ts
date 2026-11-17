// Dibs' Daily, described for the shared daily code (daily.ts): one 5×5 grid a day, picked from the pre-made ones.
// No room: the browser plays it and the server checks the words when it's saved (dibs.ts).
import { DAILY_SIZE, GAME } from "../src/games/dibs/settings";
import { getTheme } from "../src/games/dibs/themes";
import type { DailyGame } from "../src/lib/daily/daily";
import { gridById, randomGrid } from "./dibs-data";
import GRIDS from "../src/games/dibs/data/grids.json";

const THEME_IDS = Object.keys((GRIDS as Record<string, Record<string, string[]>>)[String(DAILY_SIZE)]);

export const DIBS_DAILY: DailyGame = {
  game: GAME,
  perDay: 1,
  // A theme is picked first (so one doesn't come back within 10 days), then one of its grids.
  itemIds: () => THEME_IDS,
  concrete: (theme) =>
    randomGrid(
      DAILY_SIZE,
      THEME_IDS.filter((t) => t !== theme),
    ).id,
  poolId: (id) => gridById(id)?.theme ?? id,
  repeatWindow: 10,
  title: (id) => getTheme(gridById(id)?.theme ?? id)?.title ?? "A retired grid",
};
