// Offside's data (built by scripts/offside/build.mjs from transfermarkt-datasets) and scoring rules. After a rebuild,
// these check well-known players still match their real numbers (the big five leagues and the Champions League, from
// 2012–13), and every question's best answer is right.
import { describe, expect, it } from "vitest";
import {
  DAILY_QUESTIONS,
  FRIENDS_QUESTIONS,
  PLAYERS,
  bestSeasonName,
  filterOf,
  getDailyQuestion,
  getPlayer,
  kindOf,
  knows,
  pickFits,
  pickPoints,
  questionTitle,
  roundOptions,
  ruleCell,
  ruleText,
  STATS_SINCE,
  statOf,
  teamResult,
  type Player,
} from "./data";
import CLUBS_JSON from "./data/clubs.json";
import { FILTERS, filterIcon, filterLabel, fits, getFilter } from "./filters";
import { TEAM_SIZE, answerPoints, count, pickBand, shortCount } from "./settings";

/** A player by name (names are unique: two the same get their birth year after it). */
const named = (name: string): Player => {
  const p = PLAYERS.find((x) => x.name === name);
  if (!p) throw new Error(`No ${name}`);
  return p;
};

describe("players", () => {
  it("has everyone with 20+ big-five league games, each once, with unique names", () => {
    expect(PLAYERS.length).toBeGreaterThan(6000);
    expect(new Set(PLAYERS.map((p) => p.id)).size).toBe(PLAYERS.length);
    expect(new Set(PLAYERS.map((p) => p.name)).size).toBe(PLAYERS.length);
    expect(PLAYERS.every((p) => p.games >= 20)).toBe(true);
    expect(PLAYERS.some((p) => p.name === "Danilo (born 1991)")).toBe(true);
  });

  // Real numbers from 2012–13 on, in the big five leagues (titles: 5+ league games for the champions) and the Champions
  // League (titles: played in it for the winners that season).
  it("has the right numbers for well-known players", () => {
    for (const row of [
      ["Lionel Messi", { goals: 327, titles: 7, clubs: 2, clTitles: 1, bestSeason: 46 }],
      ["Cristiano Ronaldo", { titles: 3, clubs: 3, clTitles: 4, bestSeason: 48 }],
      ["Karim Benzema", { goals: 194, titles: 3, clubs: 1, clTitles: 5 }],
      ["Luka Modrić", { titles: 4, clTitles: 6 }],
      ["N'Golo Kanté", { titles: 2, clTitles: 1 }],
      // 2024–25 and 2025–26 (that final isn't in the dataset: added by hand).
      ["Marquinhos", { clTitles: 2 }],
      ["Jamie Vardy", { titles: 1 }],
      ["Antoine Griezmann", { titles: 0 }],
      ["Kylian Mbappé", { titles: 7 }],
      ["Erling Haaland", { bestSeason: 36 }],
      // Seasons missing from Transfermarkt's appearances, filled in from the line-ups and match events: Müller's 2014–15.
      ["Thomas Müller", { titles: 12, clubs: 1 }],
    ] as [string, object][]) {
      const [name, stats] = row;
      expect(named(name), JSON.stringify(row)).toMatchObject(stats);
    }
  });

  it("counts penalties and headers from how each goal went in", () => {
    expect(PLAYERS.every((p) => p.penalties + p.headers <= p.goals)).toBe(true);
    const top = (stat: "penalties" | "headers") =>
      [...PLAYERS]
        .sort((a, b) => b[stat] - a[stat])
        .slice(0, 5)
        .map((p) => p.name);
    expect(top("penalties")).toEqual(expect.arrayContaining(["Cristiano Ronaldo", "Harry Kane", "Ciro Immobile"]));
    expect(top("headers")).toEqual(expect.arrayContaining(["Harry Kane", "Robert Lewandowski", "Olivier Giroud"]));
    // Shirt numbers come from the line-ups, which start in 2013–14.
    expect(named("Lionel Messi").traits.k).toEqual([10, 30]);
  });

  it("works out each league's champions from the results", () => {
    const { clubs, champions } = CLUBS_JSON as { clubs: string[]; champions: Record<string, Record<string, number>> };
    const champion = (league: string, season: number) => clubs[champions[league][season]];
    expect(champion("GB1", 2015)).toBe("Leicester City");
    expect(champion("ES1", 2013)).toBe("Atlético Madrid");
    expect(champion("IT1", 2021)).toBe("AC Milan");
    expect(champion("L1", 2023)).toBe("Bayer Leverkusen");
    expect(champion("FR1", 2020)).toBe("Lille");
  });
});

