// Betcha on a TV (the /tv page): the room, big, for everyone to watch. The two names slam in with the category, then
// the bidding as a duel, the bets, a 3-2-1, the race to name them (a ring filling up), and the result as a stamp. It
// plays the room's sounds, and tells the room once the result has played, so the host's Next waits for it.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { MovedMessage } from "../../../lib/rooms/switch";
import { PLAYER_COLORS, type Faceoff, type PublicPlayer, type RoomView } from "../protocol";
import { nextFaceoff } from "../schedule";
import { BET_POINTS, BET_SECONDS, BID_SECONDS, ENDING_MS, TV_RESULT_MS } from "../settings";
import { useNow, useRoomScreen } from "../lib/useRoom";
import { useBetchaSounds, useGoSound } from "../lib/useSounds";
import { endingText, judgeLine, namedLine, statsLine } from "../lib/text";
import { useTicks } from "../../../lib/useTicks";
import { serverNow } from "../../../lib/rooms/clock";
import { TvConnecting, TvJoin, TvJoinQr, TvLeave, TvStage } from "../../../lib/rooms/tv/TvStage";
import Reconnecting from "../../../lib/ui/Reconnecting";
import SoundToggle from "../../../lib/ui/SoundToggle";
import ui from "../../../lib/ui/ui.module.css";
import tv from "./Tv.module.css";
import { ReadyMark, ReadyScore, TvReady } from "../../../lib/rooms/Ready";
import HostCrown from "../../../lib/rooms/HostCrown";

interface Props {
  code: string;
  onExit: (reason?: "no_room" | "kicked") => void;
  onMoved: (moved: MovedMessage) => void;
}

export default function BetchaTv({ code, onExit, onMoved }: Props) {
  const { room, status, error, moved, send } = useRoomScreen(code);
  useBetchaSounds(room, null, true);
  const now = useNow(true);
  const endedAt = room?.faceoff?.endedAt;
  // As the naming ends, the race stays up for a moment with the words stamped over it.
  const ending = room?.faceoff && endedAt != null && now - endedAt < ENDING_MS ? endingText(room.faceoff) : null;
  useEffect(() => {
    if (moved) onMoved(moved);
  }, [moved, onMoved]);
  useEffect(() => {
    if (error) onExit(error === "kicked" ? "kicked" : "no_room");
  }, [error, onExit]);

  if (!room) return <TvConnecting code={code} failed={status === "closed"} />;
  const fo = room.faceoff;
  const playing = !!fo && room.phase !== "lobby" && room.phase !== "over";
  const step = ending ? "naming" : room.phase === "judging" || room.phase === "result" ? "end" : room.phase;

  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={() => onExit()} />}
      <TvStage>
        <header className={tv.head}>
          <span className={tv.brand}>
            Bet<span>cha</span>
          </span>
          <span className={tv.headRight}>
            {playing && (
              <span>
                Face-off <span className={ui.digits}>{fo.index + 1}</span> of {fo.count}
              </span>
            )}
            {/* The lobby shows the code (and the QR code) big already. */}
            {room.phase !== "lobby" && <TvJoinQr game="betcha" code={room.code} />}
            {room.phase !== "lobby" && (
              <span>
                Room <span className={`${ui.digits} ${ui.code}`}>{room.code}</span>
              </span>
            )}
            <SoundToggle />
            <TvLeave onLeave={() => onExit()} />
          </span>
        </header>
        {room.phase === "lobby" && <TvLobby room={room} />}
        {playing && (
          <div key={`${fo.index}:${step}`} className={tv.step}>
            {room.phase === "intro" && <TvIntro room={room} fo={fo} />}
            {room.phase === "bidding" && <TvBidding room={room} fo={fo} />}
            {room.phase === "betting" && <TvBetting room={room} fo={fo} />}
            {(room.phase === "naming" || ending) && <TvNaming room={room} fo={fo} ending={ending} />}
            {(room.phase === "judging" || room.phase === "result") && !ending && (
              <TvEnd room={room} fo={fo} onDone={() => send({ type: "revealDone" })} />
            )}
          </div>
        )}
        {room.phase === "over" && <TvFinal room={room} />}
      </TvStage>
    </>
  );
}

