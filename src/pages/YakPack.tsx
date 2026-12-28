import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import { GAMES, type Game } from "../games";
import type { GameMode } from "../games/list";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import Yak from "./Yak";
import AccountButton from "./AccountButton";
import { PlayWithFriends, TodaysPuzzles } from "./HomeSections";
import Pie from "../games/slice/components/Pie";
import PlayingCard from "../games/wildcard/components/PlayingCard";
import wildcard from "../games/wildcard/Wildcard.module.css";
import { PLAYER_COLORS, type PublicAnswer, type PublicPlayer } from "../games/slice/protocol";
import { useArrowKeys } from "../lib/useArrowKeys";
import styles from "./YakPack.module.css";

// Prayer-flag colours, in their traditional order: blue, white, red, green, yellow.
// Enough to span a very wide screen; the rest are cut off.
const FLAG_COUNT = 120;

export function PrayerFlags() {
  return (
    <div className={styles.flags} aria-hidden="true">
      {Array.from({ length: FLAG_COUNT }, (_, i) => (
        // Its place in the string, so a gust reaches each flag a moment after the one before.
        <span key={i} style={{ "--i": i } as CSSProperties} />
      ))}
    </div>
  );
}

// Three ridges, fading into the sky: the far one's tallest peaks have snow, and the near one is the page colour.
const RIDGES = (
  <>
    <path
      className={styles.far}
      d="M0 120 L0 46 L70 30 L130 44 L220 8 L300 38 L380 26 L470 46 L560 14 L640 40 L720 22 L820 48 L900 18 L990 42 L1080 4 L1160 36 L1200 28 L1200 120 Z"
    />
    <g className={styles.snow}>
      <path d="M220 8 L268 26 L254 24 L244 30 L232 25 L220 31 L208 25 L196 29 L186 24 L175 26 Z" />
      <path d="M560 14 L609 30 L596 28 L586 34 L574 29 L561 35 L549 29 L537 33 L526 28 L515 30 Z" />
      <path d="M900 18 L952 32 L939 30 L928 36 L915 31 L901 37 L888 31 L877 35 L868 31 L863 32 Z" />
      <path d="M1080 4 L1130 24 L1116 22 L1105 28 L1092 23 L1080 29 L1067 23 L1054 27 L1043 22 L1033 24 Z" />
    </g>
    <path
      className={styles.mid}
      d="M0 120 L0 70 L100 48 L170 66 L280 36 L390 72 L500 50 L590 74 L700 40 L810 70 L920 50 L1030 76 L1130 46 L1200 62 L1200 120 Z"
    />
    <path
      className={styles.near}
      d="M0 120 L0 98 L90 80 L180 96 L300 74 L400 100 L520 84 L620 102 L740 80 L860 100 L980 82 L1090 100 L1200 86 L1200 120 Z"
    />
  </>
);

/** The ridges three times over (the middle one mirrored, so they join up), cut to the screen's width rather than
 *  stretched to it, so they keep their shape on a very wide screen. */
export function Mountains() {
  return (
    <svg className={styles.mountains} viewBox="0 0 3600 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {RIDGES}
      <g transform="translate(2400 0) scale(-1 1)">{RIDGES}</g>
      <g transform="translate(2400 0)">{RIDGES}</g>
    </svg>
  );
}

// Slice's card shows the game's real pie, partway through a category.
const SLICE_PLAYERS: PublicPlayer[] = [
  { id: "a", name: "", isHost: false, connected: true, score: 0, color: 0 },
  { id: "b", name: "", isHost: false, connected: true, score: 0, color: 1 },
  { id: "c", name: "", isHost: false, connected: true, score: 0, color: 2 },
];
const SLICE_SAMPLE: PublicAnswer[] = [
  { id: "IND", label: "India", valueText: "", points: 33, foundBy: "a" },
  { id: "CHN", label: "China", valueText: "", points: 32, foundBy: "b" },
  { id: "USA", label: "United States", valueText: "", points: 8, foundBy: "c" },
];

