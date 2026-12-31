// Checks on the real women list (data/women.json, built by scripts/her-name/build.mjs): famous women are findable
// the ways people type them, lone surnames and men aren't, and every category is there and big enough. Rerun after
// every rebuild: a change in how Wikidata stores names once dropped hundreds of women (Beyoncé among them).
import { describe, expect, it } from "vitest";
import featured from "./data/featured.json";
import file from "./data/women.json";
import { parseWomen, type WomenFile } from "./women";
import { CATEGORIES } from "./categories";
import { TIERS } from "./settings";

const women = parseWomen(file as unknown as WomenFile);
const find = (s: string) => women.find(s)?.name ?? null;
/** Whether the woman a name finds is in a category (throws if nobody's found, which is a broken test). */
const inCategory = (id: string, name: string) => {
  const w = women.find(name);
  if (!w) throw new Error(`No one found for ${name}`);
  return (women.categories.get(id) ?? []).includes(w.rank);
};

/** A category under 1,000 women needs about 100 above Deep cut (TIERS[2].upTo, the top 6,000) instead. */
const WELL_KNOWN = 90;
/** Small on purpose although few are well known: closed lists people learn, films and jobs they can place, a first name. */
const CLOSED_LISTS = new Set([
  "us-first-ladies",
  "harry-potter",
  "bond",
  "star-wars",
  "rappers",
  "billionaires",
  "ran-for-president",
  "named-jennifer",
  "horror-story",
  "the-office",
  "black-mirror",
  "batman",
  "tarantino",
  "halftime",
]);
/** The shortest of all, as long as people know plenty of them. */
const CASTS = new Set(["friends", "white-lotus", "game-of-thrones"]);

describe("the women list", () => {
  it("has about 72,000 women, best known first", () => {
    expect(women.all.length).toBeGreaterThan(65_000);
    expect(women.all.slice(0, 1000).map((w) => w.name)).toEqual(expect.arrayContaining(["Taylor Swift", "Marie Curie"]));
  });

  it("goes by who comes to mind, not just who's read about", () => {
    const tiers = (names: string[]) => names.map((n) => `${n}: ${women.find(n)?.tier}`);
    const household = ["Oprah Winfrey", "Michelle Obama", "Rosa Parks", "Serena Williams", "Marie Curie", "Taylor Swift"];
    expect(tiers(household)).toEqual(household.map((n) => `${n}: 0`));
    // Among the 200 most read in October 2026, for a new film or show or the news.
    for (const n of ["Neha Bora", "Christa Pike", "Callina Liang", "Linda Cardellini"]) expect(women.find(n)?.tier, n).toBeGreaterThan(0);
  });

  it("has each woman once", () => {
    // Twice, a guess finds the first copy, which may miss categories the second has (Marilyn Monroe, Died before 40).
    const ids = women.all.map((w) => w.id);
    expect(ids.length - new Set(ids).size).toBe(0);
  });

  it("finds famous women the ways people type them", () => {
    const cases = [
      ["Beyonce", "Beyoncé"],
      ["Beyoncé Knowles", "Beyoncé"],
      ["Kamala Harris", "Kamala Harris"],
      ["kamala haris", "Kamala Harris"],
      ["Oprah Winfrey", "Oprah Winfrey"],
      ["Oprah", "Oprah Winfrey"],
      ["Cher", "Cher"],
      ["Zendaya", "Zendaya"],
      ["Rihanna", "Rihanna"],
      ["Lady Gaga", "Lady Gaga"],
      ["Madonna", "Madonna"],
      ["Marie Curie", "Marie Curie"],
      ["Serena Willams", "Serena Williams"],
      ["Michele Obama", "Michelle Obama"],
      ["Frida Kahlo", "Frida Kahlo"],
      ["Cleopatra", "Cleopatra"],
      ["Mother Teresa", "Mother Teresa"],
      ["Malala Yousafzai", "Malala Yousafzai"],
      ["Joan of Arc", "Joan of Arc"],
      ["Rosa Parks", "Rosa Parks"],
      ["Harriet Tubman", "Harriet Tubman"],
      ["Amelia Earhart", "Amelia Earhart"],
      ["Jane Austen", "Jane Austen"],
      ["Ada Lovelace", "Ada Lovelace"],
      ["Simone Biles", "Simone Biles"],
      ["Angela Merkel", "Angela Merkel"],
      ["Ruth Bader Ginsburg", "Ruth Bader Ginsburg"],
      ["Greta Thunberg", "Greta Thunberg"],
      // Recorded on Wikidata as trans women, or added by hand (scripts/her-name/people.mjs).
      ["Laverne Cox", "Laverne Cox"],
      ["Chelsea Manning", "Chelsea Manning"],
      ["Miley Cyrus", "Miley Cyrus"],
      ["Olivia Colman", "Olivia Colman"],
    ];
    expect(
      cases.filter(([typed, name]) => find(typed) !== name).map(([typed, name]) => `${typed} → ${find(typed)} (should be ${name})`),
    ).toEqual([]);
  });

  it("doesn't count lone surnames, men or vague names", () => {
    const typed = ["Curie", "Williams", "Obama", "Kardashian", "Albert Einstein", "Elvis Presley", "Barack Obama", "Queen", "Joe Sacco"];
    expect(typed.filter((t) => find(t) !== null).map((t) => `${t} → ${find(t)}`)).toEqual([]);
    // A famous woman's first name isn't someone obscure who goes by it.
    expect(["Kate", "Taylor", "Hillary", "Jane", "Venus"].map(find)).toEqual([null, null, null, null, null]);
  });

  it("calls everyone by her name, not her article's title when that's an event", () => {
    expect(women.all.filter((w) => /^(Murder|Death|Suicide|Killing|Kidnapping|Trial)\b.* of /.test(w.name)).map((w) => w.name)).toEqual([]);
    for (const name of ["Christine Chubbuck", "Aruna Shanbaug", "Marie Van Brittan Brown"]) expect(find(name)).toBe(name);
  });
});

