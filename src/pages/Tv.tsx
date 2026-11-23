// The /tv page: show a room with friends on a TV (or any big screen) that everyone can see, while phones are the
// controllers. Open it on the TV and enter a room's code, or make a new room there: then everyone joins from their
// phones, and the first to join is the host. Slice, Ballpark and Dibs rooms: each game makes its own codes, so a code is
// looked up first (GET /api/rooms/:code) to find which game's room it is.
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useArrowKeys } from "../lib/useArrowKeys";
import type { MovedMessage } from "../lib/rooms/switch";
import { CODE_ALPHABET, CODE_LENGTH, CODE_PATTERN } from "../games/slice/protocol";
import { SliceShell } from "../games/slice/Slice";
import { useFit } from "../lib/rooms/tv/TvStage";
import SliceTv from "../games/slice/components/Tv";
import DibsTv from "../games/dibs/components/Tv";
import BallparkTv from "../games/ballpark/components/Tv";
import ui from "../games/ballpark/components/ui.module.css";
import styles from "../games/slice/components/Slice.module.css";
import sliceStyles from "../games/slice/Slice.module.css";
import dibsStyles from "../games/dibs/Dibs.module.css";
import ballparkStyles from "../games/ballpark/Ballpark.module.css";
import tvStyles from "./Tv.module.css";

type Game = "slice" | "ballpark" | "dibs";
/** The games with a TV screen, in Yak Pack's order. */
const GAMES: { id: Game; name: string }[] = [
  { id: "slice", name: "Slice" },
  { id: "ballpark", name: "Ballpark" },
  { id: "dibs", name: "Dibs" },
];

type View = { kind: "form"; error?: string } | { kind: "show"; code: string; game: Game };

