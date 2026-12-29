import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { DailyPage, type DailyRoomProps } from "../../../lib/daily/DailyPage";
import { BALLPARK_DAILY_INFO } from "../lib/dailyApi";
import { loadName } from "../../../lib/rooms/tickets";
import Room from "../components/Room";
import { BallparkShell } from "../Ballpark";

/** One day's Daily, played in your own one-player room. */
function DailyRoom({ day, onExit, onFinished }: DailyRoomProps) {
  return <Room code="" name={loadName() || "You"} daily={day} onExit={onExit} onFinished={onFinished} />;
}

/**
 * /games/ballpark/daily/:day: one day's Daily. If you haven't finished it, you play it (your own one-player room,
 * which waits for you if you leave); once it's done, your results: your score on everyone's curve, and your Top %
 * on each question. The page itself is shared with Slice's Daily pie (src/lib/daily/DailyPage.tsx).
 */
export default function Daily() {
  useDocumentTitle("Daily · Ballpark", "/icons/ballpark.svg");
  return <DailyPage info={BALLPARK_DAILY_INFO} Shell={BallparkShell} Room={DailyRoom} />;
}
