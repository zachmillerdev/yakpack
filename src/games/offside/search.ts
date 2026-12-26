// Finding a player by typing: the order they're suggested in, and the other names people type for them. The data has one
// name each, as Transfermarkt writes it ("Daniel Carvajal").
import type { PickOption } from "../ballpark/pickers";
import type { Player } from "./data";

/** First names and their short forms: a player with one is found by the others too ("Dani Carvajal", "Daniel Alves"). */
const SHORT_FORMS: Record<string, string[]> = {
  alejandro: ["alex", "ale"],
  alexander: ["alex"],
  alexandre: ["alex"],
  andrew: ["andy"],
  anthony: ["tony"],
  antonio: ["toni"],
  benjamin: ["ben"],
  christopher: ["chris"],
  daniel: ["dani", "danny"],
  dominic: ["dom"],
  eduardo: ["edu"],
  emiliano: ["emi"],
  francisco: ["fran"],
  gabriel: ["gabi"],
  ignacio: ["nacho"],
  javier: ["javi"],
  jonathan: ["jon", "jonny"],
  joseph: ["joe"],
  joshua: ["josh"],
  junior: ["jr"],
  leonardo: ["leo"],
  lionel: ["leo"],
  manuel: ["manu"],
  matthew: ["matt", "matty"],
  maximilian: ["max"],
  michael: ["mike"],
  mohamed: ["mo", "mohammed"],
  mohammed: ["mo"],
  nicolas: ["nico"],
  oliver: ["ollie", "oli"],
  philip: ["phil"],
  rafael: ["rafa"],
  robert: ["rob", "bobby"],
  samuel: ["sam"],
  santiago: ["santi"],
  sergio: ["sergi"],
  stephen: ["steve"],
  steven: ["steve"],
  thomas: ["tom", "tommy"],
  vinicius: ["vini"],
  william: ["will"],
};

/** Nicknames, and names that aren't in the one we have, by that name. */
export const NICKNAMES: Record<string, string[]> = {
  Alisson: ["Alisson Becker"],
  "Cristiano Ronaldo": ["CR7"],
  "Ederson (born 1993)": ["Ederson Moraes"],
  "Emiliano Martínez": ["Dibu Martínez"],
  Chicharito: ["Javier Hernández"],
  "Kevin De Bruyne": ["KDB"],
  "Khvicha Kvaratskhelia": ["Kvara"],
  Neymar: ["Neymar Jr", "Neymar Junior"],
  "Pierre-Emerick Aubameyang": ["Auba"],
  "Robert Lewandowski": ["Lewy"],
  "Sergio Agüero": ["Kun Agüero"],
  "Trent Alexander-Arnold": ["TAA"],
  "Vinicius Junior": ["Vini Jr"],
  "Virgil van Dijk": ["VVD"],
};

/** Every first name's other forms, both ways round. */
const FORMS = new Map<string, string[]>();
for (const [long, shorts] of Object.entries(SHORT_FORMS)) {
  for (const short of shorts) {
    FORMS.set(long, [...(FORMS.get(long) ?? []), short]);
    FORMS.set(short, [...(FORMS.get(short) ?? []), long]);
  }
}

/** Letters some people spell out: "Mueller", "Oezil", "Soerloth". */
const SPELLED_OUT: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ø: "oe", å: "aa" };

/** Lowercase, no accents: "José" → "jose". */
const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** A name without what tells it from another player's: "Danilo (born 1991)" → "Danilo". */
const bare = (name: string) => name.replace(/ \([^)]*\)$/, "");

/** The other ways people type a player's name, nicknames aside. */
function otherNames(p: Player): string[] {
  const name = bare(p.name);
  const [first = "", ...rest] = name.split(" ");
  const out: string[] = [];
  if (rest.length) for (const form of FORMS.get(plain(first)) ?? []) out.push([form, ...rest].join(" "));
  const spelled = name.normalize("NFC").replace(/[äöüøå]/gi, (c) => SPELLED_OUT[c.toLowerCase()]!);
  if (spelled !== name) out.push(spelled);
  if (/['’]/.test(name)) out.push(name.replace(/['’]/g, "")); // "Ngolo Kante"
  if (p.traits.n === "KR" && rest.length) out.push([...rest, first].join(" ")); // "Son Heung-min"
  return out;
}

/**
 * How well known a player is, roughly: their peak value in millions, Champions League games and league titles. A mix,
 * because a round can ask for the most of any one of them, and the order of the suggestions would give it away.
 */
const fame = (p: Player) => p.peakValue / 1e6 + p.clApps + 5 * p.titles;

/**
 * The players as a list to search, best known first. Another name that two players share, or that's someone else's real
 * name or nickname, is left out: a pick is final, so it must never be the wrong one.
 */
export function searchList(players: Player[]): PickOption[] {
  const uses = new Map<string, number>();
  const use = (name: string) => uses.set(name, (uses.get(name) ?? 0) + 1);
  const nicknames = new Set(Object.values(NICKNAMES).flat().map(plain));
  const listed = players.map((p) => {
    const others = otherNames(p).filter((n) => !nicknames.has(plain(n)));
    return { p, others: [...new Map([...(NICKNAMES[p.name] ?? []), ...others].map((n) => [plain(n), n])).values()] };
  });
  for (const { p, others } of listed) [bare(p.name), ...others].forEach((n) => use(plain(n)));
  return listed
    .sort((a, b) => fame(b.p) - fame(a.p))
    .map(({ p, others }) => ({
      id: p.id,
      name: p.name,
      aliases: others.filter((n) => uses.get(plain(n)) === 1),
      // "Éderson", when there's an "Ederson (born 1993)": typing "ederson" could mean either.
      ...(p.name === bare(p.name) && uses.get(plain(p.name))! > 1 && { ambiguous: true }),
    }));
}
