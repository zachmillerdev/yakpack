import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { findCountry, suggestCountries } from "../countryQuestions";
import ui from "./ui.module.css";
import styles from "./QuestionCard.module.css";

interface Props {
  onPick: (code: string) => void;
}

/** A text box that suggests countries as you type. Only real countries can be locked in. */
export default function CountryPicker({ onPick }: Props) {
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listId = useId();
  const suggestions = open ? suggestCountries(text) : [];

  const choose = (name: string) => {
    setText(name);
    setOpen(false);
    setError(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const country = findCountry(text) ?? (suggestions.length === 1 ? suggestions[0] : undefined);
    if (!country) {
      setError(text.trim() ? "Pick a country from the list." : "Type a country name.");
      return;
    }
    setError(null);
    onPick(country.code);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!suggestions.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === "Enter" && !findCountry(text)) {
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
        Your country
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
            placeholder="Start typing a country"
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
                  key={c.code}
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
