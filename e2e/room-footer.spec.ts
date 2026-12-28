// The buttons at the bottom of a room (RoomFooter.tsx) are the same height in every game, whatever its other buttons
// look like.
import { expect } from "@playwright/test";
import { ROOM_GAMES } from "../src/games/list";
import { newPlayer, test } from "./helpers";

for (const { slug, name } of ROOM_GAMES)
  test(`${name}'s footer buttons are the same height`, async ({ browser }) => {
    const page = await newPlayer(browser);
    await page.goto(`/${slug}`);
    await page.getByRole("button", { name: "Create a room" }).click();
    const buttons = page.locator("[data-room-footer] button");
    await expect(buttons.last()).toHaveText("Leave room");
    const boxes = await buttons.evaluateAll((all) =>
      all.map((b) => {
        const { top, height } = b.getBoundingClientRect();
        return { top: Math.round(top), height: Math.round(height) };
      }),
    );
    expect(boxes).toEqual(boxes.map(() => ({ top: boxes[0]!.top, height: 36 })));
  });
