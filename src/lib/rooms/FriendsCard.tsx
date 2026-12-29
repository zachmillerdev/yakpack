import { useState, type FormEvent } from "react";
import { loadLeftRoom, loadName, saveName } from "./tickets";
import { newRoom, useReadyRoom } from "./newRoom";
import JoinRoom from "./JoinRoom";
import type { RoomGameSlug } from "../../games/list";
import { CODE_PATTERN, NAME_MAX_LENGTH, cleanName } from "./protocol";
import ui from "../ui/ui.module.css";
import styles from "./FriendsCard.module.css";

interface Props {
  game: RoomGameSlug;
  /** The game's own card-heading style. */
  titleClass: string;
  /** Why you're back here (the room was full, say). */
  message?: string | null;
  onEnterRoom: (code: string, name: string) => void;
}

/** A game's Play with friends card: your name, then create a room or join one with its code. (Slice and Ballpark lay theirs
 * out differently: their Home.tsx.) */
export default function FriendsCard({ game, titleClass, message, onEnterRoom }: Props) {
  const [name, setName] = useState(loadName);
  // The room you just left mid-game, ready to rejoin with one tap on Join.
  const [code, setCode] = useState(() => loadLeftRoom(`${game}:left`));
  const [error, setError] = useState<string | null>(message ?? null);
  const [creating, setCreating] = useState(false);
  useReadyRoom();

  // No name is fine: the room gives you one ("Shy Yak"), which you can change in the lobby.
  const needName = (): string => {
    const n = cleanName(name);
    if (n) saveName(n);
    return n;
  };

  const create = async () => {
    const n = needName();
    setCreating(true);
    setError(null);
    try {
      const newCode = await newRoom(game);
      onEnterRoom(newCode, n);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create a room right now.");
      setCreating(false);
    }
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    const n = needName();
    const c = code.trim().toUpperCase();
    if (!CODE_PATTERN.test(c)) {
      setError("Room codes are 4 letters, like KQTR.");
      return;
    }
    onEnterRoom(c, n);
  };

  return (
    <section className={ui.panel}>
      <h2 className={titleClass}>Play with friends</h2>
      <div className={styles.stack}>
        <div className={ui.createRow}>
          <div>
            <label className={ui.label} htmlFor={`${game}-name`}>
              Your name
            </label>
            <input
              id={`${game}-name`}
              className={ui.input}
              maxLength={NAME_MAX_LENGTH}
              autoComplete="nickname"
              placeholder="e.g. Alex"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !creating) void create();
              }}
            />
          </div>
          <button className={`${ui.btn} ${ui.primary}`} type="button" disabled={creating} onClick={create}>
            {creating ? "Creating…" : "Create a room"}
          </button>
        </div>
        <JoinRoom
          game={game}
          code={code}
          onCode={(c) => {
            setCode(c);
            setError(null);
          }}
          onSubmit={join}
          onJoinFriend={(c) => onEnterRoom(c, needName())}
        />
        {error && (
          <p className={ui.error} role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
