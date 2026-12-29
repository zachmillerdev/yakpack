// The lobby of a Dibs room: who's here and the settings.
import type { RoomView, Settings } from "../protocol";
import { MAX_PLAYERS, MODES, ROUND_SECONDS, SIZES } from "../settings";
import { TvCard } from "../../../lib/rooms/tv/TvCard";
import ui from "../../../lib/ui/ui.module.css";
import { GameSwitch } from "../../../lib/rooms/GameSwitch";
import RowEnd from "../../../lib/rooms/RowEnd";
import YourName from "../../../lib/rooms/YourName";
import { useRoomFriends } from "../../../lib/friends/useRoomFriends";
import styles from "../Dibs.module.css";
import { ReadyBar } from "../../../lib/rooms/Ready";
import HostCrown from "../../../lib/rooms/HostCrown";
import RoomCode from "../../../lib/rooms/RoomCode";
import { type Pending, type Send, dot } from "./roomParts";

export function Lobby({
  room,
  you,
  isHost,
  send,
  pending,
}: {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  pending: Pending;
}) {
  const friends = useRoomFriends("dibs", room);
  const set = (s: Partial<Settings>) => send({ type: "settings", settings: s });

  return (
    <>
      <GameSwitch
        current="dibs"
        code={room.code}
        players={room.players.length}
        isHost={isHost}
        titleClass={styles.panelLabel}
        name={
          <span className={styles.logoName}>
            Dib<span className={styles.logoAccent}>s</span>
          </span>
        }
        switching={pending}
        onSwitch={(game) => send({ type: "switchGame", game })}
      />
      <section className={ui.panel}>
        <RoomCode code={room.code} slug="dibs" gameName="Dibs" labelClass={ui.label} codeClass={styles.bigCode} />
        <TvCard screens={room.screens} isHost={isHost} onDrop={() => send({ type: "dropScreens" })} />
      </section>

      <section className={ui.panel}>
        <h3 className={ui.label}>
          Players ({room.players.length}/{MAX_PLAYERS})
        </h3>
        <ul className={styles.players}>
          {room.players.map((p) => (
            <li key={p.id} className={`${styles.player} ${p.id === you ? styles.you : ""} ${p.connected ? "" : styles.away}`}>
              {dot(p)}
              {p.id === you ? (
                <YourName
                  name={p.name}
                  nameClass={styles.playerName}
                  tags={p.isHost && <HostCrown />}
                  others={room.players.filter((o) => o.id !== you).map((o) => o.name)}
                  onRename={(name) => send({ type: "rename", name })}
                />
              ) : (
                <span className={styles.playerName}>
                  {p.name}
                  {p.isHost && <HostCrown />}
                  {!p.connected && <span className={styles.tag}>Away</span>}
                </span>
              )}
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
              {MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.mode === mode}
                  onClick={() => set({ mode })}
                >
                  {mode === "dibs" ? "Dibs" : "Share"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={ui.label}>Grid</span>
            <div className={ui.seg} role="group" aria-label="Grid size">
              {SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.size === size}
                  onClick={() => set({ size })}
                >
                  {size}×{size}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className={ui.label}>Time</span>
            <div className={ui.seg} role="group" aria-label="Time">
              {ROUND_SECONDS.map((seconds) => (
                <button
                  key={seconds}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.seconds === seconds}
                  onClick={() => set({ seconds })}
                >
                  {seconds / 60} min
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className={styles.note}>
          {room.settings.mode === "share"
            ? "Everyone's words count. Theme words, and words only you find, score double."
            : "First to find a word gets it. Theme words score double."}
        </p>
        <ReadyBar className={styles.startRow} room={room} you={you} send={send} />
      </section>
    </>
  );
}
