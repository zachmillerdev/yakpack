// The /tv page: show a room with friends on a TV (or any big screen) that everyone can see, while phones are the
// controllers. Open it on the TV and make a new room there (the games one at a time, picked with the remote's arrows),
// or enter a room's code: then everyone joins from their phones, and the first to join is the host. Slice, Ballpark and
// Dibs rooms: each game makes its own codes, so a code is looked up first (GET /api/rooms/:code) to find which game's
// room it is.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useArrowKeys } from "../lib/useArrowKeys";
import type { MovedMessage } from "../lib/rooms/switch";
import { CODE_ALPHABET, CODE_LENGTH, CODE_PATTERN } from "../games/slice/protocol";
import { HEIGHT, WIDTH, useFit } from "../lib/rooms/tv/TvStage";
import SliceTv from "../games/slice/components/Tv";
import DibsTv from "../games/dibs/components/Tv";
import BallparkTv from "../games/ballpark/components/Tv";
import ui from "../games/ballpark/components/ui.module.css";
import sliceStyles from "../games/slice/Slice.module.css";
import dibsStyles from "../games/dibs/Dibs.module.css";
import ballparkStyles from "../games/ballpark/Ballpark.module.css";
import yak from "./YakPack.module.css";
import { Mountains, PrayerFlags } from "./YakPack";
import Yak from "./Yak";
import s from "./Tv.module.css";

type Game = "slice" | "ballpark" | "dibs";
/** The games with a TV screen, in Yak Pack's order, each shown as its own title is (Ballpark's PARK in amber, say). */
const GAMES: { id: Game; name: string; title: ReactNode; tagline: string; deco: ReactNode }[] = [
  {
    id: "slice",
    name: "Slice",
    title: "Slice",
    tagline: "Grab the biggest slices of the pie.",
    deco: null,
  },
  {
    id: "ballpark",
    name: "Ballpark",
    title: (
      <>
        Ball<span>park</span>
      </>
    ),
    tagline: "The closer you get, the more you score.",
    deco: <span className={`${s.deco} ${s.score}`}>GUESS 1,250</span>,
  },
  {
    id: "dibs",
    name: "Dibs",
    title: (
      <>
        Dib<span>s</span>
      </>
    ),
    tagline: "How many words can you find?",
    deco: (
      <span className={`${s.deco} ${s.tiles}`}>
        <span>C</span>
        <span>A</span>
        <span>T</span>
      </span>
    ),
  },
];

/** Narrower than this (a phone), the games are listed one above the other instead of scaled up one at a time. */
const NARROW = 700;

type View = { kind: "form"; error?: string } | { kind: "show"; code: string; game: Game };

