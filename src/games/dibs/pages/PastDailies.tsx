import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { PastDailies as PastDailiesPage } from "../../../lib/daily/DailyPage";
import { DIBS_DAILY_INFO } from "../lib/api";
import { DibsShell } from "../Dibs";

/** /dibs/past-dailies: every Daily so far, newest first. Play the ones you missed (they don't count toward your streak). */
export default function PastDailies() {
  useDocumentTitle("Past dailies · Dibs", "/icons/dibs.svg");
  return <PastDailiesPage info={DIBS_DAILY_INFO} Shell={DibsShell} />;
}
