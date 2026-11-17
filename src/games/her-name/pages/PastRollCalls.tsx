import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { PastDailies } from "../../../lib/daily/DailyPage";
import { HER_NAME_DAILY_INFO } from "../lib/dailyApi";
import { HerNameShell } from "../HerName";

/** /her-name/past-roll-calls: every roll call so far, newest first. Play the ones you missed (they don't count toward your streak). */
export default function PastRollCalls() {
  useDocumentTitle("Past roll calls · Her name", "/icons/her-name.svg");
  return <PastDailies info={HER_NAME_DAILY_INFO} Shell={HerNameShell} />;
}
