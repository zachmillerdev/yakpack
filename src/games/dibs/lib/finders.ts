// Who found which words, in words: for the reveal and the standings (here and on a TV). In Share, several players can
// find the same word.
import { findersOf, type RoomView } from "../protocol";

/** "Ann", "Ann and Bob", "Ann, Bob and Cy" */
export const nameList = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? ""));

/** Who found the round's best word, as a sentence's subject ("You", "Ann and Bob"), or null if nobody did. */
export function hiddenFinders(room: RoomView, you = ""): string | null {
  const claim = room.grid ? room.claims.find((c) => c.word === room.grid!.hidden) : undefined;
  if (!claim) return null;
  return nameList(
    findersOf(claim).map((id, i) => (id === you ? (i ? "you" : "You") : (room.players.find((p) => p.id === id)?.name ?? "Someone"))),
  );
}

/** Share's line under a player in the standings: "21 words · 6 rare" (words only they found, which scored double). */
export function shareLine(room: RoomView, id: string): string {
  const mine = room.claims.filter((c) => findersOf(c).includes(id));
  const rare = mine.filter((c) => c.rare).length;
  return `${mine.length} ${mine.length === 1 ? "word" : "words"}${rare ? ` · ${rare} rare` : ""}`;
}
