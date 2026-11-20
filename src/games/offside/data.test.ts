// Offside's data (built by scripts/offside/build.mjs from Wikipedia) and scoring rules. After a rebuild, these check the
// well-known players still match their official Premier League numbers, and every question's best answer is right.
import { describe, expect, it } from "vitest";
import { DAILY_QUESTIONS, FRIENDS_QUESTIONS, PLAYERS, getPlayer } from "./data";
import { TEAM_SIZE, penalty, pickBand, score } from "./settings";
import { premierLeagueSeasons, premierLeagueTitles } from "../../../scripts/offside/parse.mjs";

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
  ])("%s has the right numbers", (id, stats) => {
    expect(getPlayer(id)).toMatchObject(stats);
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
      const most = Math.max(...PLAYERS.filter((p) => p[q.limited] <= q.limit).map((p) => p[q.most]));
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
});
