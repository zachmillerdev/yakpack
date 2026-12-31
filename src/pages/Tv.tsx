// The /tv page: show a room with friends on a TV (or any big screen) that everyone can see, while phones are the
// controllers. Open it on the TV and make a new room there (every game on one screen: pick one with the remote's
// arrows, or the mouse, and press it): then everyone joins from their phones, and the first to join is the host. Every game with rooms has a TV screen.
import { useCallback, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useArrowKeys } from "../lib/useArrowKeys";
import { ROOM_GAMES, type RoomGameSlug } from "../games/list";
import { LOGOS } from "../lib/rooms/logos";
import { newRoom, useReadyRoom } from "../lib/rooms/newRoom";
import { isSwitchGame, type MovedMessage } from "../lib/rooms/switch";
import { WIDTH, useFit } from "../lib/rooms/tv/TvStage";
import SliceTv from "../games/slice/components/Tv";
import DibsTv from "../games/dibs/components/Tv";
import BallparkTv from "../games/ballpark/components/Tv";
import OffsideTv from "../games/offside/components/Tv";
import WildcardTv from "../games/wildcard/components/Tv";
import BetchaTv from "../games/betcha/components/Tv";
import HivemindTv from "../games/hivemind/components/Tv";
import HerNameTv from "../games/her-name/components/Tv";
import ui from "../lib/ui/ui.module.css";
import sliceStyles from "../games/slice/Slice.module.css";
import dibsStyles from "../games/dibs/Dibs.module.css";
import ballparkStyles from "../games/ballpark/Ballpark.module.css";
import offsideStyles from "../games/offside/Offside.module.css";
import wildcardStyles from "../games/wildcard/Wildcard.module.css";
import betchaStyles from "../games/betcha/Betcha.module.css";
import hivemindStyles from "../games/hivemind/Hivemind.module.css";
import herNameStyles from "../games/her-name/HerName.module.css";
import yak from "./YakPack.module.css";
import { PrayerFlags } from "./PrayerFlags";
import { Mountains } from "./YakPack";
import Yak from "./Yak";
import s from "./Tv.module.css";

/** Each game's TV screen, and the class its page's colours come from. */
const SCREENS: Record<RoomGameSlug, { Screen: typeof SliceTv; page: string }> = {
  slice: { Screen: SliceTv, page: sliceStyles.page },
  ballpark: { Screen: BallparkTv, page: ballparkStyles.page },
  dibs: { Screen: DibsTv, page: dibsStyles.page },
  betcha: { Screen: BetchaTv, page: betchaStyles.page },
  hivemind: { Screen: HivemindTv, page: hivemindStyles.page },
  wildcard: { Screen: WildcardTv, page: wildcardStyles.page },
  offside: { Screen: OffsideTv, page: offsideStyles.page },
  "her-name": { Screen: HerNameTv, page: herNameStyles.page },
};

/** What each game's card says (shorter than on Yak Pack, to be read across a room), and a bit of its look. */
const CARDS: Record<RoomGameSlug, { tagline: string; deco: ReactNode }> = {
  slice: { tagline: "Grab the biggest slices of the pie.", deco: null },
  ballpark: {
    tagline: "The closer you get, the more you score.",
    deco: <span className={`${s.deco} ${s.score}`}>GUESS 1,250</span>,
  },
  dibs: {
    tagline: "How many words can you find?",
    deco: (
      <span className={`${s.deco} ${s.tiles}`}>
        <span>C</span>
        <span>A</span>
        <span>T</span>
      </span>
    ),
  },
  betcha: {
    tagline: "Bid on how many you can name. Then prove it.",
    deco: <span className={`${s.deco} ${s.betTicket}`}>9</span>,
  },
  hivemind: { tagline: "Think alike, or think alone.", deco: <span className={`${s.deco} ${s.hexBet}`}>10</span> },
  wildcard: { tagline: "Name the rarest animal you can.", deco: <span className={`${s.deco} ${s.wildCard}`}>+100</span> },
  offside: {
    tagline: "Pick the biggest numbers without going offside.",
    deco: <span className={`${s.deco} ${s.refCard}`}>MAX 3</span>,
  },
  "her-name": { tagline: "Name a woman. The less famous, the better.", deco: <span className={`${s.deco} ${s.hello}`}>HELLO</span> },
};

/** Narrower than this (a phone), the games are listed one above the other instead of scaled up to fill a TV. */
const NARROW = 700;
/** On a TV, the games are laid out this tall (and as wide as a room's screen), then scaled to fill the space below
 * the name: shorter than a room's screen, so the cards come out bigger. */
const GAMES_HEIGHT = 420;
/** Up to this many games sit in one row on a TV; more take two rows of smaller cards. */
const ONE_ROW = 6;

type View = { kind: "form"; error?: string } | { kind: "show"; code: string; game: RoomGameSlug };
type Showing = Extract<View, { kind: "show" }>;

/** The room this tab's showing, so a reload goes back to it (in this tab only: the address never has the code). */
const SHOWING_KEY = "tv:showing";

function loadShowing(): View {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SHOWING_KEY) ?? "null") as Partial<Showing> | null;
    if (saved && typeof saved.code === "string" && isSwitchGame(saved.game)) return { kind: "show", code: saved.code, game: saved.game! };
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
  useReadyRoom();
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
  const [creating, setCreating] = useState<RoomGameSlug | null>(null);
  // The remote's arrows move between the games, starting at the one the last room played (or the first).
  useArrowKeys("[data-arrow-start]");
  const [last, setLast] = useState(() => Math.max(0, view.kind === "show" ? ROOM_GAMES.findIndex((g) => g.slug === view.game) : 0));

  // A new room, made here: nobody's in it yet, and the first to join from a phone is the host.
  const create = async (game: RoomGameSlug) => {
    if (creating) return;
    setCreating(game);
    setView({ kind: "form" });
    try {
      const code = await newRoom(game);
      setView({ kind: "show", code, game });
      setLast(ROOM_GAMES.findIndex((g) => g.slug === game));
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
      setView({ kind: "show", code: moved.code, game: moved.game });
      setLast(ROOM_GAMES.findIndex((g) => g.slug === moved.game));
    },
    [setView],
  );

  if (view.kind === "show") {
    const { Screen, page } = SCREENS[view.game];
    return (
      <div className={page}>
        <Screen key={view.code} code={view.code} onExit={exit} onMoved={moveTo} />
      </div>
    );
  }

  // Each game is a card: the whole card makes its room. On a computer, pointing at a card picks it, as the remote's
  // arrows do, so only one card ever looks picked (and the arrows carry on from it).
  const card = (game: (typeof ROOM_GAMES)[number], at: number) => (
    <button
      key={game.slug}
      type="button"
      className={`${s.card} ${s[game.slug]}`}
      aria-label={game.name}
      aria-describedby="tv-create"
      aria-busy={creating === game.slug || undefined}
      onClick={() => void create(game.slug)}
      onMouseEnter={narrow ? undefined : (e) => e.currentTarget.focus({ preventScroll: true })}
      data-arrow-start={at === last || undefined}
    >
      <span aria-hidden="true">{CARDS[game.slug].deco}</span>
      <img className={s.icon} src={`/icons/${game.slug}.svg`} alt="" />
      <span className={s.cardTitle}>{LOGOS[game.slug]}</span>
      <span className={s.tagline}>{creating === game.slug ? "Starting…" : CARDS[game.slug].tagline}</span>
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
          <div className={`${s.games} ${ROOM_GAMES.length > ONE_ROW ? s.twoRows : ""}`} role="group" aria-label="Games">
            {ROOM_GAMES.map(card)}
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
