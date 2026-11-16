import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { loadName } from "../../../lib/rooms/tickets";
import { DailyPage, type DailyRoomProps } from "../../../lib/daily/DailyPage";
import { SLICE_DAILY_INFO } from "../lib/dailyApi";
import Room from "../components/Room";
import { SliceShell } from "../Slice";

/** One day's pie, played in your own one-player room. */
function DailyRoom({ day, onExit, onFinished }: DailyRoomProps) {
  return <Room code="" name={loadName() || "You"} daily={day} onExit={onExit} onFinished={onFinished} />;
}

/**
 * /games/slice/daily/:day: one day's pie. If you haven't finished it, you play it (your own one-player room, which
 * waits for you if you leave); once it's done, your results: your score on everyone's curve, and your Top % in
 * each category. The page itself is shared with Ballpark's Daily (src/lib/daily/DailyPage.tsx).
 */
export default function Daily() {
  useDocumentTitle("Daily pie · Slice", "/icons/slice.svg");
  return <DailyPage info={SLICE_DAILY_INFO} Shell={SliceShell} Room={DailyRoom} />;
}
