// Each game's name as its logo writes it, for the games to pick from in a lobby (GameSwitch) and on a TV (pages/Tv). Each
// place colours the <span> in its own styles, in the game's own look.
import type { ReactNode } from "react";
import type { RoomGameSlug } from "../../games/list";

export const LOGOS: Record<RoomGameSlug, ReactNode> = {
  slice: "Slice",
  ballpark: (
    <>
      Ball<span>park</span>
    </>
  ),
  dibs: (
    <>
      Dib<span>s</span>
    </>
  ),
  betcha: (
    <>
      Bet<span>cha</span>
    </>
  ),
  hivemind: (
    <>
      Hive<span>mind</span>
    </>
  ),
  wildcard: (
    <>
      Wild<span>card</span>
    </>
  ),
  offside: "Offside",
  "her-name": (
    <>
      Her <span>name</span>
    </>
  ),
};