const who = (room: RoomView, id: string | null) => room.players.find((p) => p.id === id);
const colorOf = (p: PublicPlayer | undefined) => PLAYER_COLORS[p?.color ?? 0];
const tint = (p: PublicPlayer | undefined) => ({ "--c": colorOf(p) }) as CSSProperties;
const dot = (p: PublicPlayer | undefined) => <span className={tv.dot} style={tint(p)} aria-hidden="true" />;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function useSecondsLeft(deadline: number | null, at?: number): { s: number; ms: number } {
  const live = useNow(true);
  const now = at ?? live;
  const ms = Math.max(0, (deadline ?? now) - now);
  return { s: Math.ceil(ms / 1000), ms };
}

function Bar({ deadline, seconds, color }: { deadline: number | null; seconds: number; color: string }) {
  const { ms } = useSecondsLeft(deadline);
  return (
    <div className={tv.bar} style={{ "--c": color } as CSSProperties} aria-hidden="true">
      <i style={{ width: `${Math.min(100, (100 * ms) / (seconds * 1000))}%` }} />
    </div>
  );
}

function TvLobby({ room }: { room: RoomView }) {
  const { rounds, minutes } = room.settings;
  return (
    <div className={tv.center}>
      <TvJoin game="betcha" code={room.code} />
      <ul className={tv.chips} aria-label="Players">
        {room.players.map((p) => (
          <li key={p.id} className={p.connected ? "" : tv.away}>
            {dot(p)}
            {p.name}
            {p.isHost && <HostCrown />}
            <ReadyMark check={room.ready} id={p.id} />
          </li>
        ))}
      </ul>
      <TvReady room={room} className={tv.foot}>
        {rounds} {rounds === 1 ? "round" : "rounds"} · {minutes} min to name them
      </TvReady>
    </div>
  );
}

function Category({ room, fo }: { room: RoomView; fo: Faceoff }) {
  return (
    <div>
      <h2 className={tv.title}>{fo.category.title}</h2>
      <p className={tv.count}>{fo.category.total == null ? judgeLine(room, fo) : `${fo.category.total} on the list`}</p>
    </div>
  );
}

function TvIntro({ room, fo }: { room: RoomView; fo: Faceoff }) {
  return (
    <div className={tv.center}>
      <div className={tv.slam}>
        <span className={`${tv.slamName} ${tv.slamLeft}`} style={tint(who(room, fo.a))}>
          {who(room, fo.a)?.name}
        </span>
        <span className={tv.slamVs}>vs</span>
        <span className={`${tv.slamName} ${tv.slamRight}`} style={tint(who(room, fo.b))}>
          {who(room, fo.b)?.name}
        </span>
      </div>
      <div className={tv.reveal}>
        <Category room={room} fo={fo} />
      </div>
    </div>
  );
}

/** The two players side by side, each with their last bid; the one whose turn it is lit up, with their clock. */
function TvBidding({ room, fo }: { room: RoomView; fo: Faceoff }) {
  const { s } = useSecondsLeft(fo.deadline);
  const watchers = room.players.filter((p) => p.id !== fo.a && p.id !== fo.b);
  const next = room.schedule[nextFaceoff(room.schedule, fo.index + 1, room.players)];
  const side = (id: string) => {
    const p = who(room, id);
    const mine = fo.bid?.by === id;
    const turn = fo.turn === id;
    return (
      <div className={`${tv.side} ${turn ? tv.sideOn : ""}`} style={tint(p)}>
        <span className={tv.turn}>{turn ? `Thinking… ${s}s` : " "}</span>
        <span className={tv.sideName}>{p?.name}</span>
        <span className={tv.says}>{mine ? "Betcha I can name" : " "}</span>
        <span key={mine ? fo.bid!.n : "none"} className={`${tv.bid} ${mine ? tv.pop : ""}`}>
          {mine ? fo.bid!.n : "–"}
        </span>
      </div>
    );
  };
  return (
    <div className={tv.center}>
      <Category room={room} fo={fo} />
      <div className={tv.duel}>
        {side(fo.a)}
        <span className={tv.vs}>vs</span>
        {side(fo.b)}
      </div>
      <Bar deadline={fo.deadline} seconds={BID_SECONDS} color={colorOf(who(room, fo.turn))} />
      <p className={tv.foot}>
        {watchers.length > 0 && `${watchers.length > 2 ? "Everyone else" : watchers.map((p) => p.name).join(" and ")}: get your bets ready`}
        {watchers.length > 0 && next && " · "}
        {next && `Up next: ${who(room, next.a)?.name} vs ${who(room, next.b)?.name}`}
      </p>
    </div>
  );
}

