// The lobby of a Her name room: who's here and the settings.
import type { RoomView, Settings } from "../protocol";
import { ANSWER_SECONDS, MAX_PLAYERS, ROUND_COUNTS } from "../settings";
import { GameSwitch } from "../../../lib/rooms/GameSwitch";
import RowEnd from "../../../lib/rooms/RowEnd";
import YourName from "../../../lib/rooms/YourName";
import { useRoomFriends } from "../../../lib/friends/useRoomFriends";
import { TvCard } from "../../../lib/rooms/tv/TvCard";
import { ReadyBar } from "../../../lib/rooms/Ready";
import HostCrown from "../../../lib/rooms/HostCrown";
import RoomCode from "../../../lib/rooms/RoomCode";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";
import r from "./Room.module.css";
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
  const friends = useRoomFriends("her-name", room);
  const set = (s: Partial<Settings>) => send({ type: "settings", settings: s });
  return (
    <>
      <GameSwitch
        current="her-name"
        isHost={isHost}
        titleClass={styles.kicker}
        tagline="The less famous, the better."
        switching={pending}
        onSwitch={(game) => send({ type: "switchGame", game })}
      />
      <section className={ui.panel}>
        <RoomCode code={room.code} slug="her-name" gameName="Her name" labelClass={ui.label} codeClass={r.bigCode} />
        <TvCard screens={room.screens} isHost={isHost} onDrop={() => send({ type: "dropScreens" })} />
      </section>

      <section className={ui.panel}>
        <span className={ui.label}>
          Players ({room.players.length}/{MAX_PLAYERS})
        </span>
        <ul className={r.roster}>
          {room.players.map((p) => (
            <li key={p.id} className={`${p.id === you ? r.you : ""} ${p.connected ? "" : r.away}`}>
              <Dot player={p} />
              {p.id === you ? (
                <YourName
                  name={p.name}
                  tags={p.isHost && <HostCrown />}
                  others={room.players.filter((o) => o.id !== you).map((o) => o.name)}
                  onRename={(name) => send({ type: "rename", name })}
                />
              ) : (
                <span className={r.rosterName}>
                  {p.name}
                  {p.isHost && <HostCrown />}
                  {!p.connected && <span className={r.awayTag}>Away</span>}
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
        <div className={r.settings}>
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
            <span className={ui.label}>Time to answer</span>
            <div className={ui.seg} role="group" aria-label="Time to answer">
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
        <ReadyBar className={r.startRow} room={room} you={you} send={send} />
      </section>
    </>
  );
}
