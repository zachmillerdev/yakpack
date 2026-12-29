import type { FormEvent } from "react";
import type { RoomGameSlug } from "../../games/list";
import GameFriends from "../friends/GameFriends";
import { useFriends } from "../friends/useFriends";
import ui from "../ui/ui.module.css";
import { useTapGuard } from "../useTapGuard";
import styles from "./JoinRoom.module.css";
import { codeIn } from "./protocol";

interface Props {
  game: RoomGameSlug;
  code: string;
  onCode: (code: string) => void;
  /** Join the room with the code typed. */
  onSubmit: (e: FormEvent) => void;
  /** Join a friend's room. */
  onJoinFriend: (code: string) => void;
}

/** In every game's Play with friends card, under Create a room: one list of ways to join instead, friends' rooms and then a
 * room code. */
export default function JoinRoom({ game, code, onCode, onSubmit, onJoinFriend }: Props) {
  // A friend's room turning up moves every Join down, right as you tap one.
  const guard = useTapGuard((useFriends().friends?.playing ?? []).flatMap((r) => (r.game === game ? [r.code] : [])).join());
  return (
    <div className={styles.ways} onClickCapture={guard}>
      <p className={ui.or} aria-hidden="true">
        or join
      </p>
      <GameFriends game={game} onJoin={onJoinFriend} />
      <form className={styles.join} onSubmit={onSubmit}>
        <input
          className={`${ui.input} ${styles.code}`}
          aria-label="Join with a code"
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="Room code"
          value={code}
          onChange={(e) => onCode(codeIn(e.target.value))}
        />
        <button className={ui.btn} type="submit">
          Join
        </button>
      </form>
    </div>
  );
}
