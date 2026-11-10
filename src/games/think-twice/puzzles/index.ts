import type { Puzzle } from "./types";
import falsePositiveParadox from "./false-positive-paradox";
import boyOrGirlParadox from "./boy-or-girl-paradox";
import birthdayProblem from "./birthday-problem";
import batAndBall from "./bat-and-ball";
import lilyPads from "./lily-pads";
import widgetMachines from "./widget-machines";
import heavyBall from "./heavy-ball";
import eggs100Floors from "./2-eggs-100-floors";
import horses from "./25-horses";
import burningRopes from "./burning-ropes";
import bridgeAndTorch from "./bridge-and-torch";
import blueEyedIslanders from "./blue-eyed-islanders";
import pirateGold from "./pirate-gold";
import switches from "./3-switches";
import doors2Guards from "./2-doors-2-guards";
import prisonersAndHats from "./100-prisoners-and-hats";
import antsOnATriangle from "./ants-on-a-triangle";
import prisoners1Bullet from "./100-prisoners-1-bullet";
import clockAngle from "./clock-angle";
import socksInTheDark from "./socks-in-the-dark";
import handshakes from "./handshakes";
import montyHall from "./monty-hall";
import manholeCovers from "./manhole-covers";
import waitingFor2Heads from "./waiting-for-2-heads";
import russianRoulette from "./russian-roulette";
import wasonSelectionTask from "./wason-selection-task";
import lindaProblem from "./linda-problem";
import bulletHolesOnBombers from "./bullet-holes-on-bombers";
import averageSpeed from "./average-speed";
import prisonersAnd100Boxes from "./100-prisoners-and-100-boxes";
import poisonedWine from "./poisoned-wine";
import aRopeAroundTheEarth from "./a-rope-around-the-earth";
import lockers from "./100-lockers";
import missingDollar from "./missing-dollar";
import simpsonsParadox from "./simpsons-paradox";

export type { Puzzle, Category, Difficulty } from "./types";
export { CATEGORIES, DIFFICULTIES } from "./types";

/** Every puzzle, in question-number order. Reorder this list to renumber the questions. */
export const PUZZLES: Puzzle[] = [
  falsePositiveParadox,
  boyOrGirlParadox,
  birthdayProblem,
  batAndBall,
  lilyPads,
  widgetMachines,
  heavyBall,
  eggs100Floors,
  horses,
  burningRopes,
  bridgeAndTorch,
  blueEyedIslanders,
  pirateGold,
  switches,
  doors2Guards,
  prisonersAndHats,
  antsOnATriangle,
  prisoners1Bullet,
  clockAngle,
  socksInTheDark,
  handshakes,
  montyHall,
  manholeCovers,
  waitingFor2Heads,
  russianRoulette,
  wasonSelectionTask,
  lindaProblem,
  bulletHolesOnBombers,
  averageSpeed,
  prisonersAnd100Boxes,
  poisonedWine,
  aRopeAroundTheEarth,
  lockers,
  missingDollar,
  simpsonsParadox,
];
