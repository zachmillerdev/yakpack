import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { Puzzle } from "../puzzles";
import type { Result, Status } from "../lib/progress";
import { gradeAnswer, GradeError, GRADE_ERROR_MESSAGES, type Grade } from "../lib/grade";
import Sheet from "./Sheet";
import RichText from "./RichText";
import AnswerReveal from "./AnswerReveal";
import styles from "./PuzzleSheet.module.css";

/**
 * answering: typing an answer
 * grading:   waiting for Claude
 * selfGrade: grading wasn't possible, so the player marks their own answer
 * done:      finished (graded, self-marked, or answer revealed)
 */
type Phase = "answering" | "grading" | "selfGrade" | "done";

const STATUS_FROM_VERDICT: Record<Grade["verdict"], Status> = { correct: "right", partial: "partial", incorrect: "wrong" };
const VERDICT_WORD: Record<Status, string> = { right: "Correct.", partial: "Partly correct.", wrong: "Incorrect.", shown: "" };
const STAMP: Record<Exclude<Status, "shown">, string> = { right: "✓", partial: "½", wrong: "✗" };
const PREVIOUS: Record<Status, string> = { right: "✓", partial: "½", wrong: "✗", shown: "revealed" };
const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

interface Props {
  puzzle: Puzzle;
  number: number;
  previous?: Result;
  graderOff: MutableRefObject<boolean>;
  onRecord: (status: Status, hints: number) => void;
  onNext: () => void;
  onSkip: () => void;
}

