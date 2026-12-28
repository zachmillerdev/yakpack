// Which Hivemind answers are the same, before the host has a say: spelling, plurals, typos, and a short list of things with
// two names. The words the lists leave out are the host's to match.

const list = (text: string) => text.trim().split(/\s+/);
/** "knives:knife wives:wife" as a lookup. */
const pairs = (text: string) => new Map(list(text).map((pair) => pair.split(":") as [string, string]));

/** Plurals that don't just add an "s", or whose "es" isn't one ("canoes"). */
const PLURALS = pairs(`
  knives:knife wives:wife lives:life leaves:leaf scarves:scarf shelves:shelf calves:calf halves:half loaves:loaf elves:elf
  wolves:wolf thieves:thief mice:mouse geese:goose teeth:tooth feet:foot children:child people:person men:man women:woman
  snowmen:snowman buses:bus octopuses:octopus walruses:walrus lenses:lens quizzes:quiz canoes:canoe axes:axe ms:m
`);
/** Other spellings and short names of the same thing. */
const SAME = pairs(`
  television:tv telly:tv refrigerator:fridge photograph:photo picture:photo pic:photo cellphone:phone bicycle:bike
  airplane:plane aeroplane:plane pajama:pj pyjama:pj xmas:christmas doughnut:donut mum:mom mommy:mom veggie:vegetable
  hamburger:burger barbecue:bbq barbeque:bbq colour:color flavour:flavor neighbour:neighbor grey:gray mould:mold tyre:tire
  jewellery:jewelry yoghurt:yogurt favourite:favorite armour:armor tumour:tumor odour:odor chilli:chili catsup:ketchup
  omelet:omelette theatre:theater mayonnaise:mayo hippopotamus:hippo rhinoceros:rhino ur:your u:you doctor:dr mister:mr
  mount:mt saint:st captain:capt capn:capt film:movie automobile:car kid:child trash:garbage rubbish:garbage medicine:med
  sofa:couch duct:duck tic:tik clause:claus rainy:rain snowy:snow sunny:sun sunshine:sun cloudy:cloud windy:wind stormy:storm
  foggy:fog one:1 two:2 three:3 four:4 five:5 six:6 seven:7 eight:8 nine:9 ten:10
`);
/** Different words that are one letter apart: never taken for a typo. */
const NOT_TYPOS = new Set(
  list(`
  painter/printer iceland/ireland batter/butter better/butter batter/better lighting/lightning garage/garbage racket/rocket
  diner/dinner super/supper diving/driving singing/swinging market/marker scooter/shooter slider/spider sewing/swing
  hammer/hamper staple/stapler flight/fright angel/angle later/latter sneaker/speaker waiter/writer boxer/boxing
  sprinkle/sprinkler lather/leather mr/mrs cannon/canon
`),
);
/** "sleeping" is "sleep", but an "earring" isn't an "ear". */
const NOT_ING = /^(earring|wedding|pudding|stuffing|evening|morning|ceiling|building|dressing|sibling|dumpling|duckling|lightning)$/;
/** Words that say nothing: anywhere but the end, and at the start ("go to sleep"). */
const FILLER = /^(a|an|the|my|your|his|her|their|our|ur|some)$/;
const LEAD = /^(do|doing|be|being|have|having|go|going|to|how|feeling|im)$/;

/** One word, the same whether it's one or many: "berries" and "berry", "dishes" and "dish". */
function singular(word: string): string {
  const known = PLURALS.get(word);
  if (known) return known;
  if (/(ch|sh|x|ss|zz)es$/.test(word) || (word.endsWith("oes") && word.length > 5)) return word.slice(0, -2);
  // ("TVs" too: two consonants aren't a word that ends in "s".)
  if ((word.length > 3 && /[^s]s$/.test(word)) || (/^[^aeiouy\d]{2}s$/.test(word) && word !== "mrs")) return word.slice(0, -1);
  return word;
}