describe("the categories", () => {
  it("doesn't take a cheerleader for an athlete, or feature an actress, singer or model as one", () => {
    expect(inCategory("athletes", "Teri Hatcher")).toBe(false);
    expect(inCategory("american-athletes", "Teri Hatcher")).toBe(false);
    // Still an answer, since she's done a sport, but not the Woman of the day for it.
    expect(inCategory("athletes", "Brenda Song")).toBe(true);
    const performers = new Set(["actresses", "singers", "models"].flatMap((id) => women.categories.get(id)!.map((r) => women.all[r].id)));
    const wrong = CATEGORIES.filter((c) => [c.group].flat().includes("sport")).flatMap((c) => {
      const picks = (featured as unknown as Record<string, [number, string][]>)[c.id];
      expect(picks.length, c.id).toBeGreaterThan(5);
      return picks.filter(([id]) => performers.has(id)).map(([, title]) => `${c.id}: ${title}`);
    });
    expect(wrong).toEqual([]);
  });

  it("has every category in the list, and big enough", () => {
    const small = CATEGORIES.filter((c) => !c.retired).filter((c) => {
      const ranks = women.categories.get(c.id) ?? [];
      if (CLOSED_LISTS.has(c.id)) return ranks.length < 40;
      if (CASTS.has(c.id)) return ranks.filter((r) => r < TIERS[2].upTo).length < 15;
      if (ranks.length < 1000) return ranks.filter((r) => r < TIERS[2].upTo).length < WELL_KNOWN;
      return false;
    });
    expect(small.map((c) => `${c.id}: ${(women.categories.get(c.id) ?? []).length} women`)).toEqual([]);
  });

  it("includes women who belong", () => {
    const cases = [
      ["scientists", "Marie Curie"],
      ["politicians", "Angela Merkel"],
      ["us-first-ladies", "Michelle Obama"],
      ["oscar-actresses", "Meryl Streep"],
      ["tennis", "Serena Williams"],
      ["born-before-1500", "Cleopatra"],
      ["american", "Kamala Harris"],
      ["medicine", "Florence Nightingale"],
      ["us-first-ladies", "Martha Washington"],
      ["leaders-spouses", "Michelle Obama"],
      ["royalty", "Diana, Princess of Wales"],
      ["writers", "Jane Austen"],
      ["writers", "Anne Frank"],
      ["russian", "Catherine the Great"],
      ["russian", "Maria Sharapova"],
      // Worked out from the list itself (scripts/her-name/derived.mjs).
      ["born-1940-1959", "Madonna"],
      ["born-1960-1979", "Reese Witherspoon"],
      // Her birth year was once a century out on Wikidata.
      ["born-1960-1979", "Kathryn Hahn"],
      // Hers still is (BIRTH_YEARS in scripts/her-name/people.mjs).
      ["born-1990s", "Jane de Leon"],
      ["born-1990-later", "Jane de Leon"],
      ["born-1990s", "Zendaya"],
      ["born-1980s", "Beyoncé"],
      ["alive-over-80", "Helen Mirren"],
      ["died-2020s", "Elizabeth II"],
      ["one-name", "Cher"],
      ["one-name", "Zendaya"],
      ["matching-initials", "Marilyn Monroe"],
      ["matching-initials", "Kim Kardashian"],
      ["letter-m", "Marilyn Monroe"],
      ["letter-e", "Élisabeth Borne"],
      ["letter-a", "Princess Anne"],
      ["letter-d", "Diana, Princess of Wales"],
      ["actress-singers", "Dolly Parton"],
      ["actress-singers", "Anne Hathaway"],
      ["actress-singers", "Lady Gaga"],
      ["british-actresses", "Florence Pugh"],
      ["american-singers", "Taylor Swift"],
      ["american-athletes", "Serena Williams"],
      ["royalty-before-1800", "Marie Antoinette"],
      ["actresses-1990-later", "Zendaya"],
      ["singers-1990-later", "Olivia Rodrigo"],
      ["born-2000-later", "Jenna Ortega"],
      ["died-2010s", "Whitney Houston"],
      ["three-names", "Sarah Jessica Parker"],
      ["three-names", "Jamie Lee Curtis"],
      ["three-names", "Catherine Zeta-Jones"],
      ["three-names", "Catherine of Aragon"],
      ["three-names", "Joan of Arc"],
      ["hyphenated-surnames", "Catherine Zeta-Jones"],
      ["hyphenated-surnames", "Alexandria Ocasio-Cortez"],
      ["hyphenated-surnames", "Johanna van Gogh-Bonger"],
      ["word-first-names", "Dolly Parton"],
      ["word-first-names", "Grace Kelly"],
      ["word-first-names", "January Jones"],
      ["american-pop-singers", "Taylor Swift"],
      ["american-businesswomen", "Martha Stewart"],
      ["died-before-40", "Marilyn Monroe"],
      // Kinds of singer, presenter, lawyer and activist, not only the general ones.
      ["singers", "Maria Callas"],
      ["american-singers", "Aaliyah"],
      ["broadcasters", "Megyn Kelly"],
      ["broadcasters", "Erin Andrews"],
      ["broadcasters", "Rachel Maddow"],
      ["dancers", "Shakira"],
      ["models", "Gigi Hadid"],
      ["law", "Margaret Thatcher"],
      ["activists", "Laverne Cox"],
      ["activists", "Frances Haugen"],
      ["composers", "Alice Coltrane"],
      ["british", "Sade"],
      ["american-singers", "Janet Jackson"],
      // Business executives and CEOs, not only "businessperson" and "entrepreneur".
      ["american-businesswomen", "Elizabeth Holmes"],
      ["american-businesswomen", "Marissa Mayer"],
      ["american-businesswomen", "Mary Barra"],
      ["american-politicians", "Kamala Harris"],
      ["models-1990-later", "Gigi Hadid"],
      ["oscar-nominees", "Meryl Streep"],
      ["oscar-nominees", "Amy Adams"],
      ["grammy-winners", "Beyoncé"],
      // Wikidata files most Grammys apart from "Grammy Award", which left these out.
      ["grammy-winners", "Britney Spears"],
      ["grammy-winners", "Cardi B"],
      ["grammy-winners", "Carrie Underwood"],
      ["grammy-winners", "Amy Winehouse"],
      // From Wikipedia's lists and casts (scripts/her-name/lists.mjs).
      ["marvel", "Scarlett Johansson"],
      ["marvel", "Halle Berry"],
      ["marvel", "Hailee Steinfeld"],
      ["star-wars", "Carrie Fisher"],
      ["star-wars", "Daisy Ridley"],
      ["harry-potter", "Emma Watson"],
      ["harry-potter", "Evanna Lynch"],
      ["harry-potter", "Katherine Waterston"],
      ["bond", "Ursula Andress"],
      ["bond", "Judi Dench"],
      ["horror", "Jamie Lee Curtis"],
      ["horror", "Neve Campbell"],
      ["christmas", "Zooey Deschanel"],
      ["christmas", "Candace Cameron Bure"],
      ["disney", "Idina Menzel"],
      ["disney", "Ellen DeGeneres"],
      ["snl", "Tina Fey"],
      ["snl", "Taylor Swift"],
      ["simpsons", "Yeardley Smith"],
      ["simpsons", "Lady Gaga"],
      ["sesame-street", "Sonia Manzano"],
      ["dwts", "Zendaya"],
      ["dwts", "Cheryl Burke"],
      ["hot-ones", "Jennifer Lawrence"],
      ["time-cover", "Taylor Swift"],
      ["walk-of-fame", "Marilyn Monroe"],
      ["rappers", "Nicki Minaj"],
      ["job-surnames", "Elizabeth Taylor"],
      ["job-surnames", "Sabrina Carpenter"],
      ["place-names", "Paris Hilton"],
      ["place-names", "Sofía Vergara"],
      ["place-names", "Catherine of Aragon"],
      ["color-names", "Betty White"],
      ["color-names", "Whoopi Goldberg"],
      ["married-actor", "Jennifer Aniston"],
      ["child-stars", "Shirley Temple"],
      ["child-stars", "Judy Garland"],
      ["child-stars", "Emma Watson"],
      ["child-stars", "Raven-Symoné"],
      // Added by hand to the women (people.mjs), so the lists have to look for her too.
      ["child-stars", "Miley Cyrus"],
      ["number-ones", "Miley Cyrus"],
      ["number-ones", "Mariah Carey"],
      ["number-ones", "Adele"],
      ["number-ones", "Kelly Rowland"],
      ["girl-groups", "Beyoncé"],
      ["girl-groups", "Victoria Beckham"],
      ["girl-groups", "Diana Ross"],
      ["girl-groups", "Lisa Lopes"],
      ["girl-groups", "Jennie"],
      ["girl-groups", "Patti LaBelle"],
      ["girl-groups", "Belinda Carlisle"],
      ["billionaires", "Oprah Winfrey"],
      ["billionaires", "Taylor Swift"],
      ["billionaires", "Elizabeth Holmes"],
      ["ran-for-president", "Hillary Clinton"],
      ["ran-for-president", "Kamala Harris"],
      ["ran-for-president", "Sarah Palin"],
      ["ran-for-president", "Geraldine Ferraro"],
      ["ran-for-president", "Shirley Chisholm"],
      ["president-surnames", "Janet Jackson"],
      ["president-surnames", "Marilyn Monroe"],
      ["president-surnames", "Michelle Obama"],
      ["president-surnames", "Helena Bonham Carter"],
      ["president-surnames", "Hannah Van Buren"],
      ["palindrome-first-names", "Anna Kendrick"],
      ["palindrome-first-names", "Ava Gardner"],
      ["palindrome-first-names", "Hannah Waddingham"],
      ["palindrome-first-names", "Elle Fanning"],
      ["named-jennifer", "Jennifer Lopez"],
      ["named-katherine", "Kate Winslet"],
      ["named-katherine", "Katy Perry"],
      ["named-katherine", "Kate Middleton"],
      ["named-katherine", "Cate Blanchett"],
      ["named-katherine", "Kathleen Turner"],
      ["named-katherine", "Caitlin Clark"],
      ["named-katherine", "Mary-Kate Olsen"],
      ["named-katherine", "Ekaterina Gordeeva"],
      ["mc-o-surnames", "Reba McEntire"],
      ["mc-o-surnames", "Rosie O'Donnell"],
      ["mc-o-surnames", "Rachel McAdams"],
      ["the-office", "Jenna Fischer"],
      ["the-office", "Kathy Bates"],
      // On one episode's own list of guests, and in the film they watch.
      ["the-office", "Beth Grant"],
      ["the-office", "Jessica Alba"],
      ["black-mirror", "Miley Cyrus"],
      ["black-mirror", "Gugu Mbatha-Raw"],
      ["mens-names", "Drew Barrymore"],
      ["mens-names", "Billie Eilish"],
      ["mens-names", "Reese Witherspoon"],
      ["mens-names", "Stevie Nicks"],
      ["friends", "Courteney Cox"],
      ["friends", "Winona Ryder"],
      ["friends", "Christina Applegate"],
      ["horror-story", "Sarah Paulson"],
      ["horror-story", "Lady Gaga"],
      ["white-lotus", "Jennifer Coolidge"],
      ["white-lotus", "Parker Posey"],
      ["game-of-thrones", "Emilia Clarke"],
      ["game-of-thrones", "Maisie Williams"],
      ["batman", "Michelle Pfeiffer"],
      ["batman", "Halle Berry"],
      ["batman", "Vivica A. Fox"],
      ["tarantino", "Uma Thurman"],
      ["tarantino", "Pam Grier"],
      ["halftime", "Janet Jackson"],
      ["halftime", "Rihanna"],
      // With their groups.
      ["halftime", "Fergie"],
      ["halftime", "Gwen Stefani"],
      ["snl", "Miley Cyrus"],
      ["walk-of-fame", "Miley Cyrus"],
    ];
    expect(cases.filter(([id, name]) => !inCategory(id, name)).map(([id, name]) => `${id} leaves out ${name}`)).toEqual([]);
  });

  // Wikidata's loose records, and the rules that keep them out: "university teacher" among the doctors and nurses, an
  // ex-wife from before the presidency, a mayor's or a writers' club president's wife, a title by marriage or an honour,
  // a memoir, a Polish subject of the Russian Empire, and hand fixes.
  it("leaves out women who don't", () => {
    const cases = [
      ["medicine", "Cate Blanchett"],
      ["medicine", "Hillary Clinton"],
      ["us-first-ladies", "Marla Maples"],
      ["leaders-spouses", "Cher"],
      ["leaders-spouses", "Marilyn Monroe"],
      ["royalty", "Jamie Lee Curtis"],
      ["royalty", "Maggie Smith"],
      ["writers", "Jenna Ortega"],
      ["russian", "Rosa Luxemburg"],
      ["french", "Jessica Alba"],
      ["japanese", "Leisha Hailey"],
      ["law", "Virginia Giuffre"],
      ["alive-over-80", "Marilyn Monroe"],
      ["alive-over-80", "Taylor Swift"],
      ["one-name", "Taylor Swift"],
      ["matching-initials", "Taylor Swift"],
      ["letter-p", "Princess Anne"],
      ["letter-t", "Marilyn Monroe"],
      ["british-actresses", "Meryl Streep"],
      ["american-singers", "Adele"],
      ["royalty-before-1800", "Elizabeth II"],
      ["born-2000-later", "Zendaya"],
      ["born-1990s", "Jenna Ortega"],
      ["born-1960-1979", "Madonna"],
      ["actresses-1990-later", "Taylor Swift"],
      ["three-names", "Summer H. Howell"],
      ["three-names", "Marie-Anne Paulze Lavoisier"],
      ["three-names", "Taylor Swift"],
      ["hyphenated-surnames", "Charlotte of Mecklenburg-Strelitz"],
      ["word-first-names", "Scarlett Johansson"],
      ["word-first-names", "Taylor Swift"],
      ["american-pop-singers", "Dua Lipa"],
      ["american-politicians", "Margaret Thatcher"],
      // A politician who was once a business executive.
      ["business", "Margaret Thatcher"],
      // Singer-songwriters stay out of Composers.
      ["composers", "Taylor Swift"],
      ["american-businesswomen", "Liz Cheney"],
      ["american-politicians", "Kate McKinnon"],
      ["models-1990-later", "Kate Moss"],
      ["oscar-nominees", "Zendaya"],
      ["grammy-winners", "Meryl Streep"],
      // Men in Black and Kingsman, whose comics Marvel came to own or print.
      ["marvel", "Linda Fiorentino"],
      // Wrote it, wasn't in it.
      ["harry-potter", "J. K. Rowling"],
      // A parody (Robot Chicken).
      ["star-wars", "Mila Kunis"],
      // A German dub, and a remake with actors on screen.
      ["disney", "Heidi Klum"],
      ["disney", "Emma Watson"],
      // Hosts it.
      ["dwts", "Tyra Banks"],
      ["job-surnames", "Taylor Swift"],
      ["place-names", "Taylor Swift"],
      ["color-names", "Taylor Swift"],
      ["child-stars", "Meryl Streep"],
      ["number-ones", "Meryl Streep"],
      // Fleetwood Mac's number one, not hers.
      ["number-ones", "Stevie Nicks"],
      ["girl-groups", "Taylor Swift"],
      // Linked from a group's article, never in one.
      ["girl-groups", "Aretha Franklin"],
      ["girl-groups", "Cher"],
      ["billionaires", "Meryl Streep"],
      // Forbes took it back.
      ["billionaires", "Kylie Jenner"],
      // Only convention votes for vice president.
      ["ran-for-president", "Gloria Steinem"],
      ["ran-for-president", "Barbara Jordan"],
      ["ran-for-president", "Michelle Obama"],
      ["president-surnames", "Taylor Swift"],
      ["palindrome-first-names", "Emma Stone"],
      ["palindrome-first-names", "Madam C. J. Walker"],
      ["named-jennifer", "Jenna Ortega"],
      ["named-katherine", "Karen Carpenter"],
      ["named-katherine", "Christina Aguilera"],
      ["named-katherine", "Kelly Clarkson"],
      ["mc-o-surnames", "Shirley MacLaine"],
      ["mc-o-surnames", "Mary McLeod Bethune"],
      ["mc-o-surnames", "Yoko Ono"],
      // Only mentioned in it, and only the director.
      ["the-office", "Nancy Pelosi"],
      ["black-mirror", "Jodie Foster"],
      ["mens-names", "Emma Stone"],
      // Only on Joey.
      ["friends", "Drea de Matteo"],
      // Someone the show has a character of.
      ["horror-story", "Amelia Earhart"],
      // House of the Dragon.
      ["game-of-thrones", "Olivia Cooke"],
      ["batman", "Margot Robbie"],
      // True Romance, which he only wrote.
      ["tarantino", "Patricia Arquette"],
      // The anthem, not the halftime show.
      ["halftime", "Whitney Houston"],
    ];
    expect(cases.filter(([id, name]) => inCategory(id, name)).map(([id, name]) => `${id} includes ${name}`)).toEqual([]);
  });

  it("grades the answers by how readily they come to mind for the question", () => {
    const tier = (id: string, name: string) => women.tierIn(id, women.find(name)!);
    // Famous for it, whatever her fame overall; and famous, but few would think of her here.
    expect(tier("harry-potter", "Emma Watson")).toBe(0);
    expect(tier("harry-potter", "Evanna Lynch")).toBeLessThan(women.find("Evanna Lynch")!.tier);
    expect(tier("star-wars", "Daisy Ridley")).toBe(0);
    expect(tier("horror", "Jamie Lee Curtis")).toBe(0);
    expect(tier("friends", "Lisa Kudrow")).toBe(0);
    expect(tier("game-of-thrones", "Emilia Clarke")).toBe(0);
    expect(tier("tarantino", "Uma Thurman")).toBe(0);
    expect(tier("horror", "Meryl Streep")).toBeGreaterThan(0);
    // Every graded category has answers at all five values, and few of the easiest.
    for (const id of Object.keys((file as unknown as WomenFile).grades!)) {
      const grades = women.categories.get(id)!.map((rank) => women.tierIn(id, women.all[rank]));
      const counts = TIERS.map((_, t) => grades.filter((g) => g === t).length);
      expect(Math.min(...counts), `${id}: ${counts.join(", ")}`).toBeGreaterThan(2);
      expect(counts[0], id).toBeLessThanOrEqual(25);
    }
  });
});
