import { Link } from "react-router";
import styles from "./Header.module.css";

interface Props {
  solved: number;
  total: number;
}

export default function Header({ solved, total }: Props) {
  return (
    <header className={styles.top}>
      <div>
        <Link className={styles.back} to="/games">
          ← The Yak Pack
        </Link>
        <h1 className={styles.title}>
          Think <span className={styles.twice}>Twice</span>
        </h1>
      </div>
      <div className={styles.stat} aria-live="polite">
        <b>
          {solved}/{total}
        </b>
        <span>Solved</span>
      </div>
    </header>
  );
}
