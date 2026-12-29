// The layout check itself (layout.ts): what it notices, and what it lets be.
import { expect } from "@playwright/test";
import { test } from "./helpers";
import { findProblems } from "./layout";

const button = (text: string, style = "") => `<button style="height: 36px; padding: 0 12px; border: 1px solid; ${style}">${text}</button>`;
const row = (...inside: string[]) => `<div style="display: flex; align-items: center; gap: 8px">${inside.join("")}</div>`;

for (const [name, html, says] of [
  ["buttons of different heights", row(button("?"), button("Leave room", "height: 44px")), /"\?" is 36px tall, but "Leave room"/],
  ["buttons out of line", row(button("One"), button("Two", "margin-top: 6px")), /side by side, but 3px out of line/],
  ["a row out of line", "<ul><li>Ann</li><li style='margin-left: 5px'>Bob</li></ul>", /the row "Bob" starts 5px out of line/],
  ["cut-off text", "<div style='width: 60px; overflow: hidden; white-space: nowrap'>A long category</div>", /cut off at the side/],
  [
    "text cut off below",
    "<div style='height: 20px; overflow: hidden; line-height: 20px'>Two<br>lines</div>",
    /cut off at the top or bottom/,
  ],
  ["text wider than its button", button("Change settings", "width: 50px; white-space: nowrap"), /wider than its button/],
  ["a word split over two lines", "<div style='width: 60px; overflow-wrap: anywhere'>Wwwwwwww</div>", /"Wwwwwwww" is split over two lines/],
  [
    "a button that sticks out",
    `<div style="width: 80px; background: gold">${button("Betcha", "width: 100px")}</div>`,
    /"Betcha" sticks out/,
  ],
  ["a page that's too wide", "<div style='width: 3000px'>Wide</div>", /too wide/],
] as const)
  test(`notices ${name}`, async ({ page }) => {
    await page.setContent(html);
    expect((await page.evaluate(findProblems)).join("\n")).toMatch(says);
  });

test("lets be what's meant to be that way", async ({ page }) => {
  await page.setContent(
    [
      row(button("Even"), button("Buttons")),
      // One set of choices in an outline, as tall as the button beside it.
      row(
        `<div role="group" style="display: flex; border: 2px solid">${button("Normal", "height: 32px")}${button("Fast", "height: 32px")}</div>`,
        button("Skip"),
      ),
      // Your own row's highlight sticks out, but what's in it lines up.
      "<ul><li>Ann</li><li style='margin-left: -10px; padding-left: 10px; background: gold'>Bob</li></ul>",
      "<div style='width: 60px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis'>A long category</div>",
      "<div style='width: 60px; overflow-x: auto; white-space: nowrap'>Scrolls sideways</div>",
    ].join(""),
  );
  expect(await page.evaluate(findProblems)).toEqual([]);
});
