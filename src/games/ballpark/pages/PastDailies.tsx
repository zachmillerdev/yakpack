import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { PastDailies as PastDailiesList } from "../../../lib/daily/DailyPage";
import { BALLPARK_DAILY_INFO } from "../lib/dailyApi";
import { BallparkShell } from "../Ballpark";

/**
 * /ballpark/past-lineups: every Daily lineup so far, today's included, newest first. Play the ones you missed (they count
 * toward that day's results, but not your streak), or look back at your results. Shared with Slice (DailyPage.tsx).
 */
export default function PastDailies() {
  useDocumentTitle("Past lineups · Ballpark", "/icons/ballpark.svg");
  return <PastDailiesList info={BALLPARK_DAILY_INFO} Shell={BallparkShell} />;
}
