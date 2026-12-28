import { Link } from "react-router";
import { ROOM_GAMES } from "../games/list";
import { FROM_HOME } from "../lib/daily/useBackToDaily";
import { friendNames, shortNames } from "../lib/friends/text";
import type { FriendsRoom } from "../lib/friends/types";
import { useFriends } from "../lib/friends/useFriends";
import { useSideScroll } from "../lib/useSideScroll";
import { Avatar } from "./FriendRows";
import styles from "./FriendsStrip.module.css";
import page from "./YakPack.module.css";

/** Above everything else on the home page: a tile for each room friends are in, to join. Nothing when nobody's playing. */
export default function FriendsStrip() {
  const rooms = useFriends().friends?.playing ?? [];
  return rooms.length ? <Strip rooms={rooms} /> : null;
}

/** One row however many rooms there are: it scrolls sideways. */
function Strip({ rooms }: { rooms: FriendsRoom[] }) {
  const { list, more, measure, scrollBy } = useSideScroll(rooms.length);
  return (
    <section className={styles.strip} aria-label="Friends playing now">
      <ul
        ref={list}
        onScroll={measure}
        className={`${styles.rooms} ${more.left ? styles.moreLeft : ""} ${more.right ? styles.moreRight : ""}`}
      >
        {rooms.map((room) => (
          <li key={`${room.game}/${room.code}`}>
            <Tile room={room} />
          </li>
        ))}
      </ul>
      {(more.left || more.right) && (
        <div className={page.arrows}>
          <button type="button" aria-label="Earlier friends" disabled={!more.left} onClick={() => scrollBy(-1)}>
            ‹
          </button>
          <button type="button" aria-label="More friends" disabled={!more.right} onClick={() => scrollBy(1)}>
            ›
          </button>
        </div>
      )}
    </section>
  );
}

function Tile({ room }: { room: FriendsRoom }) {
  const game = ROOM_GAMES.find((g) => g.slug === room.game)!.name;
  const inside = (
    <>
      <img src={`/icons/${room.game}.svg`} alt="" />
      <span className={styles.faces}>
        {room.friends.slice(0, 3).map((p) => (
          <Avatar key={p.id} person={p} />
        ))}
      </span>
      <span className={styles.text}>
        <b>{shortNames(room)}</b>
        <small>{`${game} · ${room.players} of ${room.max}`}</small>
      </span>
      <span className={styles.end}>{room.full ? "Full" : "Join →"}</span>
    </>
  );
  if (room.full) return <div className={`${styles.tile} ${styles.full}`}>{inside}</div>;
  return (
    <Link
      className={styles.tile}
      to={`/${room.game}?room=${room.code}`}
      state={FROM_HOME}
      aria-label={`Join ${friendNames(room)} in ${game}`}
    >
      {inside}
    </Link>
  );
}