export default function Tv() {
  useDocumentTitle("Yak Pack TV");
  // On a TV, the page scaled up to fill the screen, as a room's screen is (laid out at 960 × 540).
  const fit = useFit();
  const narrow = window.innerWidth < NARROW;
  const [params, setParams] = useSearchParams();
  // The code is kept in the address (?room=), so a reload offers the same room again. It always waits for a tap on
  // Show, as the TV can only play sound after one.
  const [code, setCode] = useState(() => (params.get("room") ?? "").toUpperCase());
  const [view, setView] = useState<View>({ kind: "form" });
  const [creating, setCreating] = useState<Game | null>(null);
  // Entering a code (Already have a room?) rather than picking a game to make a room of. Straight there with a code.
  const [entering, setEntering] = useState(() => !!params.get("room"));
  // The remote's arrows move around the page, starting at the picked game's Create room (or Show, with a code).
  useArrowKeys("[data-arrow-start]");
  const firstLetter = useRef<HTMLButtonElement>(null);
  const showButton = useRef<HTMLButtonElement>(null);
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
  const toggleEntering = () => {
    setEntering((was) => !was);
    setView({ kind: "form" });
  };
  // Opened with the remote: straight to the letters.
  const opened = useRef(false);
  useEffect(() => {
    if (entering && opened.current) firstLetter.current?.focus();
    opened.current = true;
  }, [entering]);

  // The game picked in the slider (and the one the last room played, after leaving it).
  const [index, setIndex] = useState(0);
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
      setIndex(GAMES.indexOf(found));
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
      setIndex(GAMES.findIndex((g) => g.id === game));
    } catch (err) {
      setView({ kind: "form", error: err instanceof Error ? err.message : "Couldn't create a room right now." });
    }
    setCreating(null);
  };

  // Back from a room: to the games (the one just played still picked), to start another.
  const exit = useCallback((reason?: "no_room" | "kicked") => {
    setEntering(false);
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
        setEntering(false);
        setView({ kind: "form", error: "That room switched to a game that isn't on TV." });
        return;
      }
      setCode(moved.code);
      setParams({ room: moved.code }, { replace: true });
      setView({ kind: "show", code: moved.code, game });
      setIndex(GAMES.findIndex((g) => g.id === game));
    },
    [setParams],
  );
  // Turned away: the code's no good any more, so a reload doesn't offer it again.
  const turnedAway = view.kind === "form" && !!view.error;
  useEffect(() => {
    if (turnedAway) setParams({}, { replace: true });
  }, [turnedAway, setParams]);

  const slide = useSlide(index);
  const flip = (by: number) => {
    slide.from(by);
    setIndex((i) => (i + by + GAMES.length) % GAMES.length);
  };
  // The remote's left and right on Create room switch games (rather than moving off it).
  const flipKey = (e: KeyboardEvent) => {
    const by = e.key === "ArrowLeft" || e.keyCode === 37 ? -1 : e.key === "ArrowRight" || e.keyCode === 39 ? 1 : 0;
    if (!by || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    flip(by);
  };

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

  const card = (at: number, place: "feat" | "peek" | "list", ref?: (el: HTMLDivElement | null) => void) => {
    const game = GAMES[at];
    const titleId = `tv-${game.id}-${place}`;
    if (place === "peek") {
      // A faded neighbour: a click moves to it (a remote's arrows do it from Create room), so it's not focusable.
      const by = at === (index + 1) % GAMES.length ? 1 : -1;
      return (
        <div ref={ref} className={`${s.card} ${s.peek} ${s[game.id]}`} aria-hidden="true" onClick={() => flip(by)}>
          <img className={s.icon} src={`/icons/${game.id}.svg`} alt="" />
          <div className={s.cardTitle}>{game.title}</div>
        </div>
      );
    }
    return (
      <div ref={ref} className={`${s.card} ${place === "feat" ? s.feat : ""} ${s[game.id]}`}>
        <span aria-hidden="true">{game.deco}</span>
        <img className={s.icon} src={`/icons/${game.id}.svg`} alt="" />
        <h2 className={s.cardTitle} aria-label={game.name}>
          {game.title}
        </h2>
        {/* (What Create room makes, for a screen reader: the game's name.) */}
        <span id={titleId} hidden>
          {game.name}
        </span>
        <p className={s.tagline}>{game.tagline}</p>
        <button
          className={s.create}
          type="button"
          aria-describedby={titleId}
          disabled={creating != null}
          onClick={() => void create(game.id)}
          data-arrow-start={(!entering && (place === "feat" || at === 0)) || undefined}
          // In the slider, left and right switch games.
          data-keep-arrows={place === "feat" ? "left right" : undefined}
          onKeyDown={place === "feat" ? flipKey : undefined}
        >
          {creating === game.id ? "Starting…" : "Create room"}
        </button>
      </div>
    );
  };

  const before = (index + GAMES.length - 1) % GAMES.length;
  const after = (index + 1) % GAMES.length;
  const zoom = narrow ? undefined : fit * 0.94;
  return (
    <div className={`${yak.page} ${s.screen} ${narrow ? s.narrow : ""}`}>
      <PrayerFlags />
      <div className={s.ridges}>
        <Mountains />
      </div>
      <div className={s.fit}>
        <main className={s.canvas} style={zoom ? { zoom, width: WIDTH, height: HEIGHT } : undefined}>
          <header className={s.head}>
            {/* The name is the way back to Yak Pack (on a TV there's little reason to go back). */}
            <h1 className={s.brand}>
              <Link className={s.home} to="/" title="Back to Yak Pack">
                <Yak className={s.yak} />
                Yak Pack <span className={s.badge}>TV</span>
              </Link>
            </h1>
            <button className={s.pill} type="button" aria-expanded={entering} onClick={toggleEntering}>
              {entering ? "Create a new room" : "Already have a room?"}
            </button>
          </header>

          {entering ? (
            <div
              className={s.codePanel}
              // Letters typed on a keyboard while a letter button is picked go into the code too.
              onKeyDown={(e) => {
                const letter = e.key.toUpperCase();
                if (e.target instanceof HTMLInputElement || e.key.length !== 1 || !CODE_ALPHABET.includes(letter)) return;
                e.preventDefault();
                pick(letter);
              }}
            >
              <form className={s.codeCard} onSubmit={(e) => void show(e)}>
                <h2 className={s.codeTitle}>Show a room on this TV</h2>
                <label className={ui.label} htmlFor="tv-code">
                  Room code
                </label>
                <div className={s.codeRow}>
                  <input
                    id="tv-code"
                    className={`${ui.input} ${ui.code}`}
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
                    // A remote's OK: on to the letters (a TV's keyboard doesn't come up). Enter after typing a code shows it.
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" || (typed && CODE_PATTERN.test(code.trim()))) return;
                      e.preventDefault();
                      firstLetter.current?.focus();
                    }}
                  />
                  <button
                    ref={showButton}
                    className={`${ui.btn} ${ui.primary}`}
                    type="submit"
                    disabled={finding}
                    data-arrow-start={CODE_PATTERN.test(code) || undefined}
                  >
                    {finding ? "Finding…" : "Show"}
                  </button>
                </div>
                <div className={s.letters} role="group" aria-label="Letters">
                  {[...CODE_ALPHABET].map((letter, i) => (
                    <button
                      key={letter}
                      ref={i === 0 ? firstLetter : undefined}
                      className={`${ui.btn} ${s.letter}`}
                      type="button"
                      onClick={() => pick(letter)}
                      data-arrow-start={(i === 0 && !CODE_PATTERN.test(code)) || undefined}
                    >
                      {letter}
                    </button>
                  ))}
                  <button className={`${ui.btn} ${s.letter}`} type="button" aria-label="Delete" onClick={() => pick(null)}>
                    ⌫
                  </button>
                </div>
              </form>
            </div>
          ) : narrow ? (
            <div className={s.list}>{GAMES.map((_, at) => card(at, "list"))}</div>
          ) : (
            <div className={s.carousel} role="group" aria-label="Games">
              <button className={s.arrow} type="button" tabIndex={-1} aria-hidden="true" onClick={() => flip(-1)}>
                ‹
              </button>
              {card(before, "peek", slide.before)}
              {card(index, "feat", slide.feat)}
              {card(after, "peek", slide.after)}
              <button className={s.arrow} type="button" tabIndex={-1} aria-hidden="true" onClick={() => flip(1)}>
                ›
              </button>
            </div>
          )}

          <footer className={s.foot}>
            {!entering && !narrow && (
              <div className={s.dots} aria-hidden="true">
                {GAMES.map((g, at) => (
                  <span key={g.id} className={at === index ? s.on : undefined} />
                ))}
              </div>
            )}
            {view.error && (
              <p className={`${ui.error} ${s.error}`} role="alert">
                {view.error}
              </p>
            )}
            <p className={s.hint}>Everyone plays on their phones and watches here. The first to join becomes the host.</p>
          </footer>
        </main>
      </div>
    </div>
  );
}

