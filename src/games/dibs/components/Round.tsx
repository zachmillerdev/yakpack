// A round in a Dibs room: everyone racing to call dibs on words.
import { findersOf, type RoomView } from "../protocol";
import { MIN_WORD } from "../settings";
import { serverNow } from "../../../lib/rooms/clock";
import type { Verdict } from "./Grid";
import Play from "./Play";
import type { Toast } from "./Words";
import type { Send } from "./roomParts";

export function Round({
  room,
  you,
  send,
  toast,
  showToast,
}: {
  room: RoomView;
  you: string;
  send: Send;
  toast: Toast | null;
  showToast: (text: string, word?: string, tone?: "theme") => void;
}) {
  const grid = room.grid!;
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const onWord = (word: string): Verdict => {
    if (word.length < MIN_WORD) {
      showToast(`Words need ${MIN_WORD}+ letters`);
      return "bad";
    }
    if (!grid.words.includes(word)) {
      showToast("{word} isn't in our word list", word);
      return "bad";
    }
    const claim = room.claims.find((c) => c.word === word);
    const share = room.settings.mode === "share";
    if (claim && (findersOf(claim).includes(you) || !share)) {
      showToast(
        findersOf(claim).includes(you)
          ? "{word} is already yours"
          : `Too slow! ${byId.get(claim.by)?.name ?? "Someone"} called dibs on {word}`,
        word,
      );
      return "old";
    }
    send({ type: "claim", word });
    const hidden = word === grid.hidden;
    const theme = grid.themeWords.includes(word);
    // No points until the reveal at the end: nobody knows the score while playing (or, in Share, who else found it).
    const got = share ? "Got it!" : "Dibs!";
    showToast(
      hidden ? "⭐ {word} The best word!" : theme ? `{word} ${got} A theme word` : `{word} ${got}`,
      word,
      hidden || theme ? "theme" : undefined,
    );
    return "good";
  };

  const themeCount = room.claims.filter((c) => c.theme && findersOf(c).includes(you)).length;
  return (
    <Play
      grid={grid}
      startsAt={room.startsAt ?? 0}
      deadline={room.deadline ?? serverNow()}
      toast={toast}
      themeCount={themeCount}
      onWord={onWord}
      quiet={room.screens > 0}
      music={room.players.length === 1 && !room.screens}
    />
  );
}
