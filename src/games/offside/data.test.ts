// Offside's data (built by scripts/offside/build.mjs from Wikipedia) and scoring rules. After a rebuild, these check the
// well-known players still match their official Premier League numbers, and every question's best answer is right.
import { describe, expect, it } from "vitest";
import {
  DAILY_QUESTIONS,
  FRIENDS_QUESTIONS,
  PLAYERS,
  filterOf,
  getDailyQuestion,
  getPlayer,
  knows,
  pickFits,
  pickPoints,
  questionLine,
  questionNote,
  questionTitle,
  roundOptions,
  ruleCell,
  statOf,
  bestSeasonName,
  ruleText,
  teamResult,
} from "./data";
import { FILTERS, filterIcon, filterLabel, fits, getFilter } from "./filters";
import { TEAM_SIZE, answerPoints, count, pickBand, shortCount } from "./settings";
import {
  LEAGUES_ABROAD,
  birthMonthDay,
  birthYear,
  careerTotals,
  clubSpells,
  heightCm,
  honourCount,
  lineup,
  matches,
  nations,
  playerOfTheMonth,
  positions,
  premierLeagueSeasons,
  premierLeagueTitles,
  seasonEurope,
  seasonLeague,
  seasonLinks,
  teamOfTheYear,
} from "../../../scripts/offside/parse.mjs";

describe("players", () => {
  it("has a couple of thousand, each once, all with 20+ games but a few famous ones", () => {
    expect(PLAYERS.length).toBeGreaterThan(2000);
    expect(new Set(PLAYERS.map((p) => p.id)).size).toBe(PLAYERS.length);
    expect(new Set(PLAYERS.map((p) => p.name)).size).toBe(PLAYERS.length);
    const few = PLAYERS.filter((p) => p.games < 20);
    expect(few.length).toBeLessThan(50);
    expect(few.every((p) => p.games > 0)).toBe(true);
    // Famous players with a short stay here (by their article's page views).
    expect(getPlayer("Gonzalo Higuaín")).toMatchObject({ games: 14, goals: 5 });
    expect(getPlayer("Henrik Larsson")).toMatchObject({ games: 7, goals: 1 });
  });

  it.each([
    ["Alan Shearer", { goals: 260, games: 441, titles: 1, clubs: 2 }],
    ["Steven Gerrard", { goals: 120, games: 504, titles: 0, clubs: 1 }],
    ["Wayne Rooney", { goals: 208, games: 491, titles: 5, clubs: 2 }],
    ["Ryan Giggs", { goals: 109, games: 632, titles: 13, clubs: 1 }],
    ["Frank Lampard", { goals: 177, games: 609, titles: 3, clubs: 3 }],
    ["Thierry Henry", { goals: 175, games: 258, titles: 2, clubs: 1 }],
    ["Gareth Barry", { goals: 53, games: 653, titles: 1, clubs: 4 }],
    ["Brede Hangeland", { games: 238, clubs: 2 }],
    // Whole-career stats: senior caps only (not Wales U21 or Great Britain's Olympic team), every European game, all honours.
    ["Ryan Giggs", { caps: 64, intlGoals: 12, europe: 157, careerGoals: 168, clTitles: 2, faCups: 4, leagueCups: 4 }],
    ["Steven Gerrard", { caps: 114, intlGoals: 21, europe: 129, clTitles: 1, faCups: 2, leagueCups: 3, goldenBoots: 0, pfa: 1 }],
    ["Thierry Henry", { caps: 123, intlGoals: 51, goldenBoots: 4, pfa: 2 }],
    ["Sergio Agüero", { caps: 101, leagueCups: 6, goldenBoots: 1 }],
    ["Mark Viduka", { caps: 43, europe: 54 }],
    // League titles abroad (Monaco, then Barcelona twice), Player of the Month awards and PFA Team of the Year picks.
    ["Thierry Henry", { titlesAbroad: 3, potm: 4, toty: 6 }],
    ["Steven Gerrard", { titlesAbroad: 0, potm: 6, toty: 8, careerApps: 749 }],
    ["Cristiano Ronaldo", { potm: 6 }],
    ["Didier Drogba", { potm: 0 }],
    // No statistics table: from the club-season articles.
    ["Frank Leboeuf", { goals: 17, clubs: 1, titles: 0 }],
    ["Giovanni van Bronckhorst", { titles: 1 }],
    // From transfermarkt-datasets: Premier League assists and yellow cards from 2012–13, transfer fees and peak value in €m.
    ["Kevin De Bruyne", { assists: 122 }],
    ["James Tarkowski", { yellows: 72 }],
    ["Romelu Lukaku", { fees: 353 }],
    ["Erling Haaland", { peakValue: 200 }],
  ])("%s has the right numbers", (id, stats) => {
    expect(getPlayer(id)).toMatchObject(stats);
  });
});

