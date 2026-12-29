// Before the game: the players, the settings, and moving to another game.
import type { RoomView, Settings } from "../protocol";
import { ANSWER_SECONDS, MAX_PLAYERS, MODE_GOALS, MODE_NAMES, MODES, ROUND_COUNTS } from "../settings";
import { GameSwitch } from "../../../lib/rooms/GameSwitch";
import RowEnd from "../../../lib/rooms/RowEnd";
import YourName from "../../../lib/rooms/YourName";
import { useRoomFriends } from "../../../lib/friends/useRoomFriends";
import { TvCard } from "../../../lib/rooms/tv/TvCard";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { ReadyBar } from "../../../lib/rooms/Ready";
import HostCrown from "../../../lib/rooms/HostCrown";
import RoomCode from "../../../lib/rooms/RoomCode";
import { Dot, type Pending, type Send } from "./roomParts";

export function Lobby({
  room,
  you,
  isHost,
  send,
  pending,
  onHelp,
}: {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  pending: Pending;
  onHelp: () => void;
}) {
  const friends = useRoomFriends("hivemind", room);
  const set = (s: Partial<Settings>) => send({ type: "settings", settings: s });
  return (
    <>
      <GameSwitch
        current="hivemind"
        code={room.code}
        players={room.players.length}
        isHost={isHost}
        titleClass={`${styles.kicker} ${styles.cardKicker}`}
        name={
          <>
            Hive<span className={styles.mind}>mind</span>
          </>
        }
        switching={pending}
        onSwitch={(game) => send({ type: "switchGame", game })}
      />
      <section className={ui.panel}>
        <RoomCode code={room.code} slug="hivemind" gameName="Hivemind" labelClass={ui.label} codeClass={styles.bigCode} />
        <TvCard screens={room.screens} isHost={isHost} onDrop={() => send({ type: "dropScreens" })} />
      </section>

      <section className={ui.panel}>
        <span className={ui.label}>
          Players ({room.players.length}/{MAX_PLAYERS})
        </span>
        <ul className={styles.roster}>
          {room.players.map((p) => (
            <li key={p.id} className={`${p.id === you ? styles.you : ""} ${p.connected ? "" : styles.away}`}>
              <span className={styles.rosterName}>
                <Dot player={p} />
                {p.id === you ? (
                  <YourName
                    name={p.name}
                    tags={p.isHost && <HostCrown />}
                    others={room.players.filter((o) => o.id !== you).map((o) => o.name)}
                    onRename={(name) => send({ type: "rename", name })}
                  />
                ) : (
                  <span>
                    {p.name}
                    {p.isHost && <HostCrown />}
                    {!p.connected && <span className={styles.tag}>Away</span>}
                  </span>
                )}
              </span>
              <RowEnd
                player={p}
                you={you}
                isHost={isHost}
                ready={room.ready}
                friends={friends}
                onRemove={(playerId) => send({ type: "kick", playerId })}
              />
            </li>
          ))}
        </ul>
      </section>

      <section className={ui.panel}>
        <div className={styles.settings}>
          <div>
            <span className={ui.label}>Mode</span>
            <div className={ui.seg} role="group" aria-label="Mode">
              {MODES.map((m) => (
                <button key={m} type="button" disabled={!isHost} aria-pressed={room.settings.mode === m} onClick={() => set({ mode: m })}>
                  {MODE_NAMES[m]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={ui.label}>Rounds</span>
            <div className={ui.seg} role="group" aria-label="Rounds">
              {ROUND_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.rounds === n}
                  onClick={() => set({ rounds: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={ui.label}>Time</span>
            <div className={ui.seg} role="group" aria-label="Time">
              {ANSWER_SECONDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.seconds === s}
                  onClick={() => set({ seconds: s })}
                >
                  {s}s
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className={ui.muted}>
          {MODE_GOALS[room.settings.mode]} Bet on how sure you are, using each bet once.
          {room.settings.mode === "match" && " Matches multiply it."}{" "}
          <button className={styles.howTo} type="button" onClick={onHelp}>
            How to play
          </button>
        </p>
        <ReadyBar className={styles.startRow} room={room} you={you} send={send} />
      </section>
    </>
  );
}
