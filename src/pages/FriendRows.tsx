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