/** Yak Pack, at /: every game on the site. */
export default function YakPack() {
  useDocumentTitle("Yak Pack");
  // A TV remote's arrows move around the page, starting at "Open it here" (/tv), in Play with friends.
  useArrowKeys("[data-arrow-start]");

  return (
    <div className={styles.page}>
      <PrayerFlags />
      <header className={styles.hero}>
        <div className={styles.brandBar}>
          <AccountButton />
          <h1 className={styles.brand}>
            <Yak className={styles.brandYak} />
            Yak Pack
          </h1>
          <p className={styles.tagline}>A herd of games for curious minds</p>
        </div>
        <Mountains />
      </header>

      <main className={styles.main}>
        {/* Side by side on a computer (the dailies wider), one above the other on a phone. */}
        <div className={styles.top}>
          <TodaysPuzzles />
          <PlayWithFriends />
        </div>
        <h2 className={styles.sectionLabel}>All games</h2>
        <ul className={styles.grid}>
          {GAMES.map((game) => (
            <li key={game.slug}>
              <GameCard game={game} />
            </li>
          ))}
        </ul>
      </main>

      <footer className={styles.footer}>
        Made with a fair amount of yak shaving · <a href="https://zachmiller.dev">zachmiller.dev</a> · <Link to="/privacy">Privacy</Link> ·{" "}
        <Link to="/credits">Credits</Link>
      </footer>
    </div>
  );
}

/** The chips on each game's card: how it can be played, each with its own colour and icon. */
const MODE_LABELS: Record<GameMode, string> = { daily: "Daily", solo: "Solo", friends: "Friends" };

const MODE_CLASSES: Record<GameMode, string> = { daily: styles.modeDaily, solo: styles.modeSolo, friends: styles.modeFriends };

const MODE_ICONS: Record<GameMode, ReactNode> = {
  daily: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="5" width="16" height="16" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </svg>
  ),
  solo: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M5 21c0-4 3-6 7-6s7 2 7 6" />
    </svg>
  ),
  friends: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <circle cx="17" cy="9" r="2.8" />
      <path d="M2.5 21c0-3.6 2.8-5.5 6.5-5.5s6.5 1.9 6.5 5.5M16 15.2c3 0 5.5 1.6 5.5 4.8" />
    </svg>
  ),
};