/**
 * The slider's movement: when the picked game changes, it slides in from the side it came from and grows into place,
 * and its neighbours drift in after it. (Not where motion is turned down, or in a browser without animations.)
 */
function useSlide(index: number) {
  const els = useRef<{ before: HTMLDivElement | null; feat: HTMLDivElement | null; after: HTMLDivElement | null }>({
    before: null,
    feat: null,
    after: null,
  });
  const by = useRef(0);
  useLayoutEffect(() => {
    const dir = by.current;
    by.current = 0;
    const { feat, before, after } = els.current;
    if (!dir || !feat || typeof feat.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timing = { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };
    feat.animate(
      [
        { transform: `translateX(${dir * 210}px) scale(0.6)`, opacity: 0.4 },
        { transform: "none", opacity: 1 },
      ],
      timing,
    );
    for (const el of [before, after]) {
      el?.animate(
        [
          { transform: `translateX(${dir * 130}px)`, opacity: 0 },
          { transform: "none", opacity: 0.42 },
        ],
        timing,
      );
    }
  }, [index]);
  return {
    /** About to move this way (1 for the next game, -1 for the one before). */
    from: (dir: number) => {
      by.current = dir;
    },
    before: (el: HTMLDivElement | null) => void (els.current.before = el),
    feat: (el: HTMLDivElement | null) => void (els.current.feat = el),
    after: (el: HTMLDivElement | null) => void (els.current.after = el),
  };
}