describe("Transfermarkt's numbers", () => {
  it.each(["Mathias Jørgensen", "Danilo (footballer, born July 1991)", "Jamie Mackie", "Eric Garcia (footballer, born 2001)"])(
    "finds %s under a nickname, another birthday or their name the other way round",
    (id) => {
      expect(getPlayer(id)!.unknown ?? []).not.toContain("fees");
    },
  );

  it("knows assists and yellow cards only for players who started here from 2012–13", () => {
    expect(getPlayer("Mohamed Salah")!.unknown ?? []).not.toContain("assists");
    for (const id of ["Frank Lampard", "Wayne Rooney", "Alan Shearer"]) {
      expect(getPlayer(id)!.unknown).toContain("assists");
      expect(getPlayer(id)!.unknown).toContain("yellows");
    }
    // So they can't be picked in those rounds.
    expect(knows(getPlayer("Frank Lampard")!, { most: "assists", limited: "titles", limit: 1 })).toBe(false);
  });
});

describe("unknown stats", () => {
  it("leaves a player out of rounds that need a stat their article doesn't give", () => {
    const missing = PLAYERS.find((p) => p.unknown?.includes("europe"))!;
    const round = { most: "goals" as const, limited: "europe" as const, limit: 0 };
    expect(knows(missing, round)).toBe(false);
    expect(roundOptions(round).some((o) => o.id === missing.id)).toBe(false);
    expect(roundOptions({ most: "goals", limited: "titles", limit: 0 }).some((o) => o.id === missing.id)).toBe(true);
  });

  it("leaves a player out of filter rounds their article can't settle, but lists everyone else, fitting or not", () => {
    const tall = { most: "goals" as const, filter: "6ft3-or-taller" };
    const unknown = PLAYERS.find((p) => p.traits.h == null)!;
    expect(knows(unknown, tall)).toBe(false);
    const options = new Set(roundOptions(tall).map((o) => o.id));
    expect(options.has(unknown.id)).toBe(false);
    expect(options.has("Peter Crouch")).toBe(true);
    expect(options.has("Jermain Defoe")).toBe(true);
  });
});

