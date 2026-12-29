// People and rooms, as the Friends page lists them.
import type { ReactNode } from "react";
import { Link } from "react-router";
import { ROOM_GAMES } from "../games/list";
import { FROM_FRIENDS } from "../lib/daily/useBackToDaily";
import { Avatar } from "../lib/friends/Avatar";
import { friendNames, roomStatus } from "../lib/friends/text";
import type { FriendEntry, FriendsRoom } from "../lib/friends/types";
import styles from "./FriendRows.module.css";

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
          state={FROM_FRIENDS}
          aria-label={`Join ${friendNames(room)} in ${game}`}
        >
          Join →
        </Link>
      )}
    </div>
  );
}
