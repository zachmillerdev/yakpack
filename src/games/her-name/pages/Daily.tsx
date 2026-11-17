import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { DailyPage } from "../../../lib/daily/DailyPage";
import { HER_NAME_DAILY_INFO } from "../lib/dailyApi";
import RollCall from "../components/RollCall";
import { HerNameShell } from "../HerName";

/**
 * /her-name/daily/:day: one day's Daily roll call. If you haven't finished it, you play it; once it's done, your
 * results: your points on everyone's curve, and your Top % in each round (the shared daily page, src/lib/daily).
 */
export default function Daily() {
  useDocumentTitle("Daily roll call · Her name", "/icons/her-name.svg");
  return <DailyPage info={HER_NAME_DAILY_INFO} Shell={HerNameShell} Room={RollCall} />;
}