describe("traits", () => {
  it.each([
    ["Alan Shearer", { n: ["ENG"], p: "F", b: 1970, h: 183, s: [1992, 2005] }],
    ["Fernando Torres", { n: ["ESP"], p: "F", b: 1984, w: [2010], e: [2008, 2012] }],
    // Born in Brazil, played for Spain: both. Born in England, played for Ireland: both.
    ["Diego Costa", { n: ["BRA", "ESP"] }],
    ["Kevin Kilbane", { n: ["ENG", "IRL"] }],
    // A winger is a midfielder and a forward; a full-back is a defender; the main position is the first listed.
    ["Aaron Lennon", { p: "MF", h: 165 }],
    ["Gary Neville", { p: "D" }],
    ["Peter Crouch", { h: 201 }],
    ["Clint Dempsey", { n: ["USA"] }],
    // World Cup finals and semis played in: on the bench in the 1998 final doesn't count.
    ["Thierry Henry", { wf: [2006], ws: [1998, 2006] }],
    ["Robin van Persie", { wf: [2010], ws: [2010, 2014] }],
    ["Harry Kane", { ws: [2018, 2026] }],
    ["Paul Gascoigne", { ws: [1990] }],
  ])("%s is right", (id, traits) => {
    expect(getPlayer(id)!.traits).toMatchObject(traits);
  });

  it("knows most players' nations, positions, birth years and heights", () => {
    const share = (has: (p: (typeof PLAYERS)[number]) => boolean) => PLAYERS.filter(has).length / PLAYERS.length;
    expect(share((p) => !!p.traits.n?.length)).toBeGreaterThan(0.99);
    expect(share((p) => !!p.traits.p)).toBeGreaterThan(0.99);
    expect(share((p) => p.traits.b != null)).toBeGreaterThan(0.99);
    expect(share((p) => p.traits.h != null)).toBeGreaterThan(0.95);
  });

  it("reads a nation from categories and national teams, leaving out youth teams and clubs", () => {
    const table = [
      { code: "ESP", categories: ["Spanish"], teams: ["Spain"] },
      { code: "BRA", categories: ["Brazilian"], teams: ["Brazil"] },
    ];
    const text = `| nationalteam1 = [[Spain national under-21 football team|Spain U21]]
| nationalteam2 = [[Brazil national football team|Brazil]]
[[Category:Spanish footballers]]
[[Category:Real Madrid CF footballers]]`;
    expect(nations(text, table)).toEqual(["BRA", "ESP"]);
    expect(nations("[[Category:Real Madrid CF footballers]]", table)).toEqual([]);
  });

  it("reads a main position, a birth year and a height in any of the infobox's ways of writing them", () => {
    expect(positions("| position = [[Defender (association football)#Centre-back|Centre-back]], [[Midfielder]]")).toBe("D");
    expect(positions("| position = [[Winger (association football)|Winger]]")).toBe("MF");
    expect(positions("| position = \n| other = x")).toBe("");
    expect(birthYear("| birth_date = {{birth date and age|df=yes|1984|3|20}}")).toBe(1984);
    expect(heightCm("| height = {{convert|1.86|m|order=flip}}<ref>x</ref>")).toBe(186);
    expect(heightCm("| height = 1.75 m")).toBe(175);
    expect(heightCm("| height = {{height|ft=6|in=2}}")).toBe(188);
    expect(heightCm("| height = 5 ft 7 in")).toBe(170);
    expect(heightCm("| height = \n| position = x")).toBeNull();
  });
});

describe("questions", () => {
  it("has a best team of 5 under the limit for each Daily question, worth its best score", () => {
    expect(DAILY_QUESTIONS.length).toBeGreaterThanOrEqual(14);
    for (const q of DAILY_QUESTIONS) {
      const team = q.best.map((id) => getPlayer(id)!);
      expect(team, q.id).toHaveLength(TEAM_SIZE);
      expect(new Set(q.best).size, q.id).toBe(TEAM_SIZE);
      const result = teamResult(team, q);
      expect(result.offside, q.id).toBe(false);
      expect(result.score, q.id).toBe(q.bestScore);
      // With a filter, nobody left out who'd do better than the team's weakest.
      if (filterOf(q)) {
        const weakest = Math.min(...team.map((p) => statOf(p, q)));
        const better = PLAYERS.filter((p) => knows(p, q) && pickFits(p, q) && !q.best.includes(p.id) && statOf(p, q) > weakest);
        expect(
          better.map((p) => p.name),
          q.id,
        ).toEqual([]);
      }
    }
  });

  it("has the best single player for each question with friends", () => {
    for (const q of FRIENDS_QUESTIONS) {
      const ok = PLAYERS.filter((p) => knows(p, q) && (filterOf(q) ? pickFits(p, q) : p[q.limited!] <= q.limit!));
      const most = Math.max(...ok.map((p) => statOf(p, q)));
      expect(q.bestScore, q.id).toBe(most);
      expect(statOf(getPlayer(q.best[0])!, q), q.id).toBe(most);
    }
  });

  it("has filter rounds of every kind, in the Daily and with friends", () => {
    const kinds = (qs: typeof DAILY_QUESTIONS) => new Set(qs.map((q) => filterOf(q)?.trait).filter(Boolean));
    expect([...kinds(DAILY_QUESTIONS)].sort()).toEqual([
      "age",
      "born",
      "euros",
      "height",
      "nation",
      "played",
      "position",
      "titleSeasons",
      "window",
      "worldCup",
      "worldCupFinal",
      "worldCupSemi",
    ]);
    expect(kinds(FRIENDS_QUESTIONS).size).toBe(12);
    expect(FILTERS.every((f) => getFilter(f.id) === f)).toBe(true);
  });
});

