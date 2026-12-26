// The games' list (list.ts) against the places that can't read it: wrangler.toml, the files, and the pages' addresses.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { PAGES, preloadsFor } from "../../worker/page-preloads";
import { DAILY_GAMES, GAME_LIST, ROOM_GAMES } from "./list";

const read = (file: string) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
const has = (file: string) => existsSync(new URL(`../../${file}`, import.meta.url));

test("the Worker answers every game's pages, for their link previews (run_worker_first)", () => {
  const list = /run_worker_first = \[([^\]]*)\]/.exec(read("wrangler.toml"))![1]!;
  const paths = [...list.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const { slug } of GAME_LIST) expect(paths).toEqual(expect.arrayContaining([`/${slug}`, `/${slug}/*`]));
});

describe.each(GAME_LIST.map((g) => g.slug))("%s", (slug) => {
  test("has its icon, and its page's code listed for preloading", () => {
    expect(has(`public/icons/${slug}.svg`)).toBe(true);
    const { code } = preloadsFor(`/${slug}`);
    expect(code && has(code)).toBe(true);
  });
});

test.each(DAILY_GAMES.map((g) => g.slug))("%s has a Daily page and a page of past ones, both routed", (slug) => {
  const app = read("src/App.tsx");
  const daily = preloadsFor(`/${slug}/daily/2026-12-01`).code!;
  expect(has(daily)).toBe(true);
  expect(app).toContain(`"/${slug}/daily/:day"`);
  const past = PAGES.map((p) => p.path.source.replaceAll("\\", "")).find(
    (p) => p.startsWith(`^/${slug}/`) && !p.includes("(") && p !== `^/${slug}/all$`,
  )!;
  const address = past.slice(1, -1);
  expect(app).toContain(`path="${address}"`);
  expect(has(preloadsFor(address).code!)).toBe(true);
});

test.each(ROOM_GAMES.map((g) => g.slug))("%s has a room server and a TV screen", (slug) => {
  expect(has(`worker/${slug}-room.ts`)).toBe(true);
  expect(has(`src/games/${slug}/components/Tv.tsx`)).toBe(true);
  expect(read("wrangler.toml")).toContain(`name = "${slug.toUpperCase()}_ROOMS"`);
});