describe("unknown traits", () => {
  it("leaves a player out of filter rounds we can't settle, but lists everyone else, fitting or not", () => {
    const tall = { most: "goals" as const, filter: "6ft3-or-taller" };
    const unknown = PLAYERS.find((p) => p.traits.h == null)!;
    expect(knows(unknown, tall)).toBe(false);
    const options = new Set(roundOptions(tall).map((o) => o.name));
    expect(options.has(unknown.name)).toBe(false);
    expect(options.has("Peter Crouch")).toBe(true);
    expect(options.has("Lionel Messi")).toBe(true);
    expect(roundOptions({ most: "goals", limited: "titles", limit: 0 })).toHaveLength(PLAYERS.length);
  });
});

describe("traits", () => {
  it("knows well-known players' traits", () => {
    for (const row of [
      ["Lionel Messi", { n: "AR", b: 1987, bd: 624, h: 170 }],
      ["Peter Crouch", { n: "ENG", p: "F", h: 201 }],
      // A winger is a midfielder and a forward.
      ["Aaron Lennon", { p: "MF", h: 165 }],
      ["David de Gea", { n: "ES", p: "G" }],
      ["Kylian Mbappé", { n: "FR", p: "F", b: 1998 }],
    ] as [string, object][]) {
      const [name, traits] = row;
      expect(named(name).traits, JSON.stringify(row)).toMatchObject(traits);
    }
  });

  it("knows most players' nations, positions, birth years and heights", () => {
    const share = (has: (p: Player) => boolean) => PLAYERS.filter(has).length / PLAYERS.length;
    expect(share((p) => p.traits.n != null)).toBeGreaterThan(0.99);
    expect(share((p) => p.traits.p != null)).toBeGreaterThan(0.99);
    expect(share((p) => p.traits.b != null)).toBeGreaterThan(0.99);
    expect(share((p) => p.traits.h != null)).toBeGreaterThan(0.98);
  });
});

