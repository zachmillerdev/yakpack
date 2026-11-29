// Checks on the real women list (data/women.json, built by scripts/her-name/build.mjs): famous women are findable
// the ways people type them, lone surnames and men aren't, and every category is there and big enough. Rerun after
// every rebuild: a change in how Wikidata stores names once dropped hundreds of women (Beyoncé among them).
import { describe, expect, it } from "vitest";
import file from "./data/women.json";
import { parseWomen, type WomenFile } from "./women";
import { CATEGORIES } from "./categories";

const women = parseWomen(file as unknown as WomenFile);
const find = (s: string) => women.find(s)?.name ?? null;

/** Categories we chose to keep although they're small (US first ladies, say). */
const SMALL_OK = new Set(["comedians", "us-first-ladies", "oscar-actresses"]);

describe("the women list", () => {
  it("has about 72,000 women, most read first", () => {
    expect(women.all.length).toBeGreaterThan(65_000);
    expect(women.all.slice(0, 1000).map((w) => w.name)).toEqual(expect.arrayContaining(["Taylor Swift", "Marie Curie"]));
  });

  it.each([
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
  ])("finds %j", (typed, name) => {
    expect(find(typed)).toBe(name);
  });

  it.each(["Curie", "Williams", "Obama", "Kardashian", "Albert Einstein", "Elvis Presley", "Barack Obama", "Queen", "Joe Sacco"])(
    "doesn't count %j",
    (typed) => {
      expect(find(typed)).toBeNull();
    },
  );
});

describe("the categories", () => {
  it.each(CATEGORIES.filter((c) => !c.retired).map((c) => [c.id]))("%s is in the list and big enough", (id) => {
    const ranks = women.categories.get(id) ?? [];
    expect(ranks.length).toBeGreaterThanOrEqual(SMALL_OK.has(id) ? 40 : 1000);
  });

  it.each([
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
    ["born-1970-1989", "Reese Witherspoon"],
    ["born-1980s", "Beyoncé"],
    ["born-1970s", "Angelina Jolie"],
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
    ["actress-models", "Megan Fox"],
    ["singer-instrumentalists", "Taylor Swift"],
    ["british-actresses", "Florence Pugh"],
    ["american-singers", "Taylor Swift"],
    ["american-athletes", "Serena Williams"],
    ["royalty-before-1800", "Marie Antoinette"],
    ["actresses-1990-later", "Zendaya"],
    ["singers-1990-later", "Olivia Rodrigo"],
    ["born-2000-later", "Jenna Ortega"],
    ["born-1950s", "Madonna"],
    ["born-1960s", "Nicole Kidman"],
    ["died-2010s", "Whitney Houston"],
    ["three-names", "Sarah Jessica Parker"],
    ["three-names", "Jamie Lee Curtis"],
    ["hyphenated-surnames", "Catherine Zeta-Jones"],
    ["hyphenated-surnames", "Alexandria Ocasio-Cortez"],
    ["hyphenated-surnames", "Johanna van Gogh-Bonger"],
    ["word-first-names", "Dolly Parton"],
    ["word-first-names", "Grace Kelly"],
  ])("%s includes %s", (id, name) => {
    const w = women.find(name)!;
    expect(women.categories.get(id)).toContain(w.rank);
  });

  // Wikidata's loose records, and the rules that keep them out: "university teacher" among the doctors and nurses, an
  // ex-wife from before the presidency, a mayor's or a writers' club president's wife, a title by marriage or an honour,
  // a memoir, a Polish subject of the Russian Empire, and hand fixes.
  it.each([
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
    ["actresses-1990-later", "Taylor Swift"],
    ["three-names", "Joan of Arc"],
    ["three-names", "Summer H. Howell"],
    ["three-names", "Taylor Swift"],
    ["hyphenated-surnames", "Charlotte of Mecklenburg-Strelitz"],
    ["word-first-names", "Scarlett Johansson"],
    ["word-first-names", "Taylor Swift"],
  ])("%s leaves out %s", (id, name) => {
    const w = women.find(name)!;
    expect(women.categories.get(id)).not.toContain(w.rank);
  });
});