function ProveBanner({ room, fo }: { room: RoomView; fo: Faceoff }) {
  return (
    <div className={tv.banner} style={tint(who(room, fo.caller))}>
      <span>{who(room, fo.caller)?.name}:</span> “Prove it!”
    </div>
  );
}

function TvBetting({ room, fo }: { room: RoomView; fo: Faceoff }) {
  const namer = who(room, fo.namer);
  const watchers = room.players.filter((p) => p.id !== fo.a && p.id !== fo.b);
  return (
    <div className={tv.center}>
      <ProveBanner room={room} fo={fo} />
      <h2 className={tv.title}>
        Will <span style={{ color: colorOf(namer) }}>{namer?.name}</span> name {fo.bid?.n}?
      </h2>
      <p className={tv.count}>{fo.category.title}</p>
      <ul className={tv.chips}>
        {watchers.map((p) => {
          const bet = fo.bets.find((b) => b.playerId === p.id);
          return (
            <li key={p.id} className={bet ? tv.betIn : tv.away}>
              {dot(p)}
              {p.name}
              {/* Which way waits for the result. */}
              <span className={tv.tag}>{bet ? (bet.makes == null ? "No bet" : `±${BET_POINTS} bet`) : "…"}</span>
            </li>
          );
        })}
      </ul>
      <Bar deadline={fo.deadline} seconds={BET_SECONDS} color="var(--grape)" />
    </div>
  );
}

/** The race to name them; as it ends (`ending`), stopped, with "Got 'em!" or "Time's up!" stamped over it. */
function TvNaming({ room, fo, ending = null }: { room: RoomView; fo: Faceoff; ending?: string | null }) {
  const now = useNow(true);
  const started = !!ending || (fo.startsAt != null && now >= fo.startsAt);
  useGoSound(started, true);
  const namer = who(room, fo.namer);
  // Once it's over, the clock stops where it was (the deadline is gone by then).
  const [kept, setKept] = useState(fo.deadline);
  if (!ending && kept !== fo.deadline) setKept(fo.deadline);
  const deadline = ending ? kept : fo.deadline;
  const { s } = useSecondsLeft(started ? deadline : null, ending ? (fo.endedAt ?? undefined) : undefined);
  const bid = fo.bid!.n;
  // Only the answers sure to count; an open category's others wait on the judge, or were ruled out.
  const got = fo.marks.filter((m) => m === true).length;
  const waiting = fo.marks.filter((m) => m === null).length;
  const live = fo.marks.filter((m) => m !== false).length;
  useTicks(started && !ending ? s : null, started && !ending && s <= 5 && got < bid);
  if (!started) {
    const n = Math.max(1, Math.min(3, Math.ceil(((fo.startsAt ?? now) - now) / 1000)));
    return (
      <div className={tv.center}>
        <ProveBanner room={room} fo={fo} />
        <p className={tv.count}>
          {namer?.name} names {bid}: {fo.category.title}
        </p>
        <div key={n} className={tv.countN} style={tint(namer)}>
          {n}
        </div>
      </div>
    );
  }
  const pct = Math.min(1, got / bid);
  const slots = Math.max(0, Math.min(bid, 24) - live);
  return (
    <div className={`${tv.race} ${tv.goIn} ${ending ? tv.held : ""}`} style={tint(namer)}>
      {ending && (
        <div className={tv.heldStamp}>
          <span>{ending}</span>
        </div>
      )}
      <div className={tv.ring} style={{ "--p": `${pct * 360}deg` } as CSSProperties}>
        <div>
          <b key={got} className={tv.pop}>
            {got}
          </b>
          <small>of {bid}</small>
        </div>
      </div>
      <div className={tv.raceSide}>
        <div className={tv.raceTop}>
          <span className={tv.raceWho}>
            {dot(namer)}
            {namer?.name}: “Betcha I can name {bid}”
          </span>
          <span className={`${tv.clock} ${s <= 10 ? tv.bad : ""}`}>{mmss(s)}</span>
        </div>
        <h2 className={tv.raceTitle}>{fo.category.title}</h2>
        {fo.category.total == null && (
          <p className={tv.count}>
            {waiting > 0 ? `${judgeLine(room, fo).replace(/\.$/, "")} · ${waiting} to check` : judgeLine(room, fo)}
          </p>
        )}
        <AnswerChips fo={fo} newest slots={ending ? 0 : slots} winning={ending ? winningIndex(fo) : -1} />
        {fo.bets.some((b) => b.makes != null) && (
          <p className={tv.foot}>
            {fo.bets.filter((b) => b.makes != null).length} bet{fo.bets.filter((b) => b.makes != null).length === 1 ? "" : "s"} riding on it
          </p>
        )}
      </div>
    </div>
  );
}