describe("questions", () => {
  it("has a best team of 5 under the limit for each Daily question, worth its best score", () => {
    expect(DAILY_QUESTIONS.length).toBeGreaterThan(1000);
    expect(FRIENDS_QUESTIONS.length).toBeGreaterThan(800);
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

  it("spreads the Daily's rounds over many kinds, so goals don't take over", () => {
    const kinds = new Set(DAILY_QUESTIONS.map(kindOf));
    expect(kinds.size).toBeGreaterThanOrEqual(13);
    expect(DAILY_QUESTIONS.filter((q) => kindOf(q) === "goals").length / DAILY_QUESTIONS.length).toBeLessThan(0.2);
    expect(kindOf(getDailyQuestion("goals-only-played-for-real-madrid-or-inter")!)).toBe("club");
    expect(kindOf(getDailyQuestion("goals-only-real-madrid-only")!)).toBe("club");
    expect(kindOf(getDailyQuestion("goals-only-never-premier-league")!)).toBe("league");
    expect(kindOf(getDailyQuestion("goals-only-season-2014")!)).toBe("seasons");
  });

  it("skips best-season rounds without a big season to aim for", () => {
    const seasons = DAILY_QUESTIONS.filter((q) => q.most === "bestSeason" && q.filter);
    expect(seasons.length).toBeGreaterThan(50);
    expect(Math.min(...seasons.map((q) => q.bestScore))).toBeGreaterThanOrEqual(70);
    expect(getDailyQuestion("bestSeason-only-moroccan")).toBeUndefined();
    expect(FRIENDS_QUESTIONS.some((q) => q.id === "bestSeason-only-moroccan")).toBe(false);
    expect(getDailyQuestion("bestSeason-only-croatian")).toBeDefined();
  });

  it("skips rounds that wouldn't be fun", () => {
    const value = (q: (typeof DAILY_QUESTIONS)[number], id: string) => statOf(getPlayer(id)!, q);
    for (const q of [...DAILY_QUESTIONS, ...FRIENDS_QUESTIONS].filter((q) => q.filter)) {
      // Dozens tie at the top when the best pick is worth 1 or 2.
      expect(Math.max(...q.best.map((id) => value(q, id))), q.id).toBeGreaterThanOrEqual(3);
      expect(q.most, q.id).not.toMatch(/^(reds|clubs)$/);
    }
    // Teammate rounds only for stars whose clubs since 2012 are all in the data.
    for (const q of [...DAILY_QUESTIONS, ...FRIENDS_QUESTIONS])
      expect(q.filter ? getFilter(q.filter)?.retired : undefined, q.id).toBeFalsy();
    // Transfer fees are missing for everyone whose last season was 2022 or earlier (Higuaín, Bale).
    for (const q of [...DAILY_QUESTIONS, ...FRIENDS_QUESTIONS]) expect([q.most, q.limited], q.id).not.toContain("fees");
    for (const q of DAILY_QUESTIONS.filter((q) => q.filter))
      expect(Math.max(...q.best.map((id) => value(q, id))), q.id).toBeLessThanOrEqual(q.bestScore * 0.45);
    expect(getDailyQuestion("goals-only-polish")).toBeUndefined();
    // Nations people know: the big football nations in the Daily, a few more with friends, where one pick is enough.
    const nations = (qs: typeof DAILY_QUESTIONS) => new Set(qs.filter((q) => filterOf(q)?.trait === "nation").map((q) => q.filter));
    expect(nations(DAILY_QUESTIONS).size).toBe(12);
    expect(nations(FRIENDS_QUESTIONS).size).toBe(21);
    expect(getDailyQuestion("goals-only-moroccan")).toBeUndefined();
    expect(FRIENDS_QUESTIONS.some((q) => q.id === "goals-only-moroccan")).toBe(true);
    expect([...nations(FRIENDS_QUESTIONS)].some((id) => /malian|irish|scottish|norwegian/.test(id!))).toBe(false);
    expect(getDailyQuestion("goals-only-goalkeepers")).toBeUndefined();
    // Pairs with the same best answer as one club, or a whole league.
    expect(getDailyQuestion("assists-only-played-for-liverpool-or-everton")).toBeUndefined();
    expect(getDailyQuestion("assists-only-played-for-liverpool")).toBeDefined();
    expect(getDailyQuestion("goals-only-played-for-real-madrid-or-barcelona")).toBeUndefined();
    expect(FILTERS.some((f) => f.clubs?.includes("Porto"))).toBe(false);
  });

  it("has filter rounds of every kind, in the Daily and with friends", () => {
    const kinds = (qs: typeof DAILY_QUESTIONS) => new Set(qs.map((q) => filterOf(q)?.trait).filter(Boolean));
    const all = [
      "age",
      "born",
      "club",
      "height",
      "league",
      "manager",
      "nation",
      "notLeague",
      "number",
      "position",
      "teammate",
      "titleSeasons",
      "window",
    ];
    expect([...kinds(DAILY_QUESTIONS)].sort()).toEqual(all);
    expect([...kinds(FRIENDS_QUESTIONS)].sort()).toEqual(all);
    expect(FILTERS.every((f) => getFilter(f.id) === f)).toBe(true);
  });
});

describe("scoring", () => {
  it("counts nothing for picks that don't fit a filter, and says the team's offside", () => {
    const q = getDailyQuestion("goals-only-spanish")!;
    const team = ["Álvaro Morata", "Iago Aspas", "Lionel Messi", "Diego Costa", "Antoine Griezmann"].map(named);
    const result = teamResult(team, q);
    expect(result.offsidePicks).toEqual([false, false, true, false, true]);
    expect(result).toMatchObject({ used: 2, offside: true, total: result.score + 327 + named("Antoine Griezmann").goals });
    // With friends: 0 for a pick that doesn't fit, out of 100 against the best otherwise.
    const friends = FRIENDS_QUESTIONS.find((f) => f.id === "goals-only-spanish")!;
    expect(pickPoints(named("Lionel Messi"), friends)).toBe(0);
    expect(
      pickPoints(
        PLAYERS.find((p) => p.id === friends.best[0])!,
        friends,
      ),
    ).toBe(100);
  });

  it("counts nothing for the pick that would go over a limit, nor its share of the limit", () => {
    const q = { most: "goals", limited: "titles", limit: 3 } as const;
    // Kane 2 titles, Messi 7 (over on his own), Griezmann 0, Benzema 3 (over with Kane's 2), Vardy 1: Vardy fits.
    const team = ["Harry Kane", "Lionel Messi", "Antoine Griezmann", "Karim Benzema", "Jamie Vardy"].map(named);
    expect(team.map((p) => p.titles)).toEqual([2, 7, 0, 3, 1]);
    const result = teamResult(team, q);
    expect(result.offsidePicks).toEqual([false, true, false, true, false]);
    expect(result).toMatchObject({ used: 3, offside: true, score: team[0].goals + team[2].goals + team[4].goals });
    // With friends: over the limit scores 0, under it out of 100 against the best.
    const friends = FRIENDS_QUESTIONS.find((f) => f.limited === "titles" && f.limit === 0)!;
    expect(pickPoints(named("Lionel Messi"), friends)).toBe(0);
    expect(
      pickPoints(
        PLAYERS.find((p) => p.id === friends.best[0])!,
        friends,
      ),
    ).toBe(100);
    expect(answerPoints(50, 200)).toBe(25);
    expect(answerPoints(10, 0)).toBe(0);
  });

  it("colours a pick by how it compares with the best team's average pick", () => {
    const best = [200, 200, 200, 200, 200];
    expect(pickBand(160, best)).toBe("high");
    expect(pickBand(100, best)).toBe("middle");
    expect(pickBand(40, best)).toBe("low");
  });

  it("colours a pick as good as one in the best team green, however big the others are", () => {
    // Argentine goals: Messi's total pulls the average far above the 5th best's.
    const best = [500, 200, 150, 120, 100];
    expect(pickBand(100, best)).toBe("high");
    expect(pickBand(99, best)).toBe("middle");
  });
});

describe("seasons", () => {
  const round = (filter: string, most: "goals" | "games" | "assists" = "goals") => ({ most, filter }) as const;

  it("counts only the round's seasons: one, a club's, a league's, title-winning ones", () => {
    const messi = named("Lionel Messi");
    expect(statOf(messi, round("season-2012"))).toBe(46);
    expect(ruleCell(messi, round("season-2012"))).toBe("Barcelona");
    expect(statOf(messi, round("barcelona-only"))).toBe(305);
    expect(ruleCell(messi, round("barcelona-only"))).toBe("2012–21");
    expect(statOf(messi, round("paris-saint-germain-only"))).toBe(22);
    expect(statOf(messi, round("la-liga-only"))).toBe(305);
    expect(statOf(messi, round("title-seasons"))).toBe(207);
    expect(ruleCell(messi, round("title-seasons"))).toBe("7");
    // Filled in from the line-ups and match events: Atlético's 2014–15 and Müller's.
    expect(statOf(named("Antoine Griezmann"), round("season-2014"))).toBe(22);
    expect(statOf(named("Thomas Müller"), round("season-2014"))).toBe(13);
  });

  it("makes a pick who didn't play in the seasons offside, scoring nothing", () => {
    const haaland = named("Erling Haaland");
    const q = round("barcelona-only");
    expect(pickFits(haaland, q)).toBe(false);
    expect(ruleCell(haaland, q)).toBe("—");
    expect(teamResult([haaland, named("Lionel Messi")], q)).toMatchObject({ total: 305, score: 305, offside: true });
  });

  it("counts by age on 1 August, from the birth day", () => {
    // Born 20 December 1998: 16 when 2015–16 started, still 20 when 2019–20 did.
    const mbappe = named("Kylian Mbappé");
    expect(mbappe.traits.bd).toBe(1220);
    expect(ruleCell(mbappe, round("under-21"))).toBe("2015–20");
    expect(statOf(mbappe, round("under-21"))).toBe(80);
  });

  it("knows each player's best season", () => {
    expect(bestSeasonName(named("Lionel Messi"))).toBe("2012–13");
    expect(bestSeasonName(named("Cristiano Ronaldo"))).toBe("2014–15");
    expect(bestSeasonName(named("Erling Haaland"))).toBe("2022–23");
  });

  it("names the rounds", () => {
    const label = (id: string) => filterLabel(getFilter(id)!);
    expect(label("season-2014")).toBe("2014–15 only");
    expect(label("seasons-2015-2018")).toBe("2015–16 to 2017–18");
    expect(label("under-21")).toBe("Before turning 21");
    expect(label("over-33")).toBe("After turning 33");
    expect(label("title-seasons")).toBe("Title-winning seasons only");
    expect(label("tottenham-hotspur-only")).toBe("Spurs only");
    expect(label("la-liga-only")).toBe("La Liga only");
    expect(filterIcon(getFilter("real-madrid-only")!)).toBe("👕");
    expect(filterIcon(getFilter("la-liga-only")!)).toBe("🇪🇸");
    expect(questionTitle({ most: "bestSeason" })).toBe("Most league goals in one season");
    expect(questionTitle({ most: "tenGoalSeasons" })).toBe("Most seasons with 10+ league goals");
  });
});

describe("labels", () => {
  it("says a round's rule: a max, or a filter", () => {
    expect(ruleText({ limited: "titles", limit: 3 })).toBe("Max 3 league titles");
    expect(ruleText({ filter: "spanish" })).toBe("Spanish players only");
    expect(FILTERS.map((f) => filterLabel(f))).toEqual(
      expect.arrayContaining([
        "Defenders only",
        "Born in the 1990s",
        "Born in the 2000s",
        "Born 1985–89",
        "Born before 1985",
        "Under 5′8″",
        "6′3″ or taller",
        "Played in the Bundesliga",
        "Played in La Liga",
        "Never played in the Premier League",
        "Played for Real Madrid or Inter",
        "Played for Man Utd or Man City",
        "Played for Monaco",
        "Club teammate of Messi",
        "Played under Guardiola",
        "Wore the number 10",
      ]),
    );
    expect(FILTERS.every((f) => filterIcon(f))).toBe(true);
  });

  it("shows what a pick is, in the filter's column", () => {
    const messi = named("Lionel Messi");
    const ronaldo = named("Cristiano Ronaldo");
    expect(ruleCell(named("Neymar"), { filter: "played-with-messi" })).toBe("Barcelona / PSG");
    expect(ruleCell(named("Neymar"), { filter: "played-with-mbappe" })).toBe("PSG");
    expect(ruleCell(messi, { filter: "played-with-messi" })).toBe("No");
    expect(ruleCell(messi, { filter: "played-under-luis-enrique" })).toBe("Barcelona");
    expect(ruleCell(messi, { filter: "played-under-guardiola" })).toBe("No");
    expect(ruleCell(messi, { filter: "wore-10" })).toBe("10");
    expect(ruleCell(ronaldo, { filter: "wore-10" })).toBe("7");
    expect(ruleCell(messi, { filter: "argentine" })).toBe("🇦🇷");
    expect(ruleCell(messi, { filter: "spanish" })).toBe("🇦🇷");
    expect(ruleCell(messi, { filter: "defenders" })).toBe("Winger");
    expect(ruleCell(named("Thomas Müller"), { filter: "defenders" })).toBe("FWD");
    expect(ruleCell(messi, { filter: "born-1990s" })).toBe("1987");
    expect(ruleCell(named("Peter Crouch"), { filter: "under-5ft8" })).toBe("6′7″");
    expect(ruleCell(ronaldo, { filter: "played-premier-league" })).toBe("🏴󠁧󠁢󠁥󠁮󠁧󠁿🇪🇸🇮🇹");
    expect(ruleCell(messi, { filter: "never-premier-league" })).toBe("🇪🇸🇫🇷");
    expect(ruleCell(ronaldo, { filter: "played-for-real-madrid-or-inter" })).toBe("Real Madrid");
    expect(ruleCell(messi, { filter: "played-for-real-madrid-or-inter" })).toBe("No");
    expect(fits(messi.traits, getFilter("never-premier-league")!)).toBe(true);
    expect(fits(ronaldo.traits, getFilter("never-premier-league")!)).toBe(false);
    expect(ruleCell(messi, { limited: "titles", limit: 0 })).toBe("7");
  });

  it("says what a number is in a few words, one or many", () => {
    expect(shortCount(208, "goals")).toBe("208 goals");
    expect(shortCount(1, "clubs")).toBe("1 club");
    expect(shortCount(1, "games")).toBe("1 app");
    expect(shortCount(1, "clApps")).toBe("1 CL app");
    expect(shortCount(1, "cleanSheets")).toBe("1 clean sheet");
    expect(shortCount(2, "hatTricks")).toBe("2 hat-tricks");
    expect(shortCount(1, "tenGoalSeasons")).toBe("1 10+ season");
    expect(shortCount(353, "fees")).toBe("353 €m fees");
    expect(count(1, "clApps")).toBe("1 Champions League appearance");
    expect(count(3, "titles")).toBe("3 league titles");
    expect(questionTitle({ most: "goals" })).toBe("Most league goals");
    expect(STATS_SINCE).toBe("Stats since 2012–13.");
    expect(questionTitle({ most: "clGoals" })).toBe("Most Champions League goals");
  });
});
