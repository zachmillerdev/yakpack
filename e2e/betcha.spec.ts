// Betcha, played in a real browser against the real Worker: two players through a game's two face-offs, bidding,
// calling "Prove it!" and naming them, to the final standings. Rooms only (no Daily). Categories are random, so the
// test reads each face-off's category from what the room sends, and names answers from its list.
import { expect, type Page } from "@playwright/test";
import { getCategory } from "../src/games/betcha/categories";
import type { RoomView } from "../src/games/betcha/protocol";
import { choose, dispute, newPlayer, test } from "./helpers";

/** The room as this page last heard it. */
function watchRoom(page: Page): () => RoomView | null {
  let room: RoomView | null = null;
  page.on("websocket", (ws) =>
    ws.on("framereceived", ({ payload }) => {
      const msg = String(payload).startsWith("{") ? JSON.parse(String(payload)) : null;
      if (msg?.type === "state") room = msg.room;
    }),
  );
  return () => room;
}

/** Right answers for a category: from its list, or the ones we know are right in an open one. */
function answersFor(id: string): string[] {
  const c = getCategory(id)!;
  return (c.answers ?? c.known!).map((a) => a.name);
}

/** Names `n` right answers (after one that isn't on the list, where there is a list). */
async function nameThem(page: Page, categoryId: string, n: number) {
  const box = page.getByRole("textbox", { name: "Name one" });
  await expect(box).toBeEnabled({ timeout: 10_000 }); // After the 3-2-1.
  if (getCategory(categoryId)?.answers) {
    await box.fill("Qwzx");
    await box.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "isn't on the list" })).toBeVisible();
  }
  for (const answer of answersFor(categoryId).slice(0, n)) {
    await box.fill(answer);
    await box.press("Enter");
  }
}

test("two players bid, call Prove it! and name them, through to the final standings", async ({ browser }) => {
  test.setTimeout(90_000);
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  const annRoom = watchRoom(ann);

  await ann.goto("/betcha");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  const code = new URL(ann.url()).searchParams.get("room")!;
  // Start stays off with one player.
  await expect(ann.getByRole("button", { name: "Start game" })).toBeDisabled();

  await bob.goto("/betcha");
  await bob.getByLabel("Your name").fill("Bob");
  await bob.getByLabel("Join with a code").fill(code);
  await bob.getByRole("button", { name: "Join" }).click();
  await expect(bob.getByText("Waiting for Ann to start the game…")).toBeVisible();

  // Two rounds: two face-offs, each player bidding first once.
  await choose(ann.getByRole("group", { name: "Rounds" }).getByRole("button", { name: "2", exact: true }));
  await choose(ann.getByRole("group", { name: "Time to name them" }).getByRole("button", { name: "1 min" }));
  await ann.getByRole("button", { name: "Start game" }).click();

  let opener = "";
  for (let faceoff = 0; faceoff < 2; faceoff++) {
    // The intro, then the bidding.
    await expect.poll(() => annRoom()?.phase === "bidding" && annRoom()?.faceoff?.index === faceoff, { timeout: 10_000 }).toBe(true);
    const fo = annRoom()!.faceoff!;
    const [first, second] = fo.a === annRoom()!.players.find((p) => p.name === "Ann")!.id ? [ann, bob] : [bob, ann];
    const [firstName, secondName] = first === ann ? ["Ann", "Bob"] : ["Bob", "Ann"];

    if (faceoff === 0) opener = firstName;
    await first.getByRole("button", { name: "Betcha I can name 1" }).click();
    let namer = first;
    if (faceoff === 1) {
      // A raise, then the call.
      await second.getByRole("button", { name: "Betcha I can name 2" }).click();
      await first.getByRole("button", { name: `Prove it, ${secondName}!` }).click();
      namer = second;
    } else await second.getByRole("button", { name: `Prove it, ${firstName}!` }).click();

    await nameThem(namer, fo.category.id, faceoff + 1);
    // Enough named: it ends there, and they score their bid.
    for (const page of [ann, bob]) await expect(page.getByText("Proved it", { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(bob.getByText("Waiting for Ann to go on…")).toBeVisible();
    if (getCategory(fo.category.id)?.answers) await dispute(namer, "Qwzx");
    await ann.getByRole("button", { name: faceoff === 0 ? /^Next: / : "See final standings" }).click();
  }

  // Whoever bid first in the first face-off bid second in the next (the round swaps them), so named both times: 1 + 2.
  const [winner, loser] = opener === "Ann" ? [ann, bob] : [bob, ann];
  await expect(winner.getByRole("heading", { name: "You win! 🎉" })).toBeVisible();
  await expect(loser.getByRole("heading", { name: `${opener} wins! 🎉` })).toBeVisible();
  await expect(ann.getByRole("button", { name: "Play again" })).toBeVisible();
});

test("long names in a face-off don't run into each other on a narrow phone", async ({ browser }) => {
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  await ann.setViewportSize({ width: 320, height: 700 });
  await ann.goto("/betcha");
  await ann.getByLabel("Your name").fill("Wwwwwwww");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  await bob.goto("/betcha");
  await bob.getByLabel("Your name").fill("Mmmmmmmm");
  await bob.getByLabel("Join with a code").fill(new URL(ann.url()).searchParams.get("room")!);
  await bob.getByRole("button", { name: "Join" }).click();
  await expect(bob.getByText(/Waiting for/)).toBeVisible();
  await ann.getByRole("button", { name: "Start game" }).first().click();

  // Once the intro's over, both names are in the header: neither may spill out of its half.
  await expect(ann.getByText(/^Face-off 1 of/)).toBeVisible({ timeout: 10_000 });
  for (const name of ["Wwwwwwww", "Mmmmmmmm"]) {
    const cell = ann.getByText(name, { exact: true }).first();
    await expect(cell).toBeVisible();
    expect(await cell.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  }
});
