import { Link } from "react-router";
import type { RoomGameSlug } from "../../games/list";
import styles from "./GameFriends.module.css";
import { friendNames, roomStatus } from "./text";
import { useFriends } from "./useFriends";

/** The most rooms listed: more, and the rest of the card is a long way down. The Friends page has them all. */
const SHOWN = 3;

/** On a game's page, in its Play with friends card: each room of this game with friends in it, to join. */
export default function GameFriends({ game, onJoin }: { game: RoomGameSlug; onJoin: (code: string) => void }) {
  const rooms = useFriends().friends?.playing.filter((r) => r.game === game) ?? [];
  if (!rooms.length) return null;
  return (
    <ul className={styles.rooms} aria-label="Friends playing now">
      {rooms.slice(0, SHOWN).map((room) => (
        <li key={room.code}>
          <span className={styles.who}>
            <b>{friendNames(room)}</b>
            <small>{roomStatus(room)}</small>
          </span>
          {room.full ? (
            <span className={styles.full}>Full</span>
          ) : (
            <button className={styles.join} type="button" aria-label={`Join ${friendNames(room)}`} onClick={() => onJoin(room.code)}>
              Join →
            </button>
          )}
        </li>
      ))}
      {rooms.length > SHOWN && (
        <li>
          <Link className={styles.all} to="/friends">
            See all {rooms.length} →
          </Link>
        </li>
      )}
    </ul>
  );
}
