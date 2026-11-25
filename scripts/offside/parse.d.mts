// Types for parse.mjs, so the tests (TypeScript) can use it.
export interface Season {
  /** The year the season started: 2004 for 2004–05. */
  season: number;
  club: string;
  apps: number;
  goals: number;
}
export function plain(text: string): string;
export function grid(table: string): { head: boolean; text: string }[][];
export function clubTable(text: string): string | null;
export function premierLeagueSeasons(text: string, plClubs?: Set<string>): Season[] | null;
export function premierLeagueTitles(text: string): number[] | null;
export function seasonLinks(text: string): string[];
export function seasonEurope(article: string, title: string, name: string): { apps: number; goals: number } | null;
export const LEAGUES_ABROAD: RegExp;
export function honours(text: string, name: RegExp): number[] | null;
export function honourCount(text: string, name: RegExp): number | null;
export function careerTotals(
  text: string,
): { europeApps: number | null; europeGoals: number | null; careerApps: number | null; careerGoals: number | null } | null;
export function playerOfTheMonth(article: string): string[];
export function teamOfTheYear(article: string): string[];
export function seasonLeague(article: string, title: string, name: string): { apps: number; goals: number } | null;
export function seasonInPremierLeague(article: string): boolean;
export function seasonName(year: number): string;
export function clubSpells(
  text: string,
): { link: string; club: string; from: number; to: number; apps: number | null; goals: number | null }[];
export function nations(text: string, table: { code: string; categories: string[]; teams: string[] }[]): string[];
export function positions(text: string): string;
export function birthYear(text: string): number | null;
export function heightCm(text: string): number | null;
export function lineup(text: string): string[];
export function matches(article: string, heading: RegExp): { text: string; main: string | null }[];
export function birthMonthDay(text: string): number | null;
