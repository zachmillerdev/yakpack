import { GAMES } from "../games";
import { gamesOrigin } from "../lib/site";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import Yak from "./Yak";
import styles from "./Home.module.css";

/** Everything listed on the homepage, in order. To add a project or tool, add it here. */
const PROJECTS = [
  {
    // Its own site (yakpack.fun), or yakpack.localhost when trying this out locally.
    href: () => `${gamesOrigin(new URL(window.location.href))}/`,
    title: "The Yak Pack",
    description: "A herd of games for curious minds",
    meta: GAMES.map((g) => g.title).join(" · "),
    icon: <Yak className={styles.icon} />,
  },
];

/** zachmiller.dev: the personal homepage. */
export default function Home() {
  useDocumentTitle("Zach Miller");

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <header className={styles.intro}>
          <h1 className={styles.name}>Zach Miller</h1>
          <p className={styles.lede}>I make small games and tools, mostly for fun. This is where they live.</p>
        </header>

        <section aria-labelledby="projects">
          <h2 id="projects" className={styles.label}>
            Projects
          </h2>
          <ul className={styles.list}>
            {PROJECTS.map((p) => (
              <li key={p.title}>
                <a className={styles.card} href={p.href()}>
                  <span className={styles.iconWrap} aria-hidden="true">
                    {p.icon}
                  </span>
                  <span className={styles.text}>
                    <span className={styles.title}>{p.title}</span>
                    <span className={styles.description}>{p.description}</span>
                    <span className={styles.meta}>{p.meta}</span>
                  </span>
                  <span className={styles.arrow} aria-hidden="true">
                    →
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className={styles.footer}>© {new Date().getFullYear()} Zach Miller</footer>
    </div>
  );
}
