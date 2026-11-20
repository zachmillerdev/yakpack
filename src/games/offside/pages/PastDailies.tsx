import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { PastDailies as PastDailiesPage } from "../../../lib/daily/DailyPage";
import { OFFSIDE_DAILY_INFO } from "../lib/api";
import { OffsideShell } from "../Offside";

/** /offside/past-dailies: every Daily so far, newest first. Play the ones you missed (they don't count toward your streak). */
export default function PastDailies() {
  useDocumentTitle("Past dailies · Offside", "/icons/offside.svg");
  return <PastDailiesPage info={OFFSIDE_DAILY_INFO} Shell={OffsideShell} />;
}