/** Judging and the result: "Time's up!" first, then the judging, then the stamp. Tells the room once it's played. */
function TvEnd({ room, fo, onDone }: { room: RoomView; fo: Faceoff; onDone: () => void }) {
  const result = room.phase === "result" ? fo.result : null;
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!result) return;
    // This shows once the race's ending has, so its stamp has nearly the rest of the time: a TV that came in late
    // still plays it (most of it) before Next.
    const wait = Math.max(TV_RESULT_MS - ENDING_MS - 400, (fo.endedAt ?? 0) + TV_RESULT_MS - serverNow());
    const id = setTimeout(() => done.current(), wait);
    return () => clearTimeout(id);
  }, [result, fo.endedAt]);

  const namer = who(room, fo.namer);
  if (!result) return <TvJudging room={room} fo={fo} />;
  const winner = who(room, result.winner);
  const watchers = room.players.filter((p) => p.id !== fo.a && p.id !== fo.b);
  return (
    <div className={`${tv.center} ${tv.goIn}`}>
      <div className={`${tv.verdict} ${result.made ? "" : tv.fail}`}>
        <span className={tv.stamp}>{result.made ? "Proved it" : "All talk"}</span>
        <p>
          {namer?.name} {namedLine(result.got, fo.bid?.n ?? 0)}
          {result.made ? "" : `. ${winner?.name} called it!`}
        </p>
      </div>
      <ul className={tv.lines}>
        <li style={{ animationDelay: "0.6s" }}>
          {dot(winner)}
          {winner?.name} <b className={tv.plus}>+{fo.bid?.n}</b>
        </li>
        {watchers.map((p, i) => {
          const bet = result.bets.find((b) => b.playerId === p.id);
          return (
            <li key={p.id} style={{ animationDelay: `${0.8 + i * 0.15}s` }}>
              {dot(p)}
              {p.name}{" "}
              {bet ? (
                <b className={bet.points > 0 ? tv.plus : tv.minus}>{bet.points > 0 ? `+${bet.points}` : `−${-bet.points}`}</b>
              ) : (
                <span className={tv.muted}>no bet</span>
              )}
            </li>
          );
        })}
      </ul>
      <div className={tv.named} style={tint(namer)}>
        <AnswerChips fo={fo} center winning={winningIndex(fo)} />
      </div>
      {result.missed.length > 0 && (
        <p className={tv.missed}>
          Missed: {result.missed.slice(0, 8).join(", ")}
          {result.missed.length > 8 && ` +${result.missed.length - 8}`}
        </p>
      )}
    </div>
  );
}

/** The answer that did it, when they named enough: the last one. */
const winningIndex = (fo: Faceoff) => (fo.result?.early && fo.result.made ? fo.named.length - 1 : -1);

/**
 * The answers as chips: to check (gold, "?"), ruled out (red, ✗), then counted (green, ✓), each newest first; then
 * `slots` empty ones still to name. `newest` pops the latest one in. When they'd run past the space there is, the
 * oldest give way to "+3 more" (empty slots go first).
 */
