import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { PastDailies } from "../../../lib/daily/DailyPage";
import { SLICE_DAILY_INFO } from "../lib/dailyApi";
import { SliceShell } from "../Slice";

/**
 * /games/slice/old-pies: every pie so far, today's included, newest first. Play the ones you missed (they count toward
 * that day's results, but not your streak), or look back at your results. Shared with Ballpark (DailyPage.tsx).
 */
export default function OldPies() {
  useDocumentTitle("Old pies · Slice", "/icons/slice.svg");
  return <PastDailies info={SLICE_DAILY_INFO} Shell={SliceShell} />;
}
