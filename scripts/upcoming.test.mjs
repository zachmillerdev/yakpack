import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { DAILY_GAMES, upcomingSql } from "../e2e/upcoming.mjs";

const dailies = DAILY_GAMES.map((game, i) => ({ game, number: i + 1, itemIds: [`${game}-1`, "iq:130"] }));

test("saves the coming dailies as today's", () => {
  const featured = { woman_id: 7186, name: "Grace O'Malley", photo_url: null };
  const sql = upcomingSql({ day: "2026-12-28", dailies, featured }, "2026-12-27").split("\n");
  expect(sql).toHaveLength(7);
  expect(sql[0]).toBe(
    `INSERT INTO daily (game, day, number, item_ids, created_at) VALUES ('ballpark', '2026-12-27', 1, '["ballpark-1","iq:130"]', 0);`,
  );
  expect(sql[6]).toBe(
    "INSERT INTO her_name_featured (day, woman_id, name, photo_url) VALUES ('2026-12-27', 7186, 'Grace O''Malley', NULL);",
  );
});

test("says which games have none yet", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  upcomingSql({ day: "2026-12-28", dailies: dailies.slice(1), featured: null }, "2026-12-27");
  expect(warn.mock.calls[0][0]).toContain("ballpark");
  warn.mockRestore();
});

test("knows every game with a daily", () => {
  const code = readFileSync(new URL("../worker/index.ts", import.meta.url), "utf8");
  const listed = /const DAILY_GAMES: [^\n]* = \{\n([\s\S]*?)\n\};/.exec(code)[1];
  expect([...listed.matchAll(/^ {2}"?([\w-]+)"?: \{/gm)].map((m) => m[1]).sort()).toEqual(DAILY_GAMES);
});
