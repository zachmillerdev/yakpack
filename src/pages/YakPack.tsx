import { Link } from "react-router";
import { GAMES, type Game } from "../games";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import Yak from "./Yak";
import Pie from "../games/slice/components/Pie";
import { PLAYER_COLORS, type PublicAnswer, type PublicPlayer } from "../games/slice/protocol";
import styles from "./YakPack.module.css";

// Prayer-flag colours, in their traditional order: blue, white, red, green, yellow.
const FLAG_COUNT = 40;

export function PrayerFlags() {
  return (
    <div className={styles.flags} aria-hidden="true">
      {Array.from({ length: FLAG_COUNT }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}

export function Mountains() {
  return (
    <svg className={styles.mountains} viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true">
      <path
        className={styles.far}
        d="M0 120 L0 78 L90 40 L170 70 L260 22 L360 66 L450 34 L540 72 L640 18 L740 60 L830 30 L930 70 L1030 26 L1120 58 L1200 40 L1200 120 Z"
      />
      <path
        className={styles.near}
        d="M0 120 L0 96 L120 62 L210 92 L320 54 L420 94 L520 64 L610 98 L720 58 L820 96 L930 66 L1040 100 L1130 72 L1200 90 L1200 120 Z"
      />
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

/** The Yak Pack, at /games: every game on the site. */
export default function YakPack() {
  useDocumentTitle("The Yak Pack");

  return (
    <div className={styles.page}>
      <PrayerFlags />
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <Yak className={styles.yak} />
          <div>
            <h1 className={styles.title}>The Yak Pack</h1>
            <p className={styles.tagline}>A herd of games for curious minds</p>
          </div>
        </div>
        <Mountains />
      </header>

      <main className={styles.main}>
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
        Made with a fair amount of yak shaving · <a href="https://zachmiller.dev">zachmiller.dev</a>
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

/** A small picture of each game for its card. */
function GamePreview({ slug }: { slug: string }) {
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
    return (
      <div className={styles.scoreboard} aria-hidden="true">
        <div>
          <span className={styles.sbLabel}>Guess</span>
          <span className={styles.sbDigits}>40%</span>
        </div>
        <div>
          <span className={styles.sbLabel}>Points</span>
          <span className={styles.sbDigits}>88</span>
        </div>
        <div className={styles.sbMeter}>
          <span />
        </div>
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
