import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { DailyPage } from "../../../lib/daily/DailyPage";
import { OFFSIDE_DAILY_INFO } from "../lib/api";
import DailyPlay from "../components/DailyPlay";
import DailyDetail, { DailyQuestion } from "../components/DailyDetail";
import { OffsideShell } from "../Offside";

/** /offside/daily/:day: one day's Daily. Pick your team, or once it's done, your Top %, your team and the best possible one. */
export default function Daily() {
  useDocumentTitle("Daily · Offside", "/icons/offside.svg");
  return <DailyPage info={OFFSIDE_DAILY_INFO} Shell={OffsideShell} Room={DailyPlay} Detail={DailyDetail} Badge={DailyQuestion} />;
}
