// The /tv page: show a room with friends on a TV (or any big screen) that everyone can see, while phones are the
// controllers. Open it on the TV and make a new room there (the games one at a time, picked with the remote's arrows):
// then everyone joins from their phones, and the first to join is the host. Slice, Ballpark, Dibs and Offside.
import { useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useArrowKeys } from "../lib/useArrowKeys";
import type { MovedMessage } from "../lib/rooms/switch";
import { HEIGHT, WIDTH, useFit } from "../lib/rooms/tv/TvStage";
import SliceTv from "../games/slice/components/Tv";
import DibsTv from "../games/dibs/components/Tv";
import BallparkTv from "../games/ballpark/components/Tv";
import OffsideTv from "../games/offside/components/Tv";
import ui from "../games/ballpark/components/ui.module.css";
import sliceStyles from "../games/slice/Slice.module.css";
import dibsStyles from "../games/dibs/Dibs.module.css";
import ballparkStyles from "../games/ballpark/Ballpark.module.css";
import offsideStyles from "../games/offside/Offside.module.css";
import yak from "./YakPack.module.css";
import { Mountains, PrayerFlags } from "./YakPack";
import Yak from "./Yak";
import s from "./Tv.module.css";

type Game = "slice" | "ballpark" | "dibs" | "offside";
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
  {
    id: "offside",
    name: "Offside",
    title: "Offside",
    tagline: "Pick the biggest numbers without going offside.",
    deco: <span className={`${s.deco} ${s.refCard}`}>MAX 3</span>,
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
  // Where the games start (below the flags, the name and the mountains), so they're scaled to fit the space left.
  // (Measured whenever the games are shown, as they're not while a room is.)
  const [fitTop, setFitTop] = useState(0);
  const fitRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const measure = () => setFitTop(el.getBoundingClientRect().top);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  const [view, setView] = useState<View>({ kind: "form" });
  const [creating, setCreating] = useState<Game | null>(null);
  // The remote's arrows move around the page, starting at the picked game's Create room.
  useArrowKeys("[data-arrow-start]");
  // The game picked in the slider (and the one the last room played, after leaving it).
  const [index, setIndex] = useState(0);

  // A new room, made here: nobody's in it yet, and the first to join from a phone is the host.
  const create = async (game: Game) => {
    setCreating(game);
    setView({ kind: "form" });
    try {
      const res = await fetch(`/api/${game}/rooms`, { method: "POST" });
      if (res.status === 429) throw new Error("You've created several rooms in the last minute. Wait a moment and try again.");
      if (!res.ok) throw new Error("Couldn't create a room right now. Try again in a moment.");
      const { code } = (await res.json()) as { code: string };
      setView({ kind: "show", code, game });
      setIndex(GAMES.findIndex((g) => g.id === game));
    } catch (err) {
      setView({ kind: "form", error: err instanceof Error ? err.message : "Couldn't create a room right now." });
    }
    setCreating(null);
  };

  // Back from a room: to the games (the one just played still picked), to start another.
  const exit = useCallback((reason?: "no_room" | "kicked") => {
    setView({
      kind: "form",
      error: reason === "kicked" ? "The host disconnected this TV." : reason === "no_room" ? "That room has closed." : undefined,
    });
  }, []);
  // The host switched the room to another game: show that game's room (usually with the same code).
  const moveTo = useCallback((moved: MovedMessage) => {
    const game = GAMES.find((g) => g.id === moved.game)?.id;
    // (Only a game with a TV screen, unless the TV was away when the host switched.)
    if (!game) {
      setView({ kind: "form", error: "That room switched to a game that isn't on TV." });
      return;
    }
    setView({ kind: "show", code: moved.code, game });
    setIndex(GAMES.findIndex((g) => g.id === game));
  }, []);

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
    ) : view.game === "offside" ? (
      <div className={offsideStyles.page}>
        <OffsideTv key={view.code} code={view.code} onExit={exit} onMoved={moveTo} />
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
          data-arrow-start={place === "feat" || at === 0 || undefined}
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
  // Scaled to fit below the flags, the name and the mountains.
  const zoom = narrow ? undefined : Math.min(fit, (window.innerHeight - fitTop) / HEIGHT) * 0.94;
  return (
    <div className={`${yak.page} ${s.screen} ${narrow ? s.narrow : ""}`}>
      <PrayerFlags />
      {/* Yak Pack's name and the mountains, as on the homepage (not scaled with the games, so they stay put going
          between them). The name is the way back to Yak Pack (on a TV there's little reason to go back). */}
      <header className={yak.hero}>
        <div className={yak.brandBar}>
          <h1 className={yak.brand}>
            <Link className={s.home} to="/" title="Back to Yak Pack">
              <Yak className={yak.brandYak} />
              Yak Pack <span className={s.badge}>TV</span>
            </Link>
          </h1>
          <p className={yak.tagline}>A herd of games for curious minds</p>
        </div>
        <Mountains />
      </header>
      <div className={s.fit} ref={fitRef}>
        <main className={s.canvas} style={zoom ? { zoom, width: WIDTH, height: HEIGHT } : undefined}>
          {narrow ? (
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
            {!narrow && (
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
