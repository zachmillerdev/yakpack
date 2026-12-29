import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { useBackToDaily } from "../../../lib/daily/useBackToDaily";
import type { GameResult, SliceGameResult } from "../../../lib/apiTypes";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import Medal from "../../../lib/ui/Medal";
import { formatWhen } from "../../../lib/ui/GameRow";
import { CheckIcon, LinkIcon } from "../../../lib/ui/icons";
import ui from "../../../lib/ui/ui.module.css";
import pages from "../../../lib/ui/pages.module.css";
import Pie, { AnswerList } from "../components/Pie";
import styles from "../components/Slice.module.css";
import { PLAYER_COLORS, type PublicPlayer } from "../protocol";
import { SliceShell } from "../Slice";

/** The mode, at the start of the summary's top line (a Daily pie doesn't say). */
const MODE_LABEL: Partial<Record<SliceGameResult["settings"]["mode"], string>> = {
  turns: "Take turns · ",
  race: "Race · ",
};

/** How long players had: per category in a race, per turn otherwise. */
function clock(settings: SliceGameResult["settings"]): string {
  if (settings.mode === "race") return `${formatSeconds(settings.raceTimer ?? 0)} per category`;
  return settings.timer ? `${settings.timer}s per turn` : "Unlimited time";
}

/** 45s, 90s, 2m. */
const formatSeconds = (s: number) => (s >= 120 && s % 60 === 0 ? `${s / 60}m` : `${s}s`);

/** /games/slice/results/:id: one finished game, category by category. Anyone with the link can see it. */
export default function Results() {
  useDocumentTitle("Game summary · Slice", "/icons/slice.svg");
  const { id = "" } = useParams();
  const [game, setGame] = useState<SliceGameResult | null>(null);
  const [error, setError] = useState<"not_found" | "failed" | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // With a session, the page can mark which player is you (without one, you weren't in the game).
    fetch(`/api/games/${encodeURIComponent(id)}`)
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 404) setError("not_found");
        else if (!res.ok) setError("failed");
        else {
          const result = (await res.json()) as GameResult;
          if (result.gameType === "slice") setGame(result);
          else setError("not_found");
        }
      })
      .catch(() => !cancelled && setError("failed"));
    return () => {
      cancelled = true;
    };
  }, [id]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const back = useBackToDaily("slice", { to: "/slice/history", label: "Your games" });
  if (error || !game) {
    return (
      <SliceShell back={back}>
        <section className={ui.panel}>
          <p className={error ? ui.error : ui.muted}>
            {error === "not_found"
              ? "There's no game at this link."
              : error
                ? "Couldn't load this game. Try again in a moment."
                : "Loading…"}
          </p>
        </section>
      </SliceShell>
    );
  }

  // The pie and answer list identify players by id; here, names are the ids (names are unique within a room).
  const players: PublicPlayer[] = Object.entries(game.colors).map(([name, color]) => ({
    id: name,
    name,
    color,
    isHost: false,
    connected: true,
    score: 0,
  }));
  const colorOf = (name: string) => PLAYER_COLORS[(game.colors[name] ?? 0) % PLAYER_COLORS.length];
  const ranked = game.players.length > 1;
  const winners = game.players.filter((p) => p.place === 1);
  const count = game.categories.length;

  return (
    <SliceShell back={back}>
      <div className={styles.panels}>
        <section className={pages.summary}>
          <div className={pages.summaryHead}>
            <h2 className={pages.summaryTitle}>Game summary</h2>
            <button className={pages.copy} type="button" onClick={copy} aria-label="Copy link to these results" title="Copy link">
              {copied ? <CheckIcon /> : <LinkIcon />}
              <span className={pages.copyText} aria-live="polite">
                {copied ? "Copied" : ""}
              </span>
            </button>
          </div>
          <p className={pages.meta}>
            {formatWhen(game.finishedAt)} · {MODE_LABEL[game.settings.mode] ?? ""}
            {count} {count === 1 ? "category" : "categories"} · {clock(game.settings)}
            {game.settings.lives ? ` · ${game.settings.lives} ${game.settings.lives === 1 ? "life" : "lives"}` : ""}
          </p>
          {ranked && (
            <p className={pages.winner}>
              {winners.length > 1 ? "It's a tie!" : winners[0]?.isYou ? "You won!" : `${winners[0]?.name} won!`}
            </p>
          )}
          <ol className={pages.standings}>
            {game.players.map((p) => (
              <li key={p.player} className={p.isYou ? pages.you : undefined}>
                <span className={pages.medalSlot}>
                  {ranked && p.place <= 3 ? <Medal place={p.place as 1 | 2 | 3} size={36} /> : <span className={ui.digits}>{p.place}</span>}
                </span>
                <span className={styles.dot} style={{ background: colorOf(p.name) }} aria-hidden="true" />
                <span className={pages.gameMain}>
                  {p.name}
                  {/* (Signed out, your name in a Daily is "You".) */}
                  {p.isYou && p.name !== "You" && <span className={pages.tag}>You</span>}
                </span>
                <span className={`${ui.digits} ${pages.gameScore}`}>
                  {p.score}
                  <span className={pages.outOf}>/{count * 100}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <h3 className={pages.sectionLabel}>Category by category</h3>

        {game.categories.map((c, i) => (
          <section key={`${c.id}-${i}`} className={ui.panel}>
            <span className={ui.label}>Category {i + 1}</span>
            <h4 className={styles.categoryTitle}>{c.title}</h4>
            <div className={styles.pieGrid}>
              <Pie answers={c.answers.map(toPublic)} remaining={0} players={players} revealed />
              <AnswerList answers={c.answers.map(toPublic)} remaining={0} players={players} revealed />
            </div>
            <div className={styles.roundScores}>
              <span className={ui.label}>Points this category</span>
              <ul>
                {roundScores(
                  c,
                  game.players.map((p) => p.name),
                ).map(({ name, points }) => (
                  <li key={name}>
                    <span className={styles.dot} style={{ background: colorOf(name) }} aria-hidden="true" />
                    <span>{name}</span>
                    <span className={`${ui.digits} ${points ? styles.plus : styles.zero}`}>{points ? `+${points}` : "0"}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className={styles.source}>
              {c.measure && `${c.measure} · `}Source:{" "}
              <a href={c.source.url} target="_blank" rel="noreferrer">
                {c.source.label}
              </a>
            </p>
          </section>
        ))}
      </div>
    </SliceShell>
  );
}

/**
 * What each player scored in one category: everyone in the final standings (0 if they found nothing), plus anyone
 * else who found an answer. Most points first.
 */
function roundScores(c: SliceGameResult["categories"][number], names: string[]): { name: string; points: number }[] {
  const points = new Map(names.map((n) => [n, 0]));
  for (const a of c.answers) if (a.foundBy) points.set(a.foundBy, (points.get(a.foundBy) ?? 0) + a.points);
  return [...points].map(([name, p]) => ({ name, points: p })).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
}

const toPublic = (a: SliceGameResult["categories"][number]["answers"][number]) => ({
  id: a.id,
  label: a.label,
  valueText: a.valueText,
  points: a.points,
  foundBy: a.foundBy ?? undefined,
});
