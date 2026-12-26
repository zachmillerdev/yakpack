import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type TouchEvent } from "react";
import { PICKERS, findIn, suggestIn, suggestPeople, type PickKind, type PickOption } from "../pickers";
import BusyButton from "./BusyButton";
import ui from "./ui.module.css";
import styles from "./QuestionCard.module.css";

/** A list to pick from, and the words around the box. */
export interface PickList {
  label: string;
  placeholder: string;
  /** What to say when the text doesn't match anything on the list. */
  noMatch: string;
  options: PickOption[];
  /** Sort equally good suggestions alphabetically (good for countries; not for presidents, which are in order). */
  alphabetical?: boolean;
  /** A long list of people, best known first (Offside's players): see suggestPeople. */
  people?: boolean;
}

interface Props {
  /** One of Ballpark's lists, or any other list (Slice has its own). */
  kind?: PickKind;
  list?: PickList;
  onPick: (id: string) => void;
  /** Text on the submit button. */
  submitLabel?: string;
  /** Checked before a pick is sent: return a message to refuse it (like "Already taken"), or null. */
  check?: (id: string) => string | null;
  /** Hide the label above the box (it's still read out by screen readers); the placeholder says what to type. */
  hideLabel?: boolean;
  /** Keep the submit button beside the box, even on a phone. */
  inline?: boolean;
  /** Show a search icon in the box, so it reads as a search (Slice). No dropdown arrow: the list only opens as you type. */
  hints?: boolean;
  /** Extra class for the refusal message under the box (Slice floats it over the page). */
  errorClassName?: string;
  /** Waiting on the server for the last pick: the button can't be pressed, and shows a spinner after a moment. */
  busy?: boolean;
  /** Keep the focus in the box when the button's tapped (and a phone's keyboard open), for the next pick. */
  keepFocus?: boolean;
}

/** A text box that suggests options (countries, presidents) as you type. Only real options can be locked in. */
export default function OptionPicker({
  kind,
  list,
  onPick,
  submitLabel = "Lock it in",
  check,
  hideLabel = false,
  inline = false,
  hints = false,
  errorClassName = "",
  busy = false,
  keepFocus = false,
}: Props) {
  const picker: PickList = list ?? { ...PICKERS[kind!], alphabetical: kind === "country" };
  const findOption = (t: string) => findIn(picker.options, t);
  const suggestOptions = (t: string) =>
    picker.people ? suggestPeople(picker.options, t) : suggestIn(picker.options, t, 6, picker.alphabetical);
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const suggestions = open ? suggestOptions(text) : [];

  const choose = (name: string) => {
    setText(name);
    setOpen(false);
    setError(null);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const typed = findOption(text);
    const only = suggestOptions(text);
    const option = typed ?? (only.length === 1 ? only[0] : undefined);
    if (!option) {
      setError(text.trim() ? picker.noMatch : "Type a name first.");
      return;
    }
    const refused = check?.(option.id);
    if (refused) {
      setError(refused);
      return;
    }
    setError(null);
    setText("");
    onPick(option.id);
  };

  // On a phone, a tap only becomes a mousedown if the finger stays perfectly still: one that moves a little is taken as
  // a scroll, and nothing happens. So a touch picks the option the finger lifts on (the list can't be scrolled:
  // touch-action: none, in QuestionCard.module.css), going by height alone, so one on the list's padding picks the
  // nearest option rather than nothing. It's handled around both the box and the list: phones move a touch near the
  // box onto it (a finger is wide), so a tap on the top of the first option would otherwise reach the box instead.
  // preventDefault stops the mousedown and click that follow, which would otherwise take the focus from the box
  // (closing the list and the keyboard) or land on what's under the closed list.
  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    const list = listRef.current;
    if (!touch || !list) return;
    const box = list.getBoundingClientRect();
    const { clientX: x, clientY: y } = touch;
    if (x < box.left || x > box.right || y < box.top || y > box.bottom) return;
    e.preventDefault();
    const distance = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    };
    const options = [...list.querySelectorAll<HTMLElement>("[role=option]")];
    const nearest = options.reduce<HTMLElement | null>((best, el) => (!best || distance(el) < distance(best) ? el : best), null);
    const picked = nearest && suggestions[Number(nearest.dataset.index)];
    if (picked) choose(picked.name);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!suggestions.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === "Enter" && !findOption(text)) {
      // Enter on a half-typed name picks the highlighted suggestion; Enter again locks it in.
      e.preventDefault();
      choose(suggestions[active].name);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={hideLabel ? ui.srOnly : ui.label} htmlFor="guess">
        {picker.label}
      </label>
      <div className={`${styles.guessRow} ${inline ? styles.inlineRow : ""}`}>
        <div className={styles.combo} onTouchEnd={onTouchEnd}>
          {hints && (
            <svg className={styles.searchIcon} viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4.5 4.5" />
            </svg>
          )}
          <input
            id="guess"
            // iPhones offer contacts above the keyboard even with autoComplete off, but not for a field named like a search box.
            name="search-guess"
            className={`${ui.input} ${styles.country} ${hints ? styles.withHints : ""}`}
            role="combobox"
            aria-expanded={suggestions.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={suggestions.length ? `${listId}-${active}` : undefined}
            autoComplete="off"
            // Names, not words: iPhones would "correct" a half-typed one ("Tay" to "Yay").
            autoCorrect="off"
            spellCheck={false}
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
            <ul
              id={listId}
              className={styles.suggestions}
              role="listbox"
              ref={listRef}
              // A click on the list's padding keeps the box focused and the list open, like one on an option.
              onMouseDown={(e) => e.preventDefault()}
            >
              {suggestions.map((c, i) => (
                <li
                  key={c.id}
                  id={`${listId}-${i}`}
                  data-index={i}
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
        <BusyButton busy={busy} keepFocus={keepFocus}>
          {submitLabel}
        </BusyButton>
      </div>
      {error && (
        <p className={`${ui.error} ${errorClassName}`} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
