import { useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import type { PublicQuestion } from "../protocol";
import { formatValue, guessWithScale, hasTypedScale, SCALES, unitAdornment, withCommas, type Scale } from "../scoring";
import { PICKERS, optionName } from "../pickers";
import OptionPicker from "../../../lib/ui/OptionPicker";
import BusyButton from "../../../lib/ui/BusyButton";
import TimerBar from "../../../lib/ui/TimerBar";
import { WaitingField } from "./AtBatField";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./QuestionCard.module.css";

interface Props {
  question: PublicQuestion;
  round: number;
  totalRounds: number;
  /** Your locked-in guess, if any. Once set, the input is replaced by it. */
  lockedGuess: number | null;
  onGuess: (value: number) => void;
  /** Your locked-in pick, for pick questions. */
  lockedPick?: string | null;
  /** Called with the picked option's id, for pick questions. */
  onPick?: (code: string) => void;
  /** Extra things for the header line, like a countdown. */
  aside?: ReactNode;
  /** When there's a time limit: shows a bar that runs down. */
  timer?: { deadline: number; totalSeconds: number } | null;
  /** Extra things under the guess box, like who has answered. */
  children?: ReactNode;
  /** Waiting on the server for the lock-in: the button can't be pressed, and shows a spinner after a moment. */
  busy?: boolean;
}

export default function QuestionCard(props: Props) {
  const { question, round, totalRounds, lockedGuess, onGuess, lockedPick, onPick, aside, timer, children, busy = false } = props;
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [scale, setScale] = useState<Scale | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const { prefix, suffix } = unitAdornment(question);
  const scales = !!question.scales;
  const value = guessWithScale(text, scales ? scale : null);
  // The pressed scale button reads as part of the guess, in the box: "$500 thousand".
  const scaleWord = scales && scale && text.trim() && !hasTypedScale(text) ? scale : null;
  // Years and places ("2008", "3rd") don't get commas.
  const commas = question.unit !== "year" && question.unit !== "ordinal";
  // Where the cursor goes after commas are added or moved.
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (caret.current == null) return;
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [text]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (value == null) {
      // Phones' number pads have no letters, so "3 million" is only an example where it can be typed.
      setError(scales && !finePointer() ? "Type a number, like 12, 1.5 or 2,500." : "Type a number, like 12, 1.5, 2,500 or 3 million.");
      return;
    }
    setError(null);
    // Close the phone keyboard now, rather than leaving it to close whenever the box disappears.
    (document.activeElement as HTMLElement | null)?.blur();
    onGuess(value);
  };

  return (
    <section className={ui.panel}>
      {/* The field, waiting for your at-bat: the reveal's ball flies across it. */}
      <WaitingField className={styles.strip} />
      <div className={styles.meta}>
        <span>
          Question <b>{round + 1}</b> of {totalRounds}
        </span>
        {aside}
      </div>
      {timer && <TimerBar deadline={timer.deadline} totalSeconds={timer.totalSeconds} />}
      <h2 className={styles.prompt}>{question.prompt}</h2>

      {question.pick ? (
        lockedGuess == null ? (
          <OptionPicker key={question.id} list={PICKERS[question.pick]} busy={busy} onPick={(id) => onPick?.(id)} />
        ) : (
          <p className={styles.locked}>
            Locked in: <span className={ui.digits}>{(lockedPick && optionName(question.pick, lockedPick)) ?? "your answer"}</span>
          </p>
        )
      ) : lockedGuess == null ? (
        <form className={styles.form} onSubmit={submit}>
          {/* Read out by screen readers; the box's hint says it on screen. */}
          <label className={ui.srOnly} htmlFor="guess">
            Your guess
          </label>
          {/* One wide box with the number centred in it and the unit beside the number; a tap anywhere in it types. */}
          <div
            className={styles.box}
            // About how wide the guess and its units are, in the guess's font size, so a long one can shrink to fit.
            style={{ "--fit": text.length * 0.62 + [prefix, scaleWord, suffix].join(" ").length * 0.36 + 0.5 } as CSSProperties}
            onMouseDown={(e) => {
              if (e.target === input.current) return;
              e.preventDefault();
              input.current?.focus();
            }}
          >
            {prefix && <span className={styles.adorn}>{prefix}</span>}
            <input
              ref={input}
              id="guess"
              className={styles.guess}
              // Sizes the box to what's typed where `field-sizing` isn't supported (QuestionCard.module.css).
              style={{ "--chars": (text || "Your guess").length } as CSSProperties}
              inputMode="decimal"
              autoComplete="off"
              autoFocus
              placeholder="Your guess"
              value={text}
              onChange={(e) => {
                const typed = e.target.value;
                if (commas) {
                  const next = withCommas(typed, e.target.selectionStart ?? typed.length);
                  caret.current = next.caret;
                  setText(next.text);
                } else setText(typed);
                setError(null);
              }}
            />
            {scaleWord && <span className={styles.adorn}>{scaleWord}</span>}
            {suffix && <span className={styles.adorn}>{suffix}</span>}
          </div>
          {scales && (
            <div className={styles.scaleRow}>
              <div className={`${ui.seg} ${styles.scales}`} role="group" aria-label="Multiply by">
                {SCALES.map(([name]) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={scale === name}
                    // Keep focus (and the phone keyboard) on the guess box.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setScale(scale === name ? null : name);
                      setError(null);
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <BusyButton className={`${ui.btn} ${ui.primary} ${styles.lock}`} busy={busy}>
            Lock it in
          </BusyButton>
          {error && (
            <p className={ui.error} role="alert">
              {error}
            </p>
          )}
        </form>
      ) : (
        <p className={styles.locked}>
          Locked in: <span className={ui.digits}>{formatValue(lockedGuess, question.unit, question.countLabel)}</span>
        </p>
      )}
      {children}
    </section>
  );
}

/** A mouse or trackpad (not a touch screen), matching where the scale buttons are hidden in the CSS. */
function finePointer(): boolean {
  return typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches;
}
