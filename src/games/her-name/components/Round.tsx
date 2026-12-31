// A round in a Her name room: everyone names a woman for the category.
import type { RoomView } from "../protocol";
import { getCategory } from "../categories";
import { TIERS } from "../settings";
import type { Woman, Women } from "../women";
import { useNow } from "../lib/useRoom";
import { useTicks } from "../../../lib/useTicks";
import { play } from "../../../lib/sound";
import { TvIcon } from "../../../lib/rooms/tv/TvCard";
import NamingBox from "./NamingBox";
import PromptCard from "./PromptCard";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";
import r from "./Room.module.css";
import { Dot, Tick, type Send } from "./roomParts";

/** The last seconds of a round tick, while you're still to answer. */
const FINAL_SECONDS = 5;
/** Nobody's named yet: the first woman who counts is your answer. */
const NOBODY = new Set<number>();

interface Props {
  room: RoomView;
  you: string;
  send: Send;
  women: Women | null;
  /** The list of women couldn't be loaded. */
  failed: boolean;
}

export function Round({ room, you, send, women, failed }: Props) {
  const category = room.category!;
  const { seconds } = room.settings;
  const now = useNow(true);
  const left = Math.min(seconds, Math.max(0, Math.ceil(((room.deadline ?? now) - now) / 1000)));
  const { mine } = room;
  useTicks(left, left <= FINAL_SECONDS && !mine && room.screens === 0);

  const name = (w: Woman) => {
    play("lockIn");
    send({ type: "answer", index: room.index, woman: w.id, name: w.name, points: TIERS[women!.tierIn(category, w)].points });
  };

  // You first, then the others in the order they joined.
  const players = room.players.filter((p) => p.connected || p.answered).sort((a, b) => Number(b.id === you) - Number(a.id === you));

  return (
    <>
      <PromptCard category={category} left={left} seconds={seconds}>
        {mine ? null : !women ? (
          <p className={ui.muted}>{failed ? "Couldn't load the list of women. Trying again…" : "Getting the list ready…"}</p>
        ) : (
          <NamingBox
            women={women}
            named={NOBODY}
            allowed={new Set(women.categories.get(category) ?? [])}
            onName={name}
            disabled={left === 0}
            label={`Name a woman: ${getCategory(category)?.title}`}
          />
        )}
      </PromptCard>
      {mine && (
        <section className={`${ui.panel} ${styles.center}`}>
          <span className={styles.kicker}>Locked in</span>
          <h2 className={`${styles.herName} ${r.locked}`}>{mine.name}</h2>
        </section>
      )}
      {room.screens > 0 ? (
        <p className={r.watchTv}>
          <TvIcon />
          Watch the TV for the reveal
        </p>
      ) : (
        players.length > 1 && (
          <ul className={r.strip} aria-label="Who has answered">
            {players.map((p) => (
              <li key={p.id} className={p.answered ? r.in : ""}>
                {/* The ✓ takes the dot's place, so nothing moves. */}
                <span className={r.mark}>{p.answered ? <Tick /> : <Dot player={p} />}</span>
                {p.id === you ? "You" : p.name}
              </li>
            ))}
          </ul>
        )
      )}
    </>
  );
}
