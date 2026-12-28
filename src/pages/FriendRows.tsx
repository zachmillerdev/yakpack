// Friends as the home page and the Friends page list them.
import type { ReactNode } from "react";
import { Link } from "react-router";
import { ROOM_GAMES } from "../games/list";
import { FROM_HOME } from "../lib/daily/useBackToDaily";
import { friendNames, roomStatus } from "../lib/friends/text";
import type { FriendEntry, FriendsRoom } from "../lib/friends/types";
import styles from "./FriendRows.module.css";

const COLORS = ["#7cb8f0", "#8fd19e", "#f3b0c3", "#d9c2f5", "#f0c674", "#9adbd6", "#f5b48a", "#a9c1f5", "#c9dd8d", "#e6a7e0"];

/** Someone's initial, in a colour that's always theirs. */
export function Avatar({ person }: { person: FriendEntry }) {
  const sum = [...person.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  return (
    <span className={styles.avatar} style={{ background: COLORS[sum % COLORS.length] }} aria-hidden="true">
      {[...person.name][0]?.toUpperCase()}
    </span>
  );
}

/** Someone, and what you can do about them. */
export function PersonRow({ person, children }: { person: FriendEntry; children: ReactNode }) {
  return (
    <li className={styles.row}>
      <Avatar person={person} />
      <b className={styles.text}>{person.name}</b>
      {children}
    </li>
  );
}

/** A room with friends in it, and Join. */
export function RoomRow({ room }: { room: FriendsRoom }) {
  const game = ROOM_GAMES.find((g) => g.slug === room.game)!.name;
  return (
    <div className={styles.row}>
      <img src={`/icons/${room.game}.svg`} alt="" />
      <span className={styles.text}>
        <b>{game}</b>
        <small>{friendNames(room)}</small>
        <small>{roomStatus(room)}</small>
      </span>
      {room.full ? (
        <span className={styles.full}>Full</span>
      ) : (
        <Link
          className={styles.go}
          to={`/${room.game}?room=${room.code}`}
          state={FROM_HOME}
          aria-label={`Join ${friendNames(room)} in ${game}`}
        >
          Join →
        </Link>
      )}
    </div>
  );
}

/** The home page's one line: the room your friends are in, or how many are playing if they're in a few. */
export function FriendsLine({ rooms }: { rooms: FriendsRoom[] }) {
  if (!rooms.length) return null;
  if (rooms.length === 1) return <RoomRow room={rooms[0]!} />;
  const people = rooms.flatMap((r) => r.friends);
  return (
    <div className={styles.row}>
      <span className={styles.faces}>
        {people.slice(0, 4).map((p) => (
          <Avatar key={p.id} person={p} />
        ))}
      </span>
      <span className={styles.text}>{people.length} friends playing</span>
      <Link className={styles.go} to="/friends" aria-label="See friends playing">
        See →
      </Link>
    </div>
  );
}
