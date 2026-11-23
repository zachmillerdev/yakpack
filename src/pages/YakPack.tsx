import { Link } from "react-router";
import { GAMES, type Game } from "../games";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import Yak from "./Yak";
import AccountButton from "./AccountButton";
import Pie from "../games/slice/components/Pie";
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
        <span key={i} />
      ))}
    </div>
  );
}

const RIDGES = (
  <>
    <path
      className={styles.far}
      d="M0 120 L0 78 L90 40 L170 70 L260 22 L360 66 L450 34 L540 72 L640 18 L740 60 L830 30 L930 70 L1030 26 L1120 58 L1200 40 L1200 120 Z"
    />
    <path
      className={styles.near}
      d="M0 120 L0 96 L120 62 L210 92 L320 54 L420 94 L520 64 L610 98 L720 58 L820 96 L930 66 L1040 100 L1130 72 L1200 90 L1200 120 Z"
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

/**
 * A TV with the /tv address typed into its browser, and Yak Pack TV's games behind it: where the address goes.
 * Decorative (the text beside it says the same).
 */
function TvPicture({ address }: { address: string }) {
  return (
    <div className={styles.tvSet} aria-hidden="true">
      <div className={styles.tvBezel}>
        <div className={styles.tvScreen}>
          <div className={styles.tvBar}>
            <span className={styles.tvField}>
              <svg viewBox="0 0 24 24">
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              {address}
              <span className={styles.tvCaret} />
            </span>
          </div>
          <div className={styles.tvGames}>
            <span className={styles.tvGameSlice} />
            <span className={styles.tvGameBallpark}>
              <img src="/icons/ballpark.svg" alt="" />
            </span>
            <span className={styles.tvGameDibs} />
          </div>
        </div>
      </div>
      <div className={styles.tvStand} />
    </div>
  );
}

/** Yak Pack, at /: every game on the site. */
export default function YakPack() {
  useDocumentTitle("Yak Pack");
  // A TV remote's arrows move around the page, starting at "Open it here" (/tv).
  useArrowKeys("[data-arrow-start]");

  return (
    <div className={styles.page}>
      <PrayerFlags />
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <AccountButton />
          <Yak className={styles.yak} />
          <div>
            <h1 className={styles.title}>Yak Pack</h1>
            <p className={styles.tagline}>A herd of games for curious minds</p>
          </div>
        </div>
        <Mountains />
      </header>

      <main className={styles.main}>
        {/* Rooms can be shown on a TV: open /tv in the TV's browser, and everyone joins on their phone. The page can
            be open on the TV already, so a link there too (not on a phone: a phone isn't the TV). */}
        <section className={styles.tvBox} aria-labelledby="tv-box-title">
          <TvPicture address={`${location.host}/tv`} />
          <div className={styles.tvBoxText}>
            <h2 id="tv-box-title">Playing together on a TV?</h2>
            <p className={styles.tvBoxLong}>
              On your TV, open its web browser and go to <span className={styles.tvAddress}>{location.host}/tv</span>. Pick a game there,
              and everyone joins with their phone.
            </p>
            <p className={styles.tvBoxShort}>
              Open <span className={styles.tvAddress}>{location.host}/tv</span> in your TV&rsquo;s web browser. Everyone joins with their
              phone.
            </p>
            <p className={styles.tvHere}>
              On the TV now?{" "}
              <Link to="/tv" data-arrow-start>
                Open it here →
              </Link>
            </p>
          </div>
        </section>
        <h2 className={styles.sectionLabel}>Games</h2>
        <ul className={styles.grid}>
          {GAMES.map((game) => (
            <li key={game.slug}>
              <GameCard game={game} />
            </li>
          ))}
        </ul>
      </main>

      <footer className={styles.footer}>
        Made with a fair amount of yak shaving · <a href="https://zachmiller.dev">zachmiller.dev</a> · <Link to="/privacy">Privacy</Link>
      </footer>
    </div>
  );
}

function GameCard({ game }: { game: Game }) {
  const progress = game.progress?.() ?? null;
  return (
    <Link className={styles.card} to={`/${game.slug}`}>
      <GamePreview slug={game.slug} />
      <div className={styles.cardBody}>
        <h3 className={styles.cardTitle}>{game.title}</h3>
        <p className={styles.cardTagline}>{game.tagline}</p>
        <ul className={styles.facts}>
          {game.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <div className={styles.cardFoot}>
          {progress ? (
            <span className={styles.progress}>
              <span className={styles.bar} aria-hidden="true">
                <span style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </span>
              {progress.done}/{progress.total} solved
            </span>
          ) : (
            <span />
          )}
          <span className={styles.play}>Play →</span>
        </div>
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
        <span className={styles.pitchLimit}>🏆 Limit: 1 title</span>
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
  return <div className={styles.paper} aria-hidden="true" />;
}