describe("scoring", () => {
  it("counts nothing for picks that don't fit a filter, and says the team's offside", () => {
    const q = getDailyQuestion("goals-only-spanish")!;
    const team = ["Fernando Torres", "David Silva", "Diego Costa", "Juan Mata", "Thierry Henry"].map((id) => getPlayer(id)!);
    const result = teamResult(team, q);
    expect(result).toMatchObject({ used: 1, offside: true, total: result.score + 175 });
    // With friends: 0 for a pick that doesn't fit, out of 100 against the best otherwise.
    const friends = FRIENDS_QUESTIONS.find((f) => f.id === "goals-only-spanish")!;
    expect(pickPoints(getPlayer("Thierry Henry")!, friends)).toBe(0);
    expect(pickPoints(getPlayer("Fernando Torres")!, friends)).toBe(100);
  });

  it("counts nothing for the pick that would go over a limit, nor its share of the limit", () => {
    const q = { most: "goals", limited: "titles", limit: 3 } as const;
    // Kane 0 titles, Rooney 5 (over on his own), Giggs 13, Lampard 3, Shearer 1: Lampard fits, so Shearer is over.
    const team = ["Harry Kane", "Wayne Rooney", "Ryan Giggs", "Frank Lampard", "Alan Shearer"].map((id) => getPlayer(id)!);
    const result = teamResult(team, q);
    expect(result.offsidePicks).toEqual([false, true, true, false, true]);
    expect(result).toMatchObject({ used: 3, offside: true, score: 213 + 177 });
    // With friends: over the limit scores 0, under it out of 100 against the best.
    const friends = FRIENDS_QUESTIONS.find((f) => f.limited === "titles" && f.limit === 0)!;
    expect(pickPoints(getPlayer("Wayne Rooney")!, friends)).toBe(0);
    expect(pickPoints(getPlayer(friends.best[0])!, friends)).toBe(100);
    expect(answerPoints(50, 200)).toBe(25);
    expect(answerPoints(10, 0)).toBe(0);
  });

  it("colours a pick by how it compares with the best team's average pick", () => {
    expect(pickBand(160, 200)).toBe("high");
    expect(pickBand(100, 200)).toBe("middle");
    expect(pickBand(40, 200)).toBe("low");
  });
});

describe("seasons", () => {
  const round = (filter: string, most: "goals" | "games" = "goals") => ({ most, filter }) as const;

  it("counts only the round's seasons, at any club or one", () => {
    const aguero = getPlayer("Sergio Agüero")!;
    expect(statOf(aguero, round("season-2014"))).toBe(26);
    expect(ruleCell(aguero, round("season-2014"))).toBe("Man City");
    const rooney = getPlayer("Wayne Rooney")!;
    expect(statOf(rooney, round("man-utd-2004-2010"))).toBe(91);
    expect(ruleCell(rooney, round("man-utd-2004-2010"))).toBe("2004–10");
    expect(statOf(getPlayer("Alan Shearer")!, round("title-seasons"))).toBe(34);
    expect(ruleCell(getPlayer("Ryan Giggs")!, round("title-seasons"))).toBe("13");
    // A club's whole Premier League history.
    expect(statOf(rooney, round("club-everton"))).toBe(25);
    expect(ruleCell(rooney, round("club-everton"))).toBe("2002–18");
  });

  it("makes a pick who didn't play in the seasons offside, scoring nothing", () => {
    const suarez = getPlayer("Luis Suárez (Uruguayan footballer)")!;
    const q = round("season-2014");
    expect(pickFits(suarez, q)).toBe(false);
    expect(ruleCell(suarez, q)).toBe("—");
    expect(teamResult([suarez, getPlayer("Sergio Agüero")!], q)).toMatchObject({ total: 26, score: 26, offside: true });
  });

  it("counts by age on 1 August, from the birth day", () => {
    // Born 24 October 1985: 16 when 2002–03 started, still 20 when 2006–07 did.
    const rooney = getPlayer("Wayne Rooney")!;
    expect(rooney.traits.bd).toBe(1024);
    expect(ruleCell(rooney, round("under-21"))).toBe("2002–07");
    expect(statOf(getPlayer("Robbie Fowler")!, round("under-21"))).toBeGreaterThan(60);
    expect(statOf(getPlayer("Teddy Sheringham")!, round("over-33"))).toBeGreaterThan(50);
  });

  it("knows each player's best season and seasons with 10+ goals", () => {
    const shearer = getPlayer("Alan Shearer")!;
    expect(shearer.bestSeason).toBe(34);
    expect(bestSeasonName(shearer)).toBe("1994–95");
    expect(shearer.tenGoalSeasons).toBe(11);
    expect(getPlayer("Erling Haaland")!.bestSeason).toBe(36);
  });

  it("reads a birth day however the infobox writes it", () => {
    expect(birthMonthDay("| birth_date = {{birth date and age|df=yes|1984|3|20}}")).toBe(320);
    expect(birthMonthDay("| birth_date = 24 October 1985")).toBe(1024);
    expect(birthMonthDay("| birth_date = October 24, 1985 (age 40)")).toBe(1024);
    expect(birthMonthDay("| birth_date = 1985")).toBeNull();
  });

  it("names the rounds", () => {
    const label = (id: string) => filterLabel(getFilter(id)!);
    expect(label("season-2014")).toBe("2014–15 only");
    expect(label("seasons-2005-2015")).toBe("2005–06 to 2014–15");
    expect(label("man-utd-2004-2010")).toBe("Man Utd, 2004–05 to 2009–10");
    expect(label("under-21")).toBe("Before turning 21");
    expect(label("over-33")).toBe("After turning 33");
    expect(label("title-seasons")).toBe("Title-winning seasons only");
    expect(label("club-everton")).toBe("Everton only");
    expect(filterIcon(getFilter("club-everton")!)).toBe("👕");
    expect(questionTitle({ most: "bestSeason" })).toBe("Most Premier League goals in one season");
    expect(questionTitle({ most: "tenGoalSeasons" })).toBe("Most seasons with 10+ Premier League goals");
  });
});

