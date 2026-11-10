import styles from "./Header.module.css";

interface Props {
  solved: number;
  total: number;
}

export default function Header({ solved, total }: Props) {
  return (
    <header className={styles.top}>
      <h1 className={styles.title}>
        Think <span className={styles.twice}>Twice</span>
      </h1>
      <div className={styles.stat} aria-live="polite">
        <b>
          {solved}/{total}
        </b>
        <span>Solved</span>
      </div>
    </header>
  );
}
