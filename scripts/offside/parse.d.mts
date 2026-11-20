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