describe("labels", () => {
  it("says a round's rule: a max, or a filter", () => {
    expect(ruleText({ limited: "titles", limit: 3 })).toBe("Max 3 Premier League titles");
    expect(ruleText({ filter: "spanish" })).toBe("Spanish players only");
    expect(FILTERS.map((f) => filterLabel(f))).toEqual(
      expect.arrayContaining([
        "Defenders only",
        "Born in the 1990s",
        "Born before 1970",
        "Under 5′8″",
        "6′3″ or taller",
        "Played in the 2000s",
        "World Cup winners",
        "Euros winners",
        "Played in a World Cup final",
        "Played in a World Cup semi",
      ]),
    );
  });

  it("shows what a pick is, in the filter's column", () => {
    const torres = getPlayer("Fernando Torres")!;
    const costa = getPlayer("Diego Costa")!;
    expect(ruleCell(torres, { filter: "spanish" })).toBe("🇪🇸");
    expect(ruleCell(costa, { filter: "brazilian" })).toBe("🇧🇷");
    expect(ruleCell(costa, { filter: "spanish" })).toBe("🇪🇸");
    expect(ruleCell(torres, { filter: "defenders" })).toBe("FWD");
    expect(ruleCell(getPlayer("Aaron Lennon")!, { filter: "midfielders" })).toBe("Winger");
    expect(ruleCell(torres, { filter: "born-1990s" })).toBe("1984");
    expect(ruleCell(getPlayer("Peter Crouch")!, { filter: "under-5ft8" })).toBe("6′7″");
    expect(ruleCell(torres, { filter: "played-2000s" })).toBe("2007–14");
    expect(ruleCell(getPlayer("Alan Shearer")!, { filter: "played-2000s" })).toBe("1992–2006");
    expect(ruleCell(torres, { filter: "world-cup-winners" })).toBe("2010");
    expect(ruleCell(getPlayer("Alan Shearer")!, { filter: "world-cup-winners" })).toBe("No");
    // Playing in the final counts as playing in a semi, even having missed the semi (Fàbregas in 2010).
    const cesc = getPlayer("Cesc Fàbregas")!;
    expect(ruleCell(cesc, { filter: "world-cup-final" })).toBe("2010");
    expect(ruleCell(cesc, { filter: "world-cup-semi" })).toBe("2010");
    expect(fits(cesc.traits, getFilter("world-cup-semi")!)).toBe(true);
    expect(ruleCell(getPlayer("Harry Kane")!, { filter: "world-cup-final" })).toBe("No");
    expect(ruleCell(getPlayer("Robin van Persie")!, { filter: "world-cup-semi" })).toBe("2010, 2014");
    expect(ruleCell(torres, { limited: "titles", limit: 0 })).toBe("0");
  });

  it("says what a number is in a few words, one or many", () => {
    expect(shortCount(208, "goals")).toBe("208 PL goals");
    expect(shortCount(1, "clubs")).toBe("1 PL club");
    expect(shortCount(1, "caps")).toBe("1 intl cap");
    expect(shortCount(2, "faCups")).toBe("2 FA Cups");
    expect(shortCount(1, "titlesAbroad")).toBe("1 title abroad");
    expect(shortCount(1, "toty")).toBe("1 TOTY pick");
    expect(shortCount(1, "pfa")).toBe("1 PFA POTY");
    expect(questionTitle({ most: "careerGoals" })).toBe("Most career goals (all competitions)");
    expect(questionTitle({ most: "europe" })).toBe("Most appearances in European competitions");
    expect(count(1, "europe")).toBe("1 appearance in European competitions");
    expect(questionTitle({ most: "assists" })).toBe("Most Premier League assists");
    expect(questionNote({ most: "assists" })).toBe("Starting from 2012–13");
    expect(questionNote({ most: "goals" })).toBeNull();
    expect(questionLine({ most: "yellows" })).toBe("Most Premier League yellow cards (starting from 2012–13)");
    expect(shortCount(353, "fees")).toBe("353 €m fees");
  });
});

