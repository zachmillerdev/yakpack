import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { PastDailies } from "../../../lib/daily/DailyPage";
import { WILDCARD_DAILY_INFO } from "../lib/dailyApi";
import { WildcardShell } from "../Wildcard";

/** /wildcard/past-hands: every Daily hand so far, newest first. Play the ones you missed (they don't count toward your streak). */
export default function PastHands() {
  useDocumentTitle("Past hands · Wildcard", "/icons/wildcard.svg");
  return <PastDailies info={WILDCARD_DAILY_INFO} Shell={WildcardShell} />;
}
