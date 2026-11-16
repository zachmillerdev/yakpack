import { useCategoryVotes } from "../../../lib/useCategoryVotes";
import styles from "./VoteButtons.module.css";

/**
 * Thumbs up and down for a category, shown beside its title. Optional, and once only: after voting (in this game or
 * any earlier one), only the chosen thumb shows, highlighted, and it can't be pressed again.
 */
export default function VoteButtons({ categoryId }: { categoryId: string }) {
  const { votes, failed, vote } = useCategoryVotes("slice");
  const mine = votes?.[categoryId];
  const loading = votes == null;
  return (
    <div className={styles.vote} role="group" aria-label="Rate this category">
      {(["like", "dislike"] as const).map((v) => (
        <button
          key={v}
          type="button"
          className={`${styles.thumb} ${mine === v ? styles.chosen : ""}`}
          aria-label={v === "like" ? "Like this category" : "Dislike this category"}
          title={
            mine === v
              ? v === "like"
                ? "You liked this category"
                : "You didn't like this category"
              : v === "like"
                ? "Like this category"
                : "Dislike this category"
          }
          aria-pressed={mine === v}
          disabled={loading || !!mine}
          hidden={!!mine && mine !== v}
          onClick={() => vote(categoryId, v)}
        >
          <Thumb down={v === "dislike"} />
        </button>
      ))}
      {failed === categoryId && !mine && (
        <span className={styles.failed} role="alert">
          Couldn't save your vote. Try again.
        </span>
      )}
    </div>
  );
}

function Thumb({ down }: { down?: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={down ? { transform: "rotate(180deg)" } : undefined}
    >
      <path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3z" />
      <path d="M7 10l4-8a3 3 0 0 1 3 3v4h5.5a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.1 21H7" />
    </svg>
  );
}
