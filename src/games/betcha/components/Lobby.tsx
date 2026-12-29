// Before the game: the players, the settings, and moving to another game.
import type { RoomView, Settings } from "../protocol";
import { MAX_PLAYERS, NAME_MINUTES, ROUND_COUNTS, TWO_EACH_FROM } from "../settings";
import { GameSwitch } from "../../../lib/rooms/GameSwitch";
import RowEnd from "../../../lib/rooms/RowEnd";
import YourName from "../../../lib/rooms/YourName";
import { useRoomFriends } from "../../../lib/friends/useRoomFriends";
import { TvCard } from "../../../lib/rooms/tv/TvCard";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Betcha.module.css";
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
}: {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  pending: Pending;
}) {
  const friends = useRoomFriends("betcha", room);
  const set = (s: Partial<Settings>) => send({ type: "settings", settings: s });
  return (
    <>
      <GameSwitch
        current="betcha"
        players={room.players.length}
        isHost={isHost}
        titleClass={`${styles.kicker} ${styles.cardKicker}`}
        name={
          <>
            Bet<span className={styles.cha}>cha</span>
          </>
        }
        switching={pending}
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
        <p className={ui.muted}>
          {room.players.length >= TWO_EACH_FROM ? "Everyone faces two others a round." : "Everyone faces everyone once a round."}
        </p>
        <ReadyBar className={styles.startRow} room={room} you={you} send={send} />
      </section>
    </>
  );
}
