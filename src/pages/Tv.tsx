// The /tv page: show a room with friends on a TV (or any big screen) that everyone can see, while phones are the
// controllers. Open it on the TV and make a new room there (every game on one screen: pick one with the remote's
// arrows, or the mouse, and press it): then everyone joins from their phones, and the first to join is the host. Slice, Ballpark, Dibs, Betcha, Wildcard and Offside.
import { useCallback, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useArrowKeys } from "../lib/useArrowKeys";
import type { MovedMessage } from "../lib/rooms/switch";
import { WIDTH, useFit } from "../lib/rooms/tv/TvStage";
import SliceTv from "../games/slice/components/Tv";
import DibsTv from "../games/dibs/components/Tv";
import BallparkTv from "../games/ballpark/components/Tv";
import OffsideTv from "../games/offside/components/Tv";
import WildcardTv from "../games/wildcard/components/Tv";
import BetchaTv from "../games/betcha/components/Tv";
import ui from "../games/ballpark/components/ui.module.css";
import sliceStyles from "../games/slice/Slice.module.css";
import dibsStyles from "../games/dibs/Dibs.module.css";
import ballparkStyles from "../games/ballpark/Ballpark.module.css";
import offsideStyles from "../games/offside/Offside.module.css";
import wildcardStyles from "../games/wildcard/Wildcard.module.css";
import betchaStyles from "../games/betcha/Betcha.module.css";
import yak from "./YakPack.module.css";
import { Mountains, PrayerFlags } from "./YakPack";
import Yak from "./Yak";
import s from "./Tv.module.css";

type Game = "slice" | "ballpark" | "dibs" | "betcha" | "wildcard" | "offside";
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
    id: "betcha",
    name: "Betcha",
    title: (
      <>
        Bet<span>cha</span>
      </>
    ),
    tagline: "Bid on how many you can name. Then prove it.",
    deco: <span className={`${s.deco} ${s.betTicket}`}>9</span>,
  },
  {
    id: "wildcard",
    name: "Wildcard",
    title: (
      <>
        Wild<span>card</span>
      </>
    ),
    tagline: "Name the rarest animal you can.",
    deco: <span className={`${s.deco} ${s.wildCard}`}>+100</span>,
  },
  {
    id: "offside",
    name: "Offside",
    title: "Offside",
    tagline: "Pick the biggest numbers without going offside.",
    deco: <span className={`${s.deco} ${s.refCard}`}>MAX 3</span>,
  },
];

/** Narrower than this (a phone), the games are listed one above the other instead of scaled up to fill a TV. */
const NARROW = 700;
/** On a TV, the games are laid out this tall (and as wide as a room's screen), then scaled to fill the space below
 * the name: shorter than a room's screen, so the cards come out bigger. */
const GAMES_HEIGHT = 420;
/** Up to this many games sit in one row on a TV; more take two rows of smaller cards. */
const ONE_ROW = 6;

type View = { kind: "form"; error?: string } | { kind: "show"; code: string; game: Game };
type Showing = Extract<View, { kind: "show" }>;

/** The room this tab's showing, so a reload goes back to it (in this tab only: the address never has the code). */
const SHOWING_KEY = "tv:showing";

function loadShowing(): View {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SHOWING_KEY) ?? "null") as Partial<Showing> | null;
    if (saved && typeof saved.code === "string" && GAMES.some((g) => g.id === saved.game))
      return { kind: "show", code: saved.code, game: saved.game! };
  } catch {
    // Blocked or broken storage: start on the games.
  }
  return { kind: "form" };
}