export default function PuzzleSheet({ puzzle, number, previous, graderOff, onRecord, onNext, onSkip }: Props) {
  const [phase, setPhase] = useState<Phase>("answering");
  const [input, setInput] = useState("");
  const [hintsShown, setHintsShown] = useState(0);
  const [status, setStatus] = useState<Status | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const yoursRef = useRef<HTMLDivElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);

  const revealed = phase === "selfGrade" || phase === "done";
  const answered = input.trim().length > 0;

  // Stop any grading request if the player moves to another puzzle.
  useEffect(() => () => abort.current?.abort(), []);

  // When the answer first appears, scroll so the player's own answer (or Claude's note, or the answer) is at the top.
  const scrolled = useRef(false);
  useEffect(() => {
    if (!revealed || scrolled.current) return;
    scrolled.current = true;
    const target = yoursRef.current ?? feedbackRef.current ?? answerRef.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => target?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" }));
  }, [revealed]);

  const finish = (s: Status) => {
    setStatus(s);
    setPhase("done");
    onRecord(s, hintsShown);
  };

  const showHint = () => setHintsShown((h) => Math.min(h + 1, puzzle.hints.length));

  const submit = async () => {
    if (phase !== "answering") return;
    const answer = input.trim();
    if (!answer) {
      setError("Write your answer first.");
      return;
    }
    setError(null);
    if (graderOff.current) {
      setError(GRADE_ERROR_MESSAGES.unavailable);
      setPhase("selfGrade");
      return;
    }
    setPhase("grading");
    const ctl = new AbortController();
    abort.current = ctl;
    try {
      const grade = await gradeAnswer(puzzle.id, answer, ctl.signal);
      if (abort.current !== ctl) return;
      abort.current = null;
      setFeedback(grade.feedback);
      finish(STATUS_FROM_VERDICT[grade.verdict]);
    } catch (err) {
      if (abort.current !== ctl) return;
      abort.current = null;
      const code = err instanceof GradeError ? err.code : "failed";
      if (code === "cancelled") {
        setPhase("answering");
        return;
      }
      if (code === "unavailable") graderOff.current = true;
      setError(GRADE_ERROR_MESSAGES[code]);
      setPhase("selfGrade");
    }
  };

  // Drop an in-flight grade without treating it as a cancel.
  const stopGrading = () => {
    const ctl = abort.current;
    abort.current = null;
    ctl?.abort();
  };

  const cancelGrading = () => abort.current?.abort();

  const markMyself = () => {
    stopGrading();
    setPhase("selfGrade");
  };

  const showAnswer = () => {
    stopGrading();
    finish("shown");
  };

  // Keyboard: Cmd/Ctrl+Enter submits, H shows a hint, Enter or N goes to the next puzzle once done.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "TEXTAREA" || target.tagName === "INPUT") {
        if (target.id === "answer" && e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          void submit();
        }
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (phase === "answering" && k === "h") showHint();
      else if (phase === "done" && (k === "enter" || k === "n")) {
        e.preventDefault();
        onNext();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return (
    <Sheet>
      {phase === "done" && status && status !== "shown" && (
        <div className={`${styles.stamp} ${styles[status]}`} aria-hidden="true">
          {STAMP[status]}
        </div>
      )}

      <div className={styles.meta}>
        <span className={styles.number}>Q{String(number).padStart(2, "0")}</span>
        <span>{puzzle.category}</span>
        <span className={`${styles.difficulty} ${styles[puzzle.difficulty.toLowerCase()]}`}>{puzzle.difficulty}</span>
        {phase !== "done" && previous && <span>retry · last time {PREVIOUS[previous.status]}</span>}
      </div>

      <h2 className={styles.title}>{puzzle.title}</h2>
      <RichText html={puzzle.question} className={styles.question} />

      {hintsShown > 0 && (
        <div className={styles.hints}>
          {puzzle.hints.slice(0, hintsShown).map((h) => (
            <div key={h} className={styles.hint}>
              {h}
            </div>
          ))}
        </div>
      )}

      {!revealed ? (
        <>
          <label className={styles.label} htmlFor="answer">
            Your answer
          </label>
          <textarea
            id="answer"
            className={styles.field}
            rows={4}
            placeholder="Give your answer and explain how you got there. A few sentences is plenty."
            value={input}
            disabled={phase === "grading"}
            onChange={(e) => {
              setInput(e.target.value);
              if (error) setError(null);
            }}
          />
        </>
      ) : (
        answered && (
          <div ref={yoursRef} className={styles.yours}>
            <span className={styles.label}>Your answer</span>
            <div className={styles.yourText}>{input}</div>
          </div>
        )
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {feedback != null && status && (
        <div ref={feedbackRef} className={`${styles.feedback} ${styles[status]}`}>
          {VERDICT_WORD[status]} {feedback}
        </div>
      )}

      {revealed && (
        <div ref={answerRef} className={styles.answerBox} aria-live="polite">
          <span className={styles.label}>{phase === "done" && feedback == null && status ? `${VERDICT_WORD[status]} ` : ""}Answer</span>
          <p className={styles.answerText}>{puzzle.answer}</p>
        </div>
      )}

      <div className={styles.actions}>
        {phase === "answering" && (
          <>
            <button className={`${styles.btn} ${styles.primary}`} type="button" onClick={() => void submit()}>
              Submit answer
            </button>
            <button
              className={styles.btn}
              type="button"
              disabled={hintsShown >= puzzle.hints.length}
              onClick={showHint}
            >
              {hintsShown >= puzzle.hints.length ? "No more hints" : "Show a hint"}
            </button>
            <button className={styles.btn} type="button" onClick={showAnswer}>
              Show answer
            </button>
            <button className={styles.btn} type="button" onClick={onSkip}>
              Skip
            </button>
            <span className={styles.kbd}>{IS_MAC ? "⌘" : "Ctrl"}+Enter: submit</span>
          </>
        )}
        {phase === "grading" && (
          <>
            <span className={styles.grading} role="status">
              <span className={styles.dot} />
              Claude is grading your answer…
            </span>
            <button className={styles.btn} type="button" onClick={cancelGrading}>
              Cancel
            </button>
            <button className={styles.link} type="button" onClick={markMyself}>
              Mark it myself
            </button>
          </>
        )}
        {phase === "selfGrade" && (
          <>
            <span className={`${styles.label} ${styles.inline}`}>Mark your answer</span>
            <button className={`${styles.btn} ${styles.good}`} type="button" onClick={() => finish("right")}>
              Correct
            </button>
            <button className={styles.btn} type="button" onClick={() => finish("partial")}>
              Partly correct
            </button>
            <button className={`${styles.btn} ${styles.bad}`} type="button" onClick={() => finish("wrong")}>
              Incorrect
            </button>
          </>
        )}
        {phase === "done" && (
          <>
            <button className={`${styles.btn} ${styles.primary}`} type="button" onClick={onNext}>
              Next puzzle →
            </button>
            <span className={styles.kbd}>Enter: next</span>
          </>
        )}
      </div>

      {revealed && <AnswerReveal puzzle={puzzle} />}
    </Sheet>
  );
}
