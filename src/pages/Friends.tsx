import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import type { Me } from "../lib/apiTypes";
import { answerFriend, setVisible } from "../lib/friends/api";
import { AddFriendIcon } from "../lib/friends/icons";
import type { FriendAction, FriendEntry, Friends as Lists } from "../lib/friends/types";
import { gotFriends, refreshFriends, useFriends } from "../lib/friends/useFriends";
import { fetchMe } from "../lib/session";
import Confirm from "../lib/ui/Confirm";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useTapGuard } from "../lib/useTapGuard";
import { PersonRow, RoomRow } from "./FriendRows";
import { PrayerFlags } from "./PrayerFlags";
import page from "./YakPack.module.css";
import styles from "./Friends.module.css";

/** How long "That didn't work" stays. */
const STUCK_MS = 5_000;

/** /friends: who's playing now, friend requests, and everyone you're friends with. */
export default function Friends() {
  useDocumentTitle("Friends · Yak Pack");
  const { friends, failed } = useFriends();
  return (
    <div className={page.page}>
      <PrayerFlags />
      <main className={`${page.main} ${styles.main}`}>
        <Link className={page.backLink} to="/">
          ← Yak Pack
        </Link>
        <h1 tabIndex={-1}>Friends</h1>
        {friends ? (
          <Everyone lists={friends} />
        ) : (
          failed && (
            <p role="alert">
              Couldn't load your friends.{" "}
              <button className={styles.again} type="button" onClick={() => void refreshFriends()}>
                Try again
              </button>
            </p>
          )
        )}
      </main>
    </div>
  );
}

function Everyone({ lists }: { lists: Lists }) {
  const { friends, requests, sent, playing, visible } = lists;
  const [me, setMe] = useState<Me | null>();
  const [removing, setRemoving] = useState<FriendEntry | null>(null);
  const busy = useRef(false);
  const [stuck, setStuck] = useState(false);
  // The switch moves at once: what it's on its way to.
  const [wanted, setWanted] = useState<boolean | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const guard = useTapGuard([...playing.map((r) => r.code), ...[requests, friends, sent].flatMap((l) => l.map((p) => p.id))].join());
  useEffect(() => {
    if (!stuck) return;
    const timer = setTimeout(() => setStuck(false), STUCK_MS);
    return () => clearTimeout(timer);
  }, [stuck]);
  useEffect(() => {
    let cancelled = false;
    void fetchMe().then((m) => !cancelled && setMe(m));
    return () => {
      cancelled = true;
    };
  }, []);

  const change = async (ask: () => Promise<Lists>) => {
    if (busy.current) return;
    busy.current = true;
    setStuck(false);
    await ask().then(gotFriends, () => {
      setStuck(true);
      // It may be that what's shown is out of date.
      void refreshFriends();
    });
    busy.current = false;
  };
  // The keyboard was on a row that's gone: back to the top of the page, not lost.
  const rows = requests.length + friends.length + sent.length;
  useEffect(() => {
    if (document.activeElement === document.body) list.current?.parentElement?.querySelector("h1")?.focus({ preventScroll: true });
  }, [rows]);
  const button = (person: FriendEntry, action: FriendAction, text: string, className = "") => (
    <button
      className={`${styles.button} ${className}`}
      type="button"
      aria-label={`${text} ${person.name}`}
      onClick={() => (action === "remove" ? setRemoving(person) : void change(() => answerFriend(person.id, action)))}
    >
      {text}
    </button>
  );
  const nobody = !friends.length && !requests.length && !sent.length;

  return (
    <div ref={list} onClickCapture={guard}>
      {stuck && (
        <p className={styles.stuck} role="alert">
          That didn't work. Try again.
        </p>
      )}
      {me !== undefined && !me?.account && !!friends.length && (
        <section className={styles.card}>
          <div className={styles.line}>
            <span>
              <b>Sign in to keep your friends</b>
              <small>They're only on this browser for now.</small>
            </span>
            <a className={`${styles.button} ${styles.yes}`} href="/api/auth/google?return=/friends">
              Sign in
            </a>
          </div>
        </section>
      )}
      {!!playing.length && (
        <Card title="Playing now">
          <ul>
            {playing.map((room) => (
              <li key={`${room.game}/${room.code}`}>
                <RoomRow room={room} />
              </li>
            ))}
          </ul>
        </Card>
      )}
      {!!requests.length && (
        <Card title="Friend requests">
          <ul>
            {requests.map((p) => (
              <PersonRow key={p.id} person={p}>
                {button(p, "accept", "Accept", styles.yes)}
                {button(p, "decline", "Decline")}
              </PersonRow>
            ))}
          </ul>
        </Card>
      )}
      {!!friends.length && (
        <Card title="All friends">
          <ul>
            {friends.map((p) => (
              <PersonRow key={p.id} person={p}>
                {button(p, "remove", "Remove")}
              </PersonRow>
            ))}
          </ul>
        </Card>
      )}
      {!!sent.length && (
        <Card title="Sent">
          <ul>
            {sent.map((p) => (
              <PersonRow key={p.id} person={p}>
                {button(p, "cancel", "Cancel")}
              </PersonRow>
            ))}
          </ul>
        </Card>
      )}
      {nobody ? (
        <p className={styles.nobody}>
          No friends yet. In a room, tap <AddFriendIcon /> next to someone's name to add them as a friend.
        </p>
      ) : (
        <section className={styles.card}>
          <label className={styles.line}>
            <span>
              <b>Friends can join my games</b>
              <small>Off: they can't see when you're playing.</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={wanted ?? visible}
              onChange={(e) => {
                const on = e.target.checked;
                if (busy.current) return;
                setWanted(on);
                void change(() => setVisible(on)).then(() => setWanted(null));
              }}
            />
          </label>
        </section>
      )}
      {removing && (
        <Confirm
          title={`Remove ${removing.name} as a friend?`}
          action="Remove"
          onConfirm={() => void change(() => answerFriend(removing.id, "remove"))}
          onClose={() => setRemoving(null)}
        >
          {`${removing.name} won't be told.`}
        </Confirm>
      )}
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.card}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
