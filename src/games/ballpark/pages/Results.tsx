import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { useResultsBack } from "../../../lib/daily/useResultsBack";
import type { BallparkGameResult, GameResult } from "../../../lib/apiTypes";
import { ensureSession } from "../../../lib/session";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { resolveQuestion } from "../generated";
import type { Unit } from "../questions";
import { formatValue } from "../scoring";
import { BallparkShell } from "../Ballpark";
import { describeGuess } from "../components/RevealPanel";
import Medal from "../components/Medal";
import { formatWhen } from "../components/GameRow";
import ui from "../components/ui.module.css";
import styles from "./pages.module.css";

export function LinkIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
      <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/** /games/ballpark/results/:id: one finished game, question by question. Anyone with the link can see it. */
export default function Results() {
  useDocumentTitle("Game summary · Ballpark", "/icons/ballpark.svg");
  const { id = "" } = useParams();
  const [game, setGame] = useState<BallparkGameResult | null>(null);
  const [error, setError] = useState<"not_found" | "failed" | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // With a session, the page can mark which player is you.
    ensureSession()
      .then(() => fetch(`/api/games/${encodeURIComponent(id)}`))
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 404) setError("not_found");
        else if (!res.ok) setError("failed");
        else {
          // The address is shared by every game: a Slice game's id doesn't belong on this page.
          const result = (await res.json()) as GameResult;
          if (result.gameType === "ballpark") setGame(result);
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

  const back = useResultsBack("ballpark", { to: "/ballpark/history", label: "Your games" });
  if (error || !game) {
    return (
      <BallparkShell back={back}>
        <section className={ui.panel}>
          <p className={error ? ui.error : ui.muted}>
            {error === "not_found"
              ? "There's no game at this link."
              : error
                ? "Couldn't load this game. Try again in a moment."
                : "Loading…"}
          </p>
        </section>
      </BallparkShell>
    );
  }

  const name = (player: number) => game.players.find((p) => p.player === player);
  const ranked = game.players.length > 1;

  const winners = game.players.filter((p) => p.place === 1);

  return (
    <BallparkShell back={back}>
      <div className={ui.stack}>
        <section className={styles.summary}>
          <div className={styles.summaryHead}>
            <h2 className={styles.summaryTitle}>Game summary</h2>
            <button className={styles.copy} type="button" onClick={copy} aria-label="Copy link to these results" title="Copy link">
              {copied ? <CheckIcon /> : <LinkIcon />}
              <span className={styles.copyText} aria-live="polite">
                {copied ? "Copied" : ""}
              </span>
            </button>
          </div>
          <p className={styles.meta}>
            {formatWhen(game.finishedAt)} · {game.questions.length} questions ·{" "}
            {game.settings.timer ? `${game.settings.timer}s per question` : "Unlimited time"}
          </p>
          {ranked && (
            <p className={styles.winner}>
              {winners.length > 1 ? "It's a tie!" : winners[0]?.isYou ? "You won!" : `${winners[0]?.name} won!`}
            </p>
          )}
          <ol className={styles.standings}>
            {game.players.map((p) => (
              <li key={p.player} className={p.isYou ? styles.you : undefined}>
                <span className={styles.medalSlot}>
                  {ranked && p.place <= 3 ? <Medal place={p.place as 1 | 2 | 3} size={36} /> : <span className={ui.digits}>{p.place}</span>}
                </span>
                <span className={styles.gameMain}>
                  {p.name}
                  {p.isYou && <span className={styles.tag}>You</span>}
                </span>
                <span className={`${ui.digits} ${styles.gameScore}`}>
                  {p.score}
                  <span className={styles.outOf}>/{game.questions.length * 100}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <h3 className={styles.sectionLabel}>Question by question</h3>

        {game.questions.map((q) => {
          const resolved = resolveQuestion(q.questionId);
          const unit = q.unit as Unit;
          const rows = [...q.guesses].sort((a, b) => b.points - a.points);
          return (
            <section key={q.position} className={styles.questionCard}>
              <span className={ui.label}>Question {q.position + 1}</span>
              <p className={styles.prompt}>{q.prompt}</p>
              <p className={styles.answer}>
                Answer: <strong>{resolved?.answerText ?? formatValue(q.answer, unit, resolved?.countLabel)}</strong>
              </p>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Player</th>
                    <th>Guess</th>
                    <th className={styles.num}>Points</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((g) => {
                    const p = name(g.player);
                    return (
                      <tr key={g.player} className={p?.isYou ? styles.you : undefined}>
                        <td>{p?.name ?? "Someone"}</td>
                        <td>
                          {g.guess == null ? (
                            <span className={ui.muted}>No answer</span>
                          ) : (
                            describeGuess(g, unit, resolved?.countLabel, resolved?.pick)
                          )}
                        </td>
                        <td className={`${styles.num} ${ui.digits}`}>{g.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          );
        })}
      </div>
    </BallparkShell>
  );
}