function saveShowing(view: View): void {
  try {
    if (view.kind === "show") sessionStorage.setItem(SHOWING_KEY, JSON.stringify({ code: view.code, game: view.game }));
    else sessionStorage.removeItem(SHOWING_KEY);
  } catch {
    // A reload goes back to the games, that's all.
  }
}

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
  const [view, setShownView] = useState<View>(loadShowing);
  const setView = useCallback((next: View) => {
    saveShowing(next);
    setShownView(next);
  }, []);
  const [creating, setCreating] = useState<Game | null>(null);
  // The remote's arrows move between the games, starting at the one the last room played (or the first).
  useArrowKeys("[data-arrow-start]");
  const [last, setLast] = useState(() => Math.max(0, view.kind === "show" ? GAMES.findIndex((g) => g.id === view.game) : 0));

  // A new room, made here: nobody's in it yet, and the first to join from a phone is the host.
  const create = async (game: Game) => {
    if (creating) return;
    setCreating(game);
    setView({ kind: "form" });
    try {
      const res = await fetch(`/api/${game}/rooms`, { method: "POST" });
      if (res.status === 429) throw new Error("You've created several rooms in the last minute. Wait a moment and try again.");
      if (!res.ok) throw new Error("Couldn't create a room right now. Try again in a moment.");
      const { code } = (await res.json()) as { code: string };
      setView({ kind: "show", code, game });
      setLast(GAMES.findIndex((g) => g.id === game));
    } catch (err) {
      setView({ kind: "form", error: err instanceof Error ? err.message : "Couldn't create a room right now." });
    }
    setCreating(null);
  };

  // Back from a room: to the games (the one just played still picked), to start another.
  const exit = useCallback(
    (reason?: "no_room" | "kicked") => {
      setView({
        kind: "form",
        error: reason === "kicked" ? "The host disconnected this TV." : reason === "no_room" ? "That room has closed." : undefined,
      });
    },
    [setView],
  );
  // The host switched the room to another game: show that game's room (usually with the same code).
  const moveTo = useCallback(
    (moved: MovedMessage) => {
      const game = GAMES.find((g) => g.id === moved.game)?.id;
      // (Only a game with a TV screen, unless the TV was away when the host switched.)
      if (!game) {
        setView({ kind: "form", error: "That room switched to a game that isn't on TV." });
        return;
      }
      setView({ kind: "show", code: moved.code, game });
      setLast(GAMES.findIndex((g) => g.id === game));
    },
    [setView],
  );

  if (view.kind === "show") {
    return view.game === "slice" ? (
      <div className={sliceStyles.page}>
        <SliceTv key={view.code} code={view.code} onExit={exit} onMoved={moveTo} />
      </div>
    ) : view.game === "ballpark" ? (
      <div className={ballparkStyles.page}>
        <BallparkTv key={view.code} code={view.code} onExit={exit} onMoved={moveTo} />
      </div>
    ) : view.game === "betcha" ? (
      <div className={betchaStyles.page}>
        <BetchaTv key={view.code} code={view.code} onExit={exit} onMoved={moveTo} />
      </div>
    ) : view.game === "wildcard" ? (
      <div className={wildcardStyles.page}>
        <WildcardTv key={view.code} code={view.code} onExit={exit} onMoved={moveTo} />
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

  // Each game is a card: the whole card makes its room. On a computer, pointing at a card picks it, as the remote's
  // arrows do, so only one card ever looks picked (and the arrows carry on from it).
  const card = (game: (typeof GAMES)[number], at: number) => (
    <button
      key={game.id}
      type="button"
      className={`${s.card} ${s[game.id]}`}
      aria-label={game.name}
      aria-describedby="tv-create"
      aria-busy={creating === game.id || undefined}
      onClick={() => void create(game.id)}
      onMouseEnter={narrow ? undefined : (e) => e.currentTarget.focus({ preventScroll: true })}
      data-arrow-start={at === last || undefined}
    >
      <span aria-hidden="true">{game.deco}</span>
      <img className={s.icon} src={`/icons/${game.id}.svg`} alt="" />
      <span className={s.cardTitle}>{game.title}</span>
      <span className={s.tagline}>{creating === game.id ? "Starting…" : game.tagline}</span>
    </button>
  );

  // Scaled to fit below the flags, the name and the mountains.
  const zoom = narrow ? undefined : Math.min(fit, (window.innerHeight - fitTop) / GAMES_HEIGHT) * 0.94;
  return (
    <div className={`${yak.page} ${s.screen} ${narrow ? s.narrow : ""}`}>
      <PrayerFlags />
      {/* Yak Pack's name and the mountains, as on the homepage (not scaled with the games). The name is the way back
          to Yak Pack (on a TV there's little reason to go back). */}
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
        <main className={s.canvas} style={zoom ? { zoom, width: WIDTH, height: GAMES_HEIGHT } : undefined}>
          {/* (What pressing a game does, for a screen reader.) */}
          <span id="tv-create" hidden>
            Create room
          </span>
          <div className={`${s.games} ${GAMES.length > ONE_ROW ? s.twoRows : ""}`} role="group" aria-label="Games">
            {GAMES.map(card)}
          </div>
          <footer className={s.foot}>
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
