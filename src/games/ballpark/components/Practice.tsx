import { useEffect, useMemo, useRef, useState } from "react";
import type { Question } from "../questions";
import { scoreGuess } from "../scoring";
import { pickQuestionIds, resolveQuestion } from "../generated";
import { PICKERS } from "../pickers";
import type { RoundCount } from "../protocol";
import { saveBest } from "../lib/storage";
import QuestionCard from "./QuestionCard";
import RevealPanel, { describeGuess } from "./RevealPanel";
import ui from "./ui.module.css";
import styles from "./Practice.module.css";

interface Props {
  rounds: RoundCount;
  onExit: () => void;
}

interface Played {
  question: Question;
  guess: number;
  /** What was picked, for pick questions. */
  pick?: string;
  points: number;
}

function pick(n: number): Question[] {
  return pickQuestionIds(n).flatMap((id) => resolveQuestion(id) ?? []);
}

/** Solo game: same questions and scoring as multiplayer, no server needed. */
export default function Practice({ rounds, onExit }: Props) {
  const [game, setGame] = useState(0);
  const questions = useMemo(() => pick(rounds), [rounds, game]);
  const [index, setIndex] = useState(0);
  const [played, setPlayed] = useState<Played[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [newBest, setNewBest] = useState(false);

  const done = index >= questions.length;
  const total = played.reduce((s, p) => s + p.points, 0);
  const average = played.length ? Math.round(total / played.length) : 0;

  // Record a personal best once per finished game.
  const savedGame = useRef(-1);
  useEffect(() => {
    if (!done || played.length !== questions.length || savedGame.current === game) return;
    savedGame.current = game;
    setNewBest(saveBest(rounds, average));
  }, [done, played.length, questions.length, rounds, average, game]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index, revealed]);

  if (done) {
    return (
      <section className={ui.panel}>
        <h2 className={ui.panelTitle}>Practice complete</h2>

        <p className={styles.final}>
          <span className={ui.digits}>{total}</span>
          <span className={ui.muted}> / {questions.length * 100}</span>
        </p>
        <p>
          Average <span className={ui.digits}>{average}</span> per question
          {newBest && <span className={styles.best}> · New personal best!</span>}
        </p>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Question</th>
              <th>You said</th>
              <th>Answer</th>
              <th className={styles.num}>Points</th>
            </tr>
          </thead>
          <tbody>
            {played.map((p) => (
              <tr key={p.question.id}>
                <td>{p.question.prompt}</td>
                <td>{describeGuess(p, p.question.unit, p.question.countLabel, p.question.pick)}</td>
                <td>{p.question.answerText}</td>
                <td className={`${styles.num} ${ui.digits}`}>{p.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={ui.row}>
          <button
            className={`${ui.btn} ${ui.primary}`}
            type="button"
            onClick={() => {
              setGame((g) => g + 1);
              setIndex(0);
              setPlayed([]);
              setRevealed(false);
              setNewBest(false);
            }}
          >
            Play again
          </button>
          <button className={ui.btn} type="button" onClick={onExit}>
            Back to Ballpark
          </button>
        </div>
      </section>
    );
  }

  const q = questions[index];
  const current = played[index];

  return (
    <div className={ui.stack}>
      <div className={styles.bar}>
        <span className={ui.muted}>Practice</span>
        <span>
          Score <span className={ui.digits}>{total}</span>
        </span>
        <button className={`${ui.btn} ${styles.quit}`} type="button" onClick={onExit}>
          Quit
        </button>
      </div>
      {!revealed || !current ? (
        <QuestionCard
          key={q.id}
          question={q}
          round={index}
          totalRounds={questions.length}
          lockedGuess={null}
          onGuess={(guess) => {
            setPlayed((p) => [...p, { question: q, guess, points: scoreGuess(guess, q.answer, q.unit) }]);
            setRevealed(true);
          }}
          onPick={(id) => {
            const guess = q.pick && PICKERS[q.pick].value(id, q.answer);
            if (guess == null) return;
            setPlayed((p) => [...p, { question: q, guess, pick: id, points: scoreGuess(guess, q.answer, q.unit) }]);
            setRevealed(true);
          }}
        />
      ) : (
        <RevealPanel
          prompt={q.prompt}
          unit={q.unit}
          countLabel={q.countLabel}
          answer={q.answer}
          answerText={q.answerText}
          explanation={q.explanation}
          source={q.source}
          rows={[{ id: "you", name: "You", guess: current.guess, pick: current.pick, points: current.points, isYou: true }]}
          celebrate={current.points === 100}
          round={index}
          totalRounds={questions.length}
          pickKind={q.pick}
          actions={
            <button
              className={`${ui.btn} ${ui.primary}`}
              type="button"
              autoFocus
              onClick={() => {
                setRevealed(false);
                setIndex((i) => i + 1);
              }}
            >
              {index + 1 < questions.length ? "Next question" : "See your results"}
            </button>
          }
        />
      )}
    </div>
  );
}
