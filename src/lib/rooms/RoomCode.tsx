// The room code at the top of every game's lobby: the code, big, and an Invite button that shares a link to the room
// (the share sheet where there is one, as the daily's Share does, otherwise it copies the link). The game passes its
// own classes, so the card keeps each game's look.
import { useState } from "react";
import ui from "../../games/ballpark/components/ui.module.css";
import styles from "./RoomCode.module.css";

interface Props {
  code: string;
  /** The game's page, like "offside", for the link. */
  slug: string;
  /** The game's name, for the message: "Join my Offside game". */
  gameName: string;
  /** The game's classes for the "Room code" label and the big code. */
  labelClass: string;
  codeClass: string;
}

export default function RoomCode({ code, slug, gameName, labelClass, codeClass }: Props) {
  const [copied, setCopied] = useState(false);

  const invite = async () => {
    const link = `${location.origin}/${slug}?room=${code}`;
    // The link goes inside the text: some apps only keep a shared `url` and drop the text.
    const message = `Join my ${gameName} game: ${link}`;
    if (navigator.share) {
      try {
        await navigator.share({ text: message });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <span className={labelClass}>Room code</span>
      <div className={styles.row}>
        <p className={codeClass}>{code}</p>
        <button className={`${ui.btn} ${ui.primary} ${styles.invite}`} type="button" onClick={invite}>
          {copied ? "Copied" : "Invite"}
        </button>
      </div>
    </>
  );
}