describe("reading Wikipedia's tables", () => {
  const table = (rows: string) => `\n==Career statistics==\n{| class="wikitable"\n|-\n!Club!!Season!!Division!!Apps!!Goals\n${rows}\n|}\n`;

  it("reads a league written once for several seasons, and seasons in formatting wrappers", () => {
    const text = table(
      `|-\n|rowspan="3"|[[Fulham F.C.|Fulham]]\n|{{nowrap|[[2008–09 Fulham F.C. season|2008–09]]}}\n|rowspan="2"|[[Premier League]]\n|37||1\n|-\n|2009–10\n||32||1\n|-\n|2010–11\n|Championship\n|40||2`,
    );
    expect(premierLeagueSeasons(text)).toEqual([
      { season: 2008, club: "Fulham", apps: 37, goals: 1 },
      { season: 2009, club: "Fulham", apps: 32, goals: 1 },
    ]);
  });

  it("counts titles won as a player, not as a manager, nor awards or runners-up", () => {
    const text = `\n==Honours==\n===Player===\n'''Arsenal'''\n* [[Premier League]]: [[2001–02 FA Premier League|2001–02]], 2003–04\n* Premier League runner-up: 2004–05\n* Premier League Golden Boot: 2005–06\n===Manager===\n* Premier League: 2025–26\n==References==\n`;
    expect(premierLeagueTitles(text)).toEqual([2001, 2003]);
  });

  it("finds the club-season articles a player's article links to", () => {
    const text = "Joined in the [[2009-10 Everton F.C. season|2009–10 season]], then [[2012–13 Paris Saint-Germain F.C. season]].";
    expect(seasonLinks(text)).toEqual(["2009–10 Everton F.C. season", "2012–13 Paris Saint-Germain F.C. season"]);
  });

  it("reads a player's European games from a club-season article, in either layout", () => {
    const template = `{{Efs start|[[2009–10 Premier League|Premier League]]|[[2009–10 FA Cup|FA Cup]]|[[2009–10 UEFA Europa League|Europa League]]}}
{{Efs player|no=3|name=[[Leighton Baines]]|pos=DF|nat=ENG|37|1|1|0|7+1|2}}
{{Efs end}}`;
    expect(seasonEurope(template, "Leighton Baines", "Leighton Baines")).toEqual({ apps: 8, goals: 2 });
    const wikitable = `\n{| class="wikitable"\n|-\n!rowspan="2"|No.\n!rowspan="2"|Name\n!colspan="2"|League\n!colspan="2"|UEFA Cup\n|-\n!Apps\n!Goals\n!Apps\n!Goals\n|-\n|11\n|{{flagicon|ENG}} [[Lee Bowyer]]\n|31+2||5\n|11||3\n|}\n`;
    expect(seasonEurope(wikitable, "Lee Bowyer", "Lee Bowyer")).toEqual({ apps: 11, goals: 3 });
  });

  it("counts no European games when the club wasn't in Europe, and doesn't guess when the player can't be found", () => {
    const noEurope = `{{Efs start|Premier League|FA Cup}}\n{{Efs player|name=[[Someone Else]]|1|0|1|0}}`;
    expect(seasonEurope(noEurope, "Lee Bowyer", "Lee Bowyer")).toEqual({ apps: 0, goals: 0 });
    const inEurope = `{{Efs start|Premier League|[[2009–10 UEFA Europa League|Europa League]]}}\n{{Efs player|name=[[Someone Else]]|1|0|1|0}}`;
    expect(seasonEurope(inEurope, "Lee Bowyer", "Lee Bowyer")).toBeNull();
  });

  it("counts every league title abroad, two in a year too, but not second tiers", () => {
    const text = `\n==Honours==\n'''Olimpia'''\n* [[Paraguayan Primera División]]: [[1997]], [[2018 Apertura]], [[2018 Clausura]]\n'''Bayern Munich'''\n* [[Bundesliga]] (2): [[1999–2000 Bundesliga|1999–2000]], 2000–01\n* [[2. Bundesliga]]: 2010–11\n* [[Serie B]]: 2011–12\n* [[Football League First Division]]: 1990–91\n==References==\n`;
    expect(honourCount(text, LEAGUES_ABROAD)).toBe(5);
  });

  it("reads career games from the Career total row, and leaves them unknown when it's incomplete or misread", () => {
    const career = (total: string) =>
      `\n==Career statistics==\n{| class="wikitable"\n|-\n!Club!!Season!!Apps!!Goals\n|-\n|Fulham||2008–09||37||1\n|-\n!colspan="2"|Career total\n${total}\n|}\n`;
    expect(careerTotals(career("!400+20!!35"))).toMatchObject({ careerApps: 420, careerGoals: 35 });
    expect(careerTotals(career("!854+!!1,168"))).toMatchObject({ careerApps: null });
    expect(careerTotals(career("!12!!291"))).toMatchObject({ careerApps: null, careerGoals: null });
  });

  it("reads a league called the Premiership", () => {
    const text = table(`|-\n|Bradford City||1999–00||[[Premier League|Premiership]]||30||2`);
    expect(premierLeagueSeasons(text)).toEqual([{ season: 1999, club: "Bradford City", apps: 30, goals: 2 }]);
  });

  it("adds up a career's competitions when its total has a typo, and finds the games under any heading", () => {
    const career = (sub: string, total: string) =>
      `\n==Career statistics==\n{| class="wikitable"\n|-\n!rowspan=2|Club!!rowspan=2|Season!!colspan=2|League!!colspan=2|FA Cup!!colspan=2|Total\n|-\n${sub}\n|-\n|Fulham||2008–09||37||1||2||0||39||1\n|-\n!colspan=2|Career total\n${total}\n|}\n`;
    expect(careerTotals(career("!Apps!!Goals!!Apps!!Goals!!Apps!!Goals", "!330!!20!!24!!2!!4:0!!22"))).toMatchObject({
      careerApps: 354,
      careerGoals: 22,
    });
    expect(careerTotals(career("!App!!Goals!!App!!Goals!!App!!Goals", "!330!!20!!24!!2!!21!!22"))).toMatchObject({ careerApps: 354 });
    expect(careerTotals(career("!!!Goals!!!!Goals!!!!Goals", "!330!!20!!24!!2!!354!!22"))).toMatchObject({ careerApps: 354 });
    // Blank cups and totals: the league alone isn't the career.
    expect(careerTotals(career("!Apps!!Goals!!Apps!!Goals!!Apps!!Goals", "!330!!20!!!!!!!!"))).toMatchObject({
      careerApps: null,
      careerGoals: null,
    });
  });

  it("reads club spells from the infobox", () => {
    const text = `{{Infobox football biography\n| years1 = 1989–1998 | clubs1 = [[Manchester United F.C.|Manchester United]] | caps1 = 317 | goals1 = 12\n| years2 = 2006 | clubs2 = → [[Derby County F.C.|Derby County]] (loan) | caps2 = 7 | goals2 = 0\n}}`;
    expect(clubSpells(text)).toEqual([
      { link: "Manchester United F.C.", club: "Manchester United", from: 1989, to: 1998, apps: 317, goals: 12 },
      { link: "Derby County F.C.", club: "Derby County", from: 2006, to: 2006, apps: 7, goals: 0 },
    ]);
  });

  it("reads a player's league games from a club-season article, skipping squad lists without them", () => {
    const article = `\n{| class="wikitable"\n|-\n!No.!!Name!!Signed from\n|-\n|7||Matt Le Tissier||Academy\n|}\n{| class="wikitable"\n|-\n!No.!!Name!!colspan=2|Premier League!!colspan=2|FA Cup\n|-\n! !! !! !!Goals!! !!Goals\n|-\n|7||Matt Le Tissier||0(4)||0||0(1)||0\n|}\n`;
    expect(seasonLeague(article, "Matt Le Tissier", "Matt Le Tissier")).toEqual({ apps: 4, goals: 0 });
    expect(seasonLeague(article, "Someone Else", "Someone Else")).toBeNull();
  });

  it("goes by the season's infobox for whether the club was in Europe", () => {
    const article = (cups: string) =>
      `{{Infobox football club season\n| league = [[Premier League]]\n${cups}\n}}\nThey qualified for the [[2017–18 UEFA Champions League]].`;
    expect(seasonEurope(article("| cup1 = [[FA Cup]]"), "Danny Ings", "Danny Ings")).toEqual({ apps: 0, goals: 0 });
    expect(seasonEurope(article("| cup1 = [[FA Cup]]\n| cup3 = [[UEFA Europa League]]"), "Danny Ings", "Danny Ings")).toBeNull();
  });

  it("reads the Player of the Month winners, by the article each name leads to", () => {
    const list = `\n==List of winners==\n|{{sortname|Jürgen|Klinsmann}}\n|{{sortname||Edu|dab=footballer, born 1978}}\n|{{sortname|Alan|Smith|Alan Smith (footballer, born 1980)}}\n==Multiple winners==\n|{{sortname|Not|Counted}}\n`;
    expect(playerOfTheMonth(list)).toEqual(["Jürgen Klinsmann", "Edu (footballer, born 1978)", "Alan Smith (footballer, born 1980)"]);
  });

  it("reads who played in a match: starters and subs who came on, not the unused bench", () => {
    const table = `{| style="font-size:90%"
|-
|GK ||'''1''' ||[[Hugo Lloris]] ([[Captain (association football)|c]])
|-
|{{abbr|LB|Left-back}} ||'''4''' ||[[Benedikt Höwedes]] || {{yel|34}}
|-
|CF ||'''9''' ||[[Olivier Giroud]] || || {{suboff|85}}
|-
|colspan=3|'''Substitutes:'''
|-
|MF ||'''15'''||[[Steven Nzonzi]] || || {{subon|85}}
|-
|GK ||'''16'''||[[Steve Mandanda]]
|-
|colspan=3|'''Manager:'''
|-
|colspan=3|[[Didier Deschamps]]
|}`;
    expect(lineup(table)).toEqual(["Hugo Lloris", "Benedikt Höwedes", "Olivier Giroud", "Steven Nzonzi"]);
  });

  it("finds a round's matches, and a match's own article", () => {
    const article = `
==Quarter-finals==
===A vs B===
x
==Semi-finals==
Intro.
===Brazil vs Germany===
{{main|Brazil v Germany (2014 FIFA World Cup)}}
===Netherlands vs Argentina===
|GK ||'''1''' ||[[Jasper Cillessen]]
==Match for third place==
===C vs D===
`;
    const found = matches(article, /Semi-?finals?/);
    expect(found.map((m) => m.main)).toEqual(["Brazil v Germany (2014 FIFA World Cup)", null]);
    expect(lineup(found[1].text)).toEqual(["Jasper Cillessen"]);
    expect(matches(article, /Final/)).toEqual([]);
  });

  it("reads the PFA Team of the Year's Premier League picks, not the lower divisions'", () => {
    const decade = `\n===2014–15===\n====Premier League====\n{|\n|-\n|GK\n!scope=row|[[David de Gea]] {{dagger}}\n|-\n|DF\n!scope=row|[[Gary Kelly (footballer, born 1974)|Gary Kelly]]\n|}\n====Championship====\n{|\n|-\n!scope=row|[[Someone Else]]\n|}\n`;
    expect(teamOfTheYear(decade)).toEqual(["David de Gea", "Gary Kelly (footballer, born 1974)"]);
  });
});
