import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { PICKERS, findOption, suggestOptions, type PickKind } from "../pickers";
import ui from "./ui.module.css";
import styles from "./QuestionCard.module.css";

interface Props {
  kind: PickKind;
  onPick: (id: string) => void;
}

/** A text box that suggests options (countries, presidents) as you type. Only real options can be locked in. */
export default function OptionPicker({ kind, onPick }: Props) {
  const picker = PICKERS[kind];
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listId = useId();
  const suggestions = open ? suggestOptions(kind, text) : [];

  const choose = (name: string) => {
    setText(name);
    setOpen(false);
    setError(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const typed = findOption(kind, text);
    const only = suggestOptions(kind, text);
    const option = typed ?? (only.length === 1 ? only[0] : undefined);
    if (!option) {
      setError(text.trim() ? picker.noMatch : "Type a name first.");
      return;
    }
    setError(null);
    onPick(option.id);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!suggestions.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === "Enter" && !findOption(kind, text)) {
      // Enter on a half-typed name picks the highlighted suggestion; Enter again locks it in.
      e.preventDefault();
      choose(suggestions[active].name);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={ui.label} htmlFor="guess">
        {picker.label}
      </label>
      <div className={styles.guessRow}>
        <div className={styles.combo}>
          <input
            id="guess"
            className={`${ui.input} ${styles.country}`}
            role="combobox"
            aria-expanded={suggestions.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={suggestions.length ? `${listId}-${active}` : undefined}
            autoComplete="off"
            autoFocus
            placeholder={picker.placeholder}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setActive(0);
              setOpen(true);
              setError(null);
            }}
            onKeyDown={onKeyDown}
            onBlur={() => setOpen(false)}
          />
          {suggestions.length > 0 && (
            <ul id={listId} className={styles.suggestions} role="listbox">
              {suggestions.map((c, i) => (
                <li
                  key={c.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className={i === active ? styles.activeOption : undefined}
                  // mousedown, not click, so the input doesn't lose focus and close the list first
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(c.name);
                  }}
                  onMouseEnter={() => setActive(i)}
                >
                  {c.name}
                </li>
              ))}
            </ul>
          )}
        </div>
        <button className={`${ui.btn} ${ui.primary}`} type="submit">
          Lock it in
        </button>
      </div>
      {error && (
        <p className={ui.error} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