/** An answer's words: no capitals, accents, punctuation, plurals, "and", or "a", "the" or "my" at the start. */
function wordsOf(text: string): string[] {
  const words = text
    .normalize("NFD")
    // Only from Latin letters: in Japanese or Hindi, a mark makes it another letter.
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC")
    .toLowerCase()
    .replace(/&/g, " and ")
    // (And the hidden marks some emoji have.)
    .replace(/['’.]|\ufe0f|\u20e3/gu, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .replace(/^(a|an|the|my|your|some) (?=.)/, "")
    .split(" ");
  // "mac and cheese", "mac n cheese"
  return words.filter((w, i) => !(i > 0 && i < words.length - 1 && (w === "and" || w === "n"))).map(singular);
}

/** "berry" and "berrie(s)", wherever the spaces are ("cookiedough"). */
const joined = (words: string[]) => words.join("").replace(/ie/g, "y");

/** An answer as it's compared. (One that's only an emoji has no letters: it's compared as it is.) */
const answerKey = (text: string): string => joined(wordsOf(text)) || text.replace(/\ufe0f|\p{EMod}/gu, "").trim();

/** One letter added, missing, wrong, or two swapped. */
function oneMistake(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

const digits = (s: string) => s.replace(/\D+/g, " ").trim();
const undoubled = (s: string) => s.replace(/(.)\1/gu, "$1");

/**
 * Whether they're the same but for a typo, which is never in the first letter ("carrot", "parrot"). `phrase`: words of a
 * longer answer, so shorter ones can have one too.
 */
function typo(a: string, b: string, phrase = false): boolean {
  if (a[0] !== b[0] || digits(a) !== digits(b) || NOT_TYPOS.has([a, b].sort().join("/"))) return false;
  const [short, long] = [Math.min(a.length, b.length), Math.max(a.length, b.length)];
  // Doubled letters are the easiest to get wrong ("brocolli"), so they're as good as single.
  if (undoubled(a) === undoubled(b)) return long >= 5;
  // "Baking" and "biking", "parking" and "packing": one letter is the whole difference.
  if (short === long && long < 9 && a.endsWith("ing") && b.endsWith("ing")) return false;
  // Short words can have a letter too many or too few, but not a different one ("new car", "new cat").
  return (short >= 6 || (phrase && (long >= 5 || (short >= 3 && short < long)))) && oneMistake(a, b);
}

const usual = (word: string) => SAME.get(word) ?? word;
/** "swimming" → "swim". */
const stem = (word: string) =>
  word.length > 5 && /[aeiouy].*ing$/.test(word) && !NOT_ING.test(word) ? word.slice(0, -3).replace(/([^aeiouls])\1$/, "$1") : word;

function sameWord(a: string, b: string, phrase: boolean): boolean {
  const [x, y] = [usual(a), usual(b)];
  if (x === y || typo(a, b, phrase)) return true;
  const [s, t] = [stem(x), stem(y)];
  // ("baking" is "bake")
  const bare = (word: string) => word.replace(/(e|y)$/, "");
  return (s !== x || t !== y) && bare(s) === bare(t);
}

/** Whether two answers are the same. */
export function sameAnswer(a: string, b: string): boolean {
  if (answerKey(a) === answerKey(b)) return true;
  const [p, q] = [a, b].map((text) => {
    const words = wordsOf(text).filter((w, i, all) => i === all.length - 1 || !FILLER.test(w));
    while (words.length > 1 && LEAD.test(words[0]!)) words.shift();
    return words;
  }) as [string[], string[]];
  const [j, k] = [joined(p.map(usual)), joined(q.map(usual))];
  if (!j || !k) return false; // (Only emoji or symbols.)
  if (j === k) return true;
  // A space more or less. (As typed too: "reciept" has two letters swapped, which `joined` doesn't show.)
  if (p.length !== q.length) return typo(joined(p), joined(q)) || typo(p.join(""), q.join(""));
  const same = (v: string[], w: string[]) => v.every((x, i) => sameWord(x, w[i]!, v.length > 1));
  // "nail biting" and "biting nails"
  return same(p, q) || ([...p, ...q].some((w) => stem(w) !== w) && same(p.map(stem).sort(), q.map(stem).sort()));
}