function AnswerChips({
  fo,
  newest,
  slots = 0,
  center,
  winning = -1,
}: {
  fo: Faceoff;
  newest?: boolean;
  slots?: number;
  center?: boolean;
  /** The answer that did it, picked out. */
  winning?: number;
}) {
  const rank = (i: number) => (fo.marks[i] === null ? 0 : fo.marks[i] === false ? 1 : 2);
  const order = fo.named.map((_, i) => i).sort((x, y) => rank(x) - rank(y) || y - x);
  const total = order.length + slots;
  // Starts with everything, then halves its way to the most that fits (before the TV paints). Not one at a time:
  // React gives up after 50 updates in a row, and there can be far more answers than that to drop.
  const fit = `${fo.named.join("\n")}|${fo.marks.join()}|${slots}`;
  // `lo` are known to fit, and more than `hi` are known not to.
  const all = { fit, lo: 0, hi: total, n: total };
  const [shown, setShown] = useState(all);
  if (shown.fit !== fit) setShown(all);
  const { lo, hi, n } = shown.fit === fit ? shown : all;
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const over = el.scrollHeight > el.clientHeight + 1;
    const low = over ? lo : n;
    const high = over ? Math.max(lo, n - 1) : hi;
    const next = Math.ceil((low + high) / 2);
    if (next !== n) setShown({ fit, lo: low, hi: high, n: next });
  }, [fit, lo, hi, n]);
  const more = order.length - Math.min(n, order.length);
  return (
    <div ref={box} className={`${tv.answerChips} ${center ? tv.answerChipsCenter : ""}`}>
      {order.slice(0, n).map((i) => (
        <span
          key={fo.named[i]}
          className={`${newest && i === fo.named.length - 1 ? tv.chipNew : ""} ${fo.marks[i] === null ? tv.review : fo.marks[i] ? tv.yes : tv.out} ${i === winning ? tv.winning : ""}`}
        >
          {fo.marks[i] === true && "✓ "}
          {fo.marks[i] === false && "✗ "}
          {fo.named[i]}
          {fo.marks[i] === null && " ?"}
        </span>
      ))}
      {more > 0 && <span className={tv.more}>+{more} more</span>}
      {Array.from({ length: Math.max(0, n - order.length) }, (_, i) => (
        <span key={`slot${i}`} className={tv.slot}>
          ·
        </span>
      ))}
    </div>
  );
}

function TvJudging({ room, fo }: { room: RoomView; fo: Faceoff }) {
  const counted = fo.marks.filter((m) => m === true).length;
  const judge = who(room, fo.judge);
  return (
    <div className={`${tv.center} ${tv.goIn}`}>
      <p className={tv.count}>
        {dot(judge)} {judge?.name} is judging
      </p>
      <h2 className={tv.title}>{fo.category.title}</h2>
      <AnswerChips fo={fo} center />
      <p className={tv.tally}>
        <b className={counted >= (fo.bid?.n ?? 0) ? tv.plus : tv.minus}>{counted}</b> counted, needs {fo.bid?.n}
      </p>
    </div>
  );
}

function TvFinal({ room }: { room: RoomView }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1].score === top?.score;
  let place = 0;
  return (
    <div className={tv.center}>
      <h2 className={`${tv.title} ${tv.winner}`}>
        {!top || top.score <= 0 ? "Game over!" : tie ? "It's a tie! 🎉" : `${top.name} wins! 🎉`}
      </h2>
      <ol
        className={`${tv.standings} ${ranked.length > 4 ? tv.standingsWide : ""}`}
        style={{ "--rows": Math.ceil(ranked.length / 2) } as CSSProperties}
      >
        {ranked.map((p, i) => {
          if (i === 0 || p.score !== ranked[i - 1].score) place = i;
          return (
            <li key={p.id} style={{ animationDelay: `${0.3 + i * 0.15}s` }}>
              <span className={tv.place}>{place + 1}</span>
              {dot(p)}
              <span className={tv.name}>
                {p.name}
                <small>{statsLine(p)}</small>
              </span>
              <ReadyScore check={room.ready} id={p.id}>
                <b>{p.score}</b>
              </ReadyScore>
            </li>
          );
        })}
      </ol>
      <TvReady room={room} className={tv.foot} />
    </div>
  );
}
