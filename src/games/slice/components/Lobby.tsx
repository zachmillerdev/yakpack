// Before the game: the players, the settings, and moving to another game.
import { LIVES_OPTIONS, MAX_PLAYERS, RACE_TIMER_OPTIONS, type RoomView, ROUND_OPTIONS, type Settings, TIMER_OPTIONS } from "../protocol";
import { useTap } from "../../../lib/useTap";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./Slice.module.css";
import { TvCard } from "../../../lib/rooms/tv/TvCard";
import { GameSwitch } from "../../../lib/rooms/GameSwitch";
import YourName, { RemovePlayer } from "../../../lib/rooms/YourName";
import HostCrown from "../../../lib/rooms/HostCrown";
import RoomCode from "../../../lib/rooms/RoomCode";
import { ActionBar, dot, type Send } from "./roomParts";

export function Lobby({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const host = room.players.find((p) => p.isHost);
  const setSettings = (s: Partial<Settings>) => send({ type: "settings", settings: s });
  const startTap = useTap(() => send({ type: "start" }));

  return (
    <>
      <GameSwitch
        current="slice"
        isHost={isHost}
        titleClass={styles.playersTitle}
        onSwitch={(game) => send({ type: "switchGame", game })}
      />
      <section className={ui.panel}>
        <RoomCode
          code={room.code}
          slug="slice"
          gameName="Slice"
          labelClass={`${ui.label} ${styles.plainLabel}`}
          codeClass={`${styles.bigCode} ${ui.digits}`}
        />
      </section>

      <section className={ui.panel}>
        <h3 className={`${ui.label} ${styles.plainLabel}`}>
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
        <TvCard screens={room.screens} isHost={isHost} onDrop={() => send({ type: "dropScreens" })} />
      </section>

      <section className={ui.panel}>
        <div>
          <span className={`${ui.label} ${styles.plainLabel}`}>Mode</span>
          <div className={styles.modes} role="group" aria-label="Mode">
            {(
              [
                ["turns", "Take turns", "One at a time."],
                ["race", "Race", "All at once."],
              ] as const
            ).map(([mode, title, line]) => (
              <button
                key={mode}
                type="button"
                className={styles.mode}
                aria-pressed={room.settings.mode === mode}
                disabled={!isHost}
                onClick={() => setSettings({ mode })}
              >
                <strong>{title}</strong>
                <span>{line}</span>
              </button>
            ))}
          </div>
        </div>
        <div className={styles.settings}>
          <div>
            <span className={`${ui.label} ${styles.plainLabel}`}>Categories</span>
            <div className={ui.seg} role="group" aria-label="Number of categories">
              {ROUND_OPTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={room.settings.rounds === r}
                  // Can't play more categories than there are.
                  disabled={!isHost || r > room.categoryCount}
                  onClick={() => setSettings({ rounds: r })}
                >
                  {r}
                </button>
              ))}
            </div>
            {ROUND_OPTIONS.some((r) => r > room.categoryCount) && (
              <p className={styles.hint}>{room.categoryCount} categories so far, so longer games are coming soon.</p>
            )}
          </div>
          <div>
            <span className={`${ui.label} ${styles.plainLabel}`}>Hearts per category</span>
            <div className={ui.seg} role="group" aria-label="Hearts per category">
              {LIVES_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={room.settings.lives === n}
                  disabled={!isHost}
                  onClick={() => setSettings({ lives: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          {room.settings.mode === "race" ? (
            <div>
              <span className={`${ui.label} ${styles.plainLabel}`}>Time per category</span>
              <div className={ui.seg} role="group" aria-label="Time per category">
                {RACE_TIMER_OPTIONS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={room.settings.raceTimer === t}
                    disabled={!isHost}
                    onClick={() => setSettings({ raceTimer: t })}
                  >
                    {t < 120 ? `${t}s` : `${t / 60}m`}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <span className={`${ui.label} ${styles.plainLabel}`}>Time per turn</span>
              <div className={ui.seg} role="group" aria-label="Time per turn">
                {TIMER_OPTIONS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-label={t ? undefined : "Unlimited"}
                    aria-pressed={room.settings.timer === t}
                    disabled={!isHost}
                    onClick={() => setSettings({ timer: t })}
                  >
                    {t ? `${t}s` : <span className={ui.inf}>∞</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className={styles.startRow}>
          {isHost ? (
            <>
              <button className={`${ui.btn} ${ui.primary} ${ui.desktopAction}`} type="button" {...startTap}>
                Start game
              </button>
            </>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to start the game…</span>
          )}
        </div>
      </section>
      {isHost && (
        <ActionBar>
          <button className={`${ui.btn} ${ui.primary}`} type="button" {...startTap}>
            Start game
          </button>
        </ActionBar>
      )}
    </>
  );
}
