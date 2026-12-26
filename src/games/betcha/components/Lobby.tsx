// Before the game: the players, the settings, and moving to another game.
import type { RoomView, Settings } from "../protocol";
import { MAX_PLAYERS, MIN_PLAYERS, NAME_MINUTES, ROUND_COUNTS } from "../settings";
import { GameSwitch } from "../../../lib/rooms/GameSwitch";
import YourName, { RemovePlayer } from "../../../lib/rooms/YourName";
import { TvCard } from "../../../lib/rooms/tv/TvCard";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Betcha.module.css";
import HostCrown from "../../../lib/rooms/HostCrown";
import RoomCode from "../../../lib/rooms/RoomCode";
import { Dot, type Send } from "./roomParts";

export function Lobby({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const host = room.players.find((p) => p.isHost);
  const set = (s: Partial<Settings>) => send({ type: "settings", settings: s });
  const tooFew = room.players.length < MIN_PLAYERS;
  return (
    <>
      <GameSwitch
        current="betcha"
        isHost={isHost}
        titleClass={`${styles.kicker} ${styles.cardKicker}`}
        name={
          <>
            Bet<span className={styles.cha}>cha</span>
          </>
        }
        onSwitch={(game) => send({ type: "switchGame", game })}
      />
      <section className={ui.panel}>
        <RoomCode code={room.code} slug="betcha" gameName="Betcha" labelClass={ui.label} codeClass={styles.bigCode} />
        <TvCard screens={room.screens} isHost={isHost} onDrop={() => send({ type: "dropScreens" })} />
      </section>

      <section className={ui.panel}>
        <span className={ui.label}>
          Players ({room.players.length}/{MAX_PLAYERS})
        </span>
        <ul className={styles.roster}>
          {room.players.map((p) => (
            <li key={p.id} className={`${styles.enterRow} ${p.id === you ? styles.you : ""} ${p.connected ? "" : styles.away}`}>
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
              {isHost && p.id !== you && <RemovePlayer name={p.name} onRemove={() => send({ type: "kick", playerId: p.id })} />}
            </li>
          ))}
        </ul>
      </section>

      <section className={ui.panel}>
        <div className={styles.settings}>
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
            <span className={ui.label}>Time to name them</span>
            <div className={ui.seg} role="group" aria-label="Time to name them">
              {NAME_MINUTES.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={!isHost}
                  aria-pressed={room.settings.minutes === m}
                  onClick={() => set({ minutes: m })}
                >
                  {m} min
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className={ui.muted}>Everyone faces everyone once a round.</p>
        <div className={styles.startRow}>
          {isHost ? (
            <>
              <button className={`${ui.btn} ${ui.primary}`} type="button" disabled={tooFew} onClick={() => send({ type: "start" })}>
                Start game
              </button>
            </>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to start the game…</span>
          )}
        </div>
      </section>
    </>
  );
}
