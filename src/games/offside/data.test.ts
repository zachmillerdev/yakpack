// Offside's data (built by scripts/offside/build.mjs from Wikipedia) and scoring rules. After a rebuild, these check the
// well-known players still match their official Premier League numbers, and every question's best answer is right.
import { describe, expect, it } from "vitest";
import { DAILY_QUESTIONS, FRIENDS_QUESTIONS, PLAYERS, getPlayer, knows, roundOptions } from "./data";
import { TEAM_SIZE, penalty, pickBand, score, shortCount } from "./settings";
import { premierLeagueSeasons, premierLeagueTitles, seasonEurope, seasonLinks } from "../../../scripts/offside/parse.mjs";

describe("players", () => {
  it("has a couple of thousand, each once, all with 20+ games", () => {
    expect(PLAYERS.length).toBeGreaterThan(2000);
    expect(new Set(PLAYERS.map((p) => p.id)).size).toBe(PLAYERS.length);
    expect(new Set(PLAYERS.map((p) => p.name)).size).toBe(PLAYERS.length);
    expect(PLAYERS.every((p) => p.games >= 20)).toBe(true);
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
    ["Giovanni van Bronckhorst", { titles: 1 }],
  ])("%s has the right numbers", (id, stats) => {
    expect(getPlayer(id)).toMatchObject(stats);
  });
});

describe("unknown stats", () => {
  it("leaves a player out of rounds that need a stat their article doesn't give", () => {
    const missing = PLAYERS.find((p) => p.unknown?.includes("europe"))!;
    const round = { most: "goals" as const, limited: "europe" as const };
    expect(knows(missing, round)).toBe(false);
    expect(roundOptions(round).some((o) => o.id === missing.id)).toBe(false);
    expect(roundOptions({ most: "goals", limited: "titles" }).some((o) => o.id === missing.id)).toBe(true);
  });
});

describe("questions", () => {
  it("has a best team of 5 under the limit for each Daily question, worth its best score", () => {
    expect(DAILY_QUESTIONS.length).toBeGreaterThanOrEqual(14);
    for (const q of DAILY_QUESTIONS) {
      const team = q.best.map((id) => getPlayer(id)!);
      expect(team, q.id).toHaveLength(TEAM_SIZE);
      expect(new Set(q.best).size, q.id).toBe(TEAM_SIZE);
      expect(
        team.reduce((n, p) => n + p[q.limited], 0),
        q.id,
      ).toBeLessThanOrEqual(q.limit);
      expect(
        team.reduce((n, p) => n + p[q.most], 0),
        q.id,
      ).toBe(q.bestScore);
    }
  });

  it("has the best single player for each question with friends", () => {
    for (const q of FRIENDS_QUESTIONS) {
      const most = Math.max(...PLAYERS.filter((p) => knows(p, q) && p[q.limited] <= q.limit).map((p) => p[q.most]));
      expect(q.bestScore, q.id).toBe(most);
      expect(getPlayer(q.best[0])![q.most], q.id).toBe(most);
    }
  });
});

describe("scoring", () => {
  it("takes a quarter off for each one over a small limit", () => {
    expect(penalty(3, 3)).toBe(0);
    expect(penalty(4, 3)).toBe(0.25);
    expect(penalty(10, 3)).toBe(1);
    expect(penalty(2, 0)).toBe(0.5);
  });

  it("takes off the share you went over by under a big limit, rounding the score to a whole number", () => {
    expect(penalty(1100, 1000)).toBeCloseTo(0.1);
    expect(penalty(2500, 1000)).toBe(1);
    expect(score(838, 1271, 1000)).toBe(611);
    expect(score(500, 900, 1000)).toBe(500);
  });

  it("colours a pick by how it compares with the best team's average pick", () => {
    expect(pickBand(160, 200)).toBe("high");
    expect(pickBand(100, 200)).toBe("middle");
    expect(pickBand(40, 200)).toBe("low");
  });
});

describe("labels", () => {
  it("says what a number is in a few words, one or many", () => {
    expect(shortCount(208, "goals")).toBe("208 PL goals");
    expect(shortCount(1, "clubs")).toBe("1 PL club");
    expect(shortCount(1, "caps")).toBe("1 intl cap");
    expect(shortCount(2, "faCups")).toBe("2 FA Cups");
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
});
