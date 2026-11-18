import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { DailyPage } from "../../../lib/daily/DailyPage";
import { DIBS_DAILY_INFO } from "../lib/api";
import DailyPlay from "../components/DailyPlay";
import DailyDetail, { DailyTheme } from "../components/DailyDetail";
import { DibsShell } from "../Dibs";

/** /dibs/daily/:day: one day's Daily. Play it, or once it's done, your points on everyone's curve and what you missed. */
export default function Daily() {
  useDocumentTitle("Daily · Dibs", "/icons/dibs.svg");
  return <DailyPage info={DIBS_DAILY_INFO} Shell={DibsShell} Room={DailyPlay} Detail={DailyDetail} Badge={DailyTheme} />;
}
