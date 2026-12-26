// The lobby of a Dibs room: who's here and the settings.
import type { RoomView, Settings } from "../protocol";
import { MAX_PLAYERS, MODES, ROUND_SECONDS, SIZES } from "../settings";
import { TvCard } from "../../../lib/rooms/tv/TvCard";
import ui from "../../../lib/ui/ui.module.css";
import { GameSwitch } from "../../../lib/rooms/GameSwitch";
import YourName, { RemovePlayer } from "../../../lib/rooms/YourName";
import styles from "../Dibs.module.css";
import HostCrown from "../../../lib/rooms/HostCrown";
import RoomCode from "../../../lib/rooms/RoomCode";
import { type Send, dot } from "./roomParts";

export function Lobby({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const host = room.players.find((p) => p.isHost);
  const set = (s: Partial<Settings>) => send({ type: "settings", settings: s });
  const start = () => send({ type: "start" });

  return (
    <>
      <GameSwitch
        current="dibs"
        isHost={isHost}
        titleClass={styles.panelLabel}
        name={
          <span className={styles.logoName}>
            Dib<span className={styles.logoAccent}>s</span>
          </span>
        }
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
              {isHost && p.id !== you && <RemovePlayer name={p.name} onRemove={() => send({ type: "kick", playerId: p.id })} />}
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
            ? "Everyone scores the words they find. Words only you find score double."
            : "The first to find a word gets it."}{" "}
          Each game gets a surprise theme. Theme words score double.
        </p>
        <div className={styles.startRow}>
          {isHost ? (
            <>
              <button className={`${ui.btn} ${ui.primary} ${ui.desktopAction}`} type="button" onClick={start}>
                Start game
              </button>
            </>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to start the game…</span>
          )}
        </div>
      </section>
      {isHost && (
        <div className={ui.actionBar}>
          <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={start}>
            Start game
          </button>
        </div>
      )}
    </>
  );
}