function GameCard({ game }: { game: Game }) {
  const progress = game.progress?.() ?? null;
  return (
    <Link className={styles.card} to={`/${game.slug}`}>
      <GamePreview slug={game.slug} />
      <div className={styles.cardBody}>
        <h3 className={styles.cardTitle}>{game.name}</h3>
        <p className={styles.cardTagline}>{game.tagline}</p>
        <ul className={styles.modes}>
          {game.modes.map((m) => (
            <li key={m} className={MODE_CLASSES[m]}>
              {MODE_ICONS[m]}
              {MODE_LABELS[m]}
            </li>
          ))}
        </ul>
        {progress && (
          <div className={styles.cardFoot}>
            <span className={styles.progress}>
              <span className={styles.bar} aria-hidden="true">
                <span style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </span>
              {progress.done}/{progress.total} solved
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}

/** Dibs' card: a corner of a grid, with TIDE traced through it. */
const DIBS_SAMPLE = [..."STEARORIDP"];
const DIBS_TRACE = [1, 7, 8, 2];

/** A small picture of each game for its card. */
function GamePreview({ slug }: { slug: string }) {
  if (slug === "her-name") {
    // A few names being typed in, the way the game shows them, each with its tier's hearts and points.
    return (
      <div className={styles.names} aria-hidden="true">
        {/* Real examples of each tier: a household name, a well-known one and a deep cut. */}
        <span className={styles.nameRow}>
          Ada Lovelace
          <b className={styles.nameT1}>
            <i>🤍</i> +1
          </b>
        </span>
        <span className={styles.nameRow}>
          Hypatia
          <b className={styles.nameT2}>
            <i>🩷</i> +2
          </b>
        </span>
        <span className={styles.nameRow}>
          Helen Wills
          <b className={styles.nameT4}>
            <i>❤️‍🔥</i> +5 deep cut
          </b>
        </span>
        <span className={styles.namesHeart}>💗</span>
      </div>
    );
  }
  if (slug === "dibs") {
    // A corner of a grid with a word traced through it, and someone calling dibs on it first.
    return (
      <div className={styles.tiles} aria-hidden="true">
        <div className={styles.tileGrid}>
          {DIBS_SAMPLE.map((ch, i) => (
            <span key={i} className={DIBS_TRACE.includes(i) ? styles.tileOn : ""}>
              {ch}
            </span>
          ))}
        </div>
        <span className={styles.tileCall}>
          <b>Ann</b> called dibs on <b>TIDE</b>
        </span>
      </div>
    );
  }
  if (slug === "offside") {
    // A bit of pitch: the limit, and a team going over it.
    return (
      <div className={styles.pitch} aria-hidden="true">
        <span className={styles.pitchLimit}>🏆 Max 1 title</span>
        <span className={styles.pitchPick}>
          Harry Kane <b>213 ⚽</b>
        </span>
        <span className={styles.pitchPick}>
          Wayne Rooney <b>208 ⚽</b>
        </span>
        <span className={styles.pitchFlag}>🚩 Offside!</span>
      </div>
    );
  }
  if (slug === "think-twice") {
    return (
      <div className={styles.paper} aria-hidden="true">
        <span className={styles.paperMeta}>Q01 · Probability</span>
        <span className={styles.paperTitle}>The false positive paradox</span>
        <span className={styles.paperHand}>Hmm, let me think twice…</span>
        <span className={styles.paperStamp}>✓</span>
      </div>
    );
  }
  if (slug === "ballpark") {
    // A small version of Ballpark's answer reveal (AtBatField.tsx): the ball's arc out to the outfield, and the call.
    return (
      <div className={styles.atBat} aria-hidden="true">
        {/* Drawn at its own proportions, on the ground; the dirt, grass and bleachers run on past the edges to fill a wider card. */}
        <svg className={styles.atBatField} viewBox="0 0 376 132" preserveAspectRatio="xMidYMax meet">
          <rect x="-1000" y="104" width="2376" height="28" fill="#16402c" />
          {[0, 80, 160, 240].map((x) => (
            <rect key={x} x={x} y="104" width="40" height="28" fill="#1a4a33" />
          ))}
          <rect x="-1000" y="104" width="1090" height="28" fill="#6b4a2e" />
          <path d="M26 104 l7 -4 l7 4 z" fill="#f1f5ee" />
          <rect x="306" y="62" width="10" height="70" fill="#0e271d" stroke="#24503d" />
          <rect x="306" y="58" width="10" height="4" fill="#ffb935" />
          <path d="M316 94 H326 V82 H336 V70 H1376 V132 H316 Z" fill="#163a24" />
          <path d="M36 98 Q 140 30 236 100" fill="none" stroke="#f1f5ee" strokeWidth="1.5" strokeDasharray="3 5" opacity="0.7" />
          <circle cx="236" cy="99" r="5" fill="#fbf6ea" stroke="#c9c2b0" />
        </svg>
        <span className={styles.atBatCall}>Double!</span>
        <span className={styles.atBatHow}>Too low by 12%</span>
      </div>
    );
  }
  if (slug === "slice") {
    return (
      <div className={styles.bakery} aria-hidden="true">
        <div className={styles.bakeryPie}>
          <Pie answers={SLICE_SAMPLE} remaining={5} players={SLICE_PLAYERS} />
        </div>
        <div className={styles.bakeryText}>
          <span className={styles.bakeryLabel}>Most populous countries</span>
          {SLICE_SAMPLE.map((a) => (
            <span key={a.id} className={styles.bakeryRow}>
              <i style={{ background: PLAYER_COLORS[SLICE_PLAYERS.find((p) => p.id === a.foundBy)!.color] }} />
              {a.label} <b>{a.points}</b>
            </span>
          ))}
          <span className={styles.bakeryRow}>
            <i />? <b />
          </span>
        </div>
      </div>
    );
  }
  if (slug === "wildcard") {
    // Two cards dealt on the felt, the game's real ones: a Common answer and a Wildcard.
    return (
      <div className={`${styles.felt} ${wildcard.homeTile}`} aria-hidden="true">
        <PlayingCard className={styles.feltCard} tier={1} name="Bald eagle" suit="feather" />
        <PlayingCard className={`${styles.feltCard} ${styles.feltGold}`} tier={4} name="Chestnut owlet" suit="feather" />
      </div>
    );
  }
  if (slug === "hivemind") {
    // Two players who thought alike, with what their bets of 9 and 4 pay, and one who didn't.
    return (
      <div className={styles.hive} aria-hidden="true">
        <span className={styles.hiveCat}>A pizza topping</span>
        <div className={styles.hiveAnswers}>
          <span className={styles.hiveMatch}>
            Pepperoni <b>+18</b> <b>+8</b>
          </span>
          <span>
            Pineapple <b>7</b>
          </span>
        </div>
      </div>
    );
  }
  if (slug === "betcha") {
    // A bidding war: Bob's bid, Cy's higher one, and someone calling it.
    return (
      <div className={styles.betcha} aria-hidden="true">
        <span className={styles.betCat}>Pizza toppings</span>
        <div className={styles.betBids}>
          <span className={`${styles.betTicket} ${styles.betOld}`} style={{ "--c": "#2f7fd8" } as CSSProperties}>
            <small>
              <i />
              Bob
            </small>
            <b>9</b>
          </span>
          <span className={styles.betTicket} style={{ "--c": "#c98a00" } as CSSProperties}>
            <small>
              <i />
              Cy bets
            </small>
            <b>12</b>
          </span>
          <span className={styles.betProve}>Prove it!</span>
        </div>
      </div>
    );
  }
  return <div className={styles.paper} aria-hidden="true" />;
}
