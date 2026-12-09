import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { DailyPage } from "../../../lib/daily/DailyPage";
import { WILDCARD_DAILY_INFO } from "../lib/dailyApi";
import Hand from "../components/Hand";
import HandDetail from "../components/HandDetail";
import { WildcardShell } from "../Wildcard";

/**
 * /wildcard/daily/:day: one day's Daily hand. If you haven't finished it, you play it; once it's done, your results:
 * your points on everyone's curve and your hand, round by round.
 */
export default function Daily() {
  useDocumentTitle("Daily hand · Wildcard", "/icons/wildcard.svg");
  return <DailyPage info={WILDCARD_DAILY_INFO} Shell={WildcardShell} Room={Hand} Detail={HandDetail} />;
}