export default function Tv() {
  useDocumentTitle("TV · Yak Pack", "/icons/slice.svg");
  // The remote's arrows move around the page, starting at the first game to create a room of.
  useArrowKeys("[data-arrow-start]");
  // On a TV, the page scaled up to fill the screen, as a room's screen is (laid out as it is, it's a small box at the top).
  const fit = useFit();
  const [params, setParams] = useSearchParams();
  // The code is kept in the address (?room=), so a reload offers the same room again. It always waits for a tap on
  // Show, as the TV can only play sound after one.
  const [code, setCode] = useState(() => (params.get("room") ?? "").toUpperCase());
  const [view, setView] = useState<View>({ kind: "form" });
  const [creating, setCreating] = useState<Game | null>(null);
  // Letters to pick the code from with a remote (a TV's keyboard doesn't come up for the box): shown on OK in the box.
  const [picking, setPicking] = useState(false);
  const firstLetter = useRef<HTMLButtonElement>(null);
  const showButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (picking) firstLetter.current?.focus();
  }, [picking]);
  // Whether the code in the box was typed there since it was picked (on a keyboard): then OK shows the room.
  const [typed, setTyped] = useState(false);
  const pick = (letter: string | null) => {
    // A letter after a whole code (the last room's, say) starts a new one.
    const next = letter == null ? code.slice(0, -1) : code.length >= CODE_LENGTH ? letter : code + letter;
    setCode(next);
    setView({ kind: "form" });
    // A whole code: on to Show.
    if (next.length === CODE_LENGTH) showButton.current?.focus();
  };

  // Looking up which game's room the code is, before showing it (this page stays put until there's a room to show).
  const [finding, setFinding] = useState(false);
  const show = async (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!CODE_PATTERN.test(c)) {
      setView({ kind: "form", error: "Room codes are 4 letters, like KQTR." });
      return;
    }
    setFinding(true);
    setView({ kind: "form" });
    try {
      const res = await fetch(`/api/rooms/${c}`);
      if (res.status === 404) throw new Error("There's no room with that code.");
      if (!res.ok) throw new Error("Couldn't find the room right now. Try again in a moment.");
      const { game } = (await res.json()) as { game: string };
      const found = GAMES.find((g) => g.id === game);
      if (!found) throw new Error("That room is playing a game that isn't on TV.");
      setParams({ room: c }, { replace: true });
      setView({ kind: "show", code: c, game: found.id });
    } catch (err) {
      setView({ kind: "form", error: err instanceof Error ? err.message : "Couldn't find the room right now." });
    }
    setFinding(false);
  };

  // A new room, made here: nobody's in it yet, and the first to join from a phone is the host.
  const create = async (game: Game) => {
    setCreating(game);
    setView({ kind: "form" });
    try {
      const res = await fetch(`/api/${game}/rooms`, { method: "POST" });
      if (res.status === 429) throw new Error("You've created several rooms in the last minute. Wait a moment and try again.");
      if (!res.ok) throw new Error("Couldn't create a room right now. Try again in a moment.");
      const { code: newCode } = (await res.json()) as { code: string };
      setCode(newCode);
      setParams({ room: newCode }, { replace: true });
      setView({ kind: "show", code: newCode, game });
    } catch (err) {
      setView({ kind: "form", error: err instanceof Error ? err.message : "Couldn't create a room right now." });
    }
    setCreating(null);
  };

  const exit = useCallback((reason?: "no_room" | "kicked") => {
    setView({
      kind: "form",
      error: reason === "kicked" ? "The host disconnected this TV." : reason === "no_room" ? "There's no room with that code." : undefined,
    });
  }, []);
  // The host switched the room to another game: show that game's room (usually with the same code).
  const moveTo = useCallback(
    (moved: MovedMessage) => {
      const game = GAMES.find((g) => g.id === moved.game)?.id;
      // (Only a game with a TV screen, unless the TV was away when the host switched.)
      if (!game) {
        setView({ kind: "form", error: "That room switched to a game that isn't on TV." });
        return;
      }
      setCode(moved.code);
      setParams({ room: moved.code }, { replace: true });
      setView({ kind: "show", code: moved.code, game });
    },
    [setParams],
  );
  // Turned away: the code's no good any more, so a reload doesn't offer it again.
  const turnedAway = view.kind === "form" && !!view.error;
  useEffect(() => {
    if (turnedAway) setParams({}, { replace: true });
  }, [turnedAway, setParams]);

  if (view.kind === "show") {
    return view.game === "slice" ? (
      <div className={sliceStyles.page}>
        <SliceTv key={view.code} code={view.code} onExit={exit} onMoved={moveTo} />
      </div>
    ) : view.game === "ballpark" ? (
      <div className={ballparkStyles.page}>
        <BallparkTv key={view.code} code={view.code} onExit={exit} onMoved={moveTo} />
      </div>
    ) : (
      <div className={dibsStyles.page}>
        <DibsTv key={view.code} code={view.code} onExit={exit} onMoved={moveTo} />
      </div>
    );
  }

  return (
    // (In Slice's look, but not Slice's: the game is picked here or comes with the room, so no How to play.)
    <SliceShell howToPlay={false} zoom={fit > 1 ? fit * 0.95 : undefined}>
      <section className={ui.panel}>
        <p className={`${ui.muted} ${tvStyles.intro}`}>Everyone plays on their phones and watches here.</p>
        {/* Two ways to start: show a room that's already been made, or make one here. */}
        <div className={tvStyles.ways}>
          <form className={tvStyles.way} onSubmit={(e) => void show(e)}>
            <h2 className={`${ui.panelTitle} ${styles.plainTitle} ${tvStyles.wayTitle}`}>Show a room on this TV</h2>
            <label className={`${ui.label} ${styles.plainLabel}`} htmlFor="tv-code">
              Room code
            </label>
            <div className={tvStyles.codeRow}>
              <input
                id="tv-code"
                className={`${ui.input} ${ui.code} ${styles.full}`}
                maxLength={4}
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="ABCD"
                value={code}
                onFocus={() => setTyped(false)}
                onChange={(e) => {
                  setTyped(true);
                  setCode(e.target.value.toUpperCase());
                  setView({ kind: "form" });
                }}
                // A remote's OK: letters to pick the code from (a TV's keyboard doesn't come up). Enter after typing one shows it.
                onKeyDown={(e) => {
                  // (A remote's OK on a code that's already there, like the last room's, is to change it.)
                  if (e.key !== "Enter" || (typed && CODE_PATTERN.test(code.trim()))) return;
                  e.preventDefault();
                  setPicking(true);
                  firstLetter.current?.focus();
                }}
              />
              <button ref={showButton} className={`${ui.btn} ${ui.primary}`} type="submit" disabled={finding}>
                {finding ? "Finding…" : "Show"}
              </button>
            </div>
            {picking && (
              <div className={tvStyles.letters} role="group" aria-label="Letters">
                {[...CODE_ALPHABET].map((letter, i) => (
                  <button
                    key={letter}
                    ref={i === 0 ? firstLetter : undefined}
                    className={`${ui.btn} ${tvStyles.letter}`}
                    type="button"
                    onClick={() => pick(letter)}
                  >
                    {letter}
                  </button>
                ))}
                <button className={`${ui.btn} ${tvStyles.letter}`} type="button" aria-label="Delete" onClick={() => pick(null)}>
                  ⌫
                </button>
              </div>
            )}
          </form>
          <p className={tvStyles.or}>or</p>
          <div className={tvStyles.way}>
            <h2 className={`${ui.panelTitle} ${styles.plainTitle} ${tvStyles.wayTitle}`}>Create a new room</h2>
            <div className={tvStyles.games}>
              {GAMES.map((g) => (
                <button
                  key={g.id}
                  className={ui.btn}
                  type="button"
                  disabled={creating != null}
                  onClick={() => void create(g.id)}
                  data-arrow-start={g.id === GAMES[0].id || undefined}
                >
                  <img src={`/icons/${g.id}.svg`} alt="" />
                  {creating === g.id ? "Starting…" : g.name}
                </button>
              ))}
            </div>
            <p className={`${ui.muted} ${tvStyles.hint}`}>The first to join becomes the host.</p>
          </div>
        </div>
        {view.error && (
          <p className={`${ui.error} ${styles.homeError}`} role="alert">
            {view.error}
          </p>
        )}
      </section>
    </SliceShell>
  );
}
