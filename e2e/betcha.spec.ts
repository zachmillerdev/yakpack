// Betcha, played in a real browser against the real Worker: two players through a game's two face-offs, bidding,
// calling "Prove it!" and naming them, to the final standings. Rooms only (no Daily). Categories are random, so the
// test reads each face-off's category from what the room sends, and names answers from its list.
import { expect, type Page } from "@playwright/test";
import { getCategory } from "../src/games/betcha/categories";
import type { RoomView } from "../src/games/betcha/protocol";
import { allReady, choose, newPlayer, test } from "./helpers";
import { checkLayout } from "./layout";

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
  await expect(bob.getByText("0 of 2 ready")).toBeVisible();

  // Two rounds: two face-offs, each player bidding first once.
  await choose(ann.getByRole("group", { name: "Rounds" }).getByRole("button", { name: "2", exact: true }));
  await choose(ann.getByRole("group", { name: "Time to name them" }).getByRole("button", { name: "1 min" }));
  for (const page of [ann, bob]) await checkLayout(page, "Lobby");
  await allReady(ann, bob);

  let opener = "";
  for (let faceoff = 0; faceoff < 2; faceoff++) {
    // The intro, then the bidding.
    await expect.poll(() => annRoom()?.phase === "bidding" && annRoom()?.faceoff?.index === faceoff, { timeout: 10_000 }).toBe(true);
    const fo = annRoom()!.faceoff!;
    const [first, second] = fo.a === annRoom()!.players.find((p) => p.name === "Ann")!.id ? [ann, bob] : [bob, ann];
    const [firstName, secondName] = first === ann ? ["Ann", "Bob"] : ["Bob", "Ann"];

    if (faceoff === 0) opener = firstName;
    if (faceoff === 0) for (const page of [ann, bob]) await checkLayout(page, "Bidding");
    await first.getByRole("button", { name: "Betcha I can name 1" }).click();
    let namer = first;
    if (faceoff === 1) {
      // A raise, then the call.
      await second.getByRole("button", { name: "Betcha I can name 2" }).click();
      await first.getByRole("button", { name: `Prove it, ${secondName}!` }).click();
      namer = second;
    } else await second.getByRole("button", { name: `Prove it, ${firstName}!` }).click();

    await expect(namer.getByRole("textbox", { name: "Name one" })).toBeEnabled({ timeout: 10_000 }); // After the 3-2-1.
    if (faceoff === 0) for (const page of [ann, bob]) await checkLayout(page, "Naming");
    await nameThem(namer, fo.category.id, faceoff + 1);
    // Enough named: it ends there, and they score their bid.
    for (const page of [ann, bob]) await expect(page.getByText("Proved it", { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(bob.getByText("Waiting for Ann…")).toBeVisible();
    if (faceoff === 0) for (const page of [ann, bob]) await checkLayout(page, "Result");
    // On a phone, Next is at the bottom of the screen, however long the result.
    const { width, height } = ann.viewportSize()!;
    if (width < 680) {
      const next = ann.getByRole("button", { name: /^Next: |See final standings/ });
      await expect.poll(async () => next.boundingBox().then((b) => Math.round(b!.y + b!.height))).toBe(height - 12);
    }
    await ann.getByRole("button", { name: faceoff === 0 ? /^Next: / : "See final standings" }).click();
  }

  // Whoever bid first in the first face-off bid second in the next (the round swaps them), so named both times: 1 + 2.
  const [winner, loser] = opener === "Ann" ? [ann, bob] : [bob, ann];
  await expect(winner.getByRole("heading", { name: "You win! 🎉" })).toBeVisible();
  await expect(loser.getByRole("heading", { name: `${opener} wins! 🎉` })).toBeVisible();
  await expect(ann.getByRole("button", { name: "Play again" })).toBeVisible();
  // The title popping in once widened a phone's page, and left this bar off the screen.
  if (ann.viewportSize()!.width < 680) await expect(ann.getByRole("button", { name: "Play again" })).toBeInViewport({ ratio: 1 });
  for (const page of [ann, bob]) await checkLayout(page, "Final");
});

test("once someone's left, their face-offs aren't announced", async ({ browser }) => {
  const names = ["Ann", "Bob", "Cy"];
  const tv = await newPlayer(browser);
  await tv.goto("/tv");
  await tv.getByRole("button", { name: "Betcha" }).click();
  const code = (await tv.getByText(/^[A-Z]{4}$/).textContent())!;
  const phones = [await newPlayer(browser), await newPlayer(browser), await newPlayer(browser)];
  const room = watchRoom(phones[0]!);
  for (const [i, phone] of phones.entries()) {
    await phone.goto("/betcha");
    await phone.getByLabel("Your name").fill(names[i]!);
    await phone.getByLabel("Join with a code").fill(code);
    await phone.getByRole("button", { name: "Join" }).click();
    await expect.poll(() => room()?.players.length).toBe(i + 1);
  }
  // One round of three face-offs: the third player is in both of the others.
  await allReady(...phones);
  await expect.poll(() => room()?.phase, { timeout: 10_000 }).toBe("bidding");
  await expect(tv.getByText(/Up next: /)).toBeVisible();
  const { a, b, category } = room()!.faceoff!;
  const nameOf = (id: string) => room()!.players.find((p) => p.id === id)!.name;
  const [first, second] = [phones[names.indexOf(nameOf(a))]!, phones[names.indexOf(nameOf(b))]!];
  const out = phones.find((p) => p !== first && p !== second)!;
  await out.getByRole("button", { name: "Leave room" }).click();
  await expect(tv.getByText(/Up next: /)).toBeHidden();

  await first.getByRole("button", { name: "Betcha I can name 1" }).click();
  await second.getByRole("button", { name: /^Prove it, / }).click();
  await nameThem(first, category.id, 1);
  await expect.poll(() => room()?.phase, { timeout: 10_000 }).toBe("result");
  const host = phones[names.indexOf(room()!.players.find((p) => p.isHost)!.name)]!;
  await expect(host.getByRole("button", { name: "See final standings" })).toBeVisible();
});

test("someone who joins mid-game bets on the face-off that's on, then plays", async ({ browser }) => {
  const names = ["Ann", "Bob", "Cy"];
  const phones = [await newPlayer(browser), await newPlayer(browser), await newPlayer(browser)];
  const room = watchRoom(phones[0]!);
  const enter = async (i: number) => {
    const phone = phones[i]!;
    await phone.goto("/betcha");
    await phone.getByLabel("Your name").fill(names[i]!);
    if (i) await phone.getByLabel("Join with a code").fill(room()!.code);
    await phone.getByRole("button", { name: i ? "Join" : "Create a room" }).click();
    await expect.poll(() => room()?.players.length).toBe(i + 1);
  };
  await enter(0);
  await enter(1);
  await allReady(phones[0]!, phones[1]!);
  await expect.poll(() => room()?.phase, { timeout: 10_000 }).toBe("bidding");
  expect(room()!.faceoff!.count).toBe(1);
  const phoneOf = (id: string) => phones[names.indexOf(room()!.players.find((p) => p.id === id)!.name)]!;
  const { a, b, category } = room()!.faceoff!;
  await phoneOf(a).getByRole("button", { name: "Betcha I can name 1" }).click();

  await enter(2);
  expect(room()!.faceoff).toMatchObject({ a, b, count: 3 });
  await phoneOf(b)
    .getByRole("button", { name: /^Prove it, / })
    .click();
  await phones[2]!.getByRole("button", { name: /does$/ }).click();
  await nameThem(phoneOf(a), category.id, 1);
  await expect.poll(() => room()?.phase, { timeout: 10_000 }).toBe("result");
  expect(room()!.players.find((p) => p.name === "Cy")!.score).toBe(2);

  // Next, a face-off of their own.
  await phones[0]!.getByRole("button", { name: /^Next: .*Cy/ }).click();
  await expect.poll(() => room()?.phase, { timeout: 10_000 }).toBe("bidding");
  const cy = room()!.players.find((p) => p.name === "Cy")!.id;
  expect([room()!.faceoff!.a, room()!.faceoff!.b]).toContain(cy);
  await expect(phones[2]!.getByText(/^Face-off 2 of 3/)).toBeVisible();
});

test("five players face two others each in a round, and all fit on the TV", async ({ browser }) => {
  const names = ["Ann", "Bob", "Cy", "Dana", "Eli"];
  const tv = await newPlayer(browser);
  await tv.setViewportSize({ width: 1280, height: 720 });
  // The TV hears of 8 players at the end: the most there can be.
  await tv.routeWebSocket(/\/api\/betcha\//, (ws) => {
    ws.connectToServer().onMessage((message) => {
      const msg = String(message).startsWith("{") ? JSON.parse(String(message)) : null;
      if (msg?.type !== "state" || msg.room.phase === "lobby") return ws.send(message);
      const { players } = msg.room;
      for (let i = players.length; i < 8; i++) players.push({ ...players[0], id: `p${i}`, name: `P${i + 1}`, isHost: false, color: i });
      msg.room.phase = "over";
      ws.send(JSON.stringify(msg));
    });
  });
  await tv.goto("/tv");
  await tv.getByRole("button", { name: "Betcha" }).click();
  const code = (await tv.getByText(/^[A-Z]{4}$/).textContent())!;
  const phones: Page[] = [];
  for (const name of names) {
    const phone = await newPlayer(browser);
    phones.push(phone);
    await phone.goto("/betcha");
    await phone.getByLabel("Your name").fill(name);
    await phone.getByLabel("Join with a code").fill(code);
    await phone.getByRole("button", { name: "Join" }).click();
    await expect(phone.getByText(`Players (${phones.length}/8)`)).toBeVisible();
  }
  await expect(phones[0]!.getByText("Everyone faces two others a round.")).toBeVisible();
  await allReady(...phones);
  for (const phone of phones) await expect(phone.getByText(/^Face-off 1 of 5/)).toBeVisible({ timeout: 10_000 });

  const rows = tv.getByRole("listitem");
  await expect(rows).toHaveCount(8);
  for (const row of await rows.all()) await expect(row).toBeInViewport({ ratio: 1 });
  // Under the winner's name, not over it.
  const title = (await tv.getByRole("heading").boundingBox())!;
  expect((await rows.first().boundingBox())!.y).toBeGreaterThan(title.y + title.height);
  expect(title.y).toBeGreaterThan(0);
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
  await expect(bob.getByText("0 of 2 ready")).toBeVisible();
  await allReady(ann, bob);

  // Once the intro's over, both names are in the header: neither may spill out of its half.
  await expect(ann.getByText(/^Face-off 1 of/)).toBeVisible({ timeout: 10_000 });
  for (const name of ["Wwwwwwww", "Mmmmmmmm"]) {
    const cell = ann.getByText(name, { exact: true }).first();
    await expect(cell).toBeVisible();
    expect(await cell.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  }
});

test("the TV copes with far more answers than fit on it", async ({ browser }) => {
  const tv = await newPlayer(browser);
  const crashes: string[] = [];
  tv.on("pageerror", (err) => crashes.push(err.message));
  // A real room, but the TV hears of 150 answers once they're naming: more than a test could type in time.
  const many = Array.from({ length: 150 }, (_, i) => `Answer ${i + 1}`);
  await tv.routeWebSocket(/\/api\/betcha\//, (ws) => {
    ws.connectToServer().onMessage((message) => {
      const msg = String(message).startsWith("{") ? JSON.parse(String(message)) : null;
      if (msg?.type !== "state" || msg.room.phase !== "naming") return ws.send(message);
      Object.assign(msg.room.faceoff, { named: many, marks: many.map(() => true) });
      ws.send(JSON.stringify(msg));
    });
  });
  await tv.goto("/tv");
  await tv.getByRole("button", { name: "Betcha" }).click();
  const code = (await tv.getByText(/^[A-Z]{4}$/).textContent())!;

  const phones = [await newPlayer(browser), await newPlayer(browser)];
  const room = watchRoom(phones[0]!);
  for (const [i, phone] of phones.entries()) {
    await phone.goto("/betcha");
    await phone.getByLabel("Your name").fill(["Ann", "Bob"][i]!);
    await phone.getByLabel("Join with a code").fill(code);
    await phone.getByRole("button", { name: "Join" }).click();
    await expect(phone).toHaveURL(/\?room=/);
  }
  await allReady(...phones);
  await expect.poll(() => room()?.phase, { timeout: 10_000 }).toBe("bidding");
  const first = room()!.faceoff!.a === room()!.players.find((p) => p.name === "Ann")!.id ? 0 : 1;
  await phones[first]!.getByRole("button", { name: "Betcha I can name 1" }).click();
  await phones[1 - first]!.getByRole("button", { name: /^Prove it, / }).click();

  // The newest answers show, and the rest are counted.
  await expect(tv.getByText("✓ Answer 150")).toBeVisible({ timeout: 10_000 });
  await expect(tv.getByText(/^\+\d+ more$/)).toBeVisible();
  expect(crashes).toEqual([]);
});

test("a double tap on a bet doesn't leave the room", async ({ browser }) => {
  const names = ["Ann", "Bob", "Cy"];
  const phones = [await newPlayer(browser), await newPlayer(browser), await newPlayer(browser)];
  const room = watchRoom(phones[0]!);
  for (const [i, phone] of phones.entries()) {
    await phone.setViewportSize({ width: 375, height: 700 });
    await phone.goto("/betcha");
    await phone.getByLabel("Your name").fill(names[i]!);
    if (i) await phone.getByLabel("Join with a code").fill(room()!.code);
    await phone.getByRole("button", { name: i ? "Join" : "Create a room" }).click();
    await expect.poll(() => room()?.players.length).toBe(i + 1);
  }
  await allReady(...phones);
  await expect.poll(() => room()?.phase, { timeout: 10_000 }).toBe("bidding");
  const { a, b } = room()!.faceoff!;
  const phoneOf = (id: string) => phones[names.indexOf(room()!.players.find((p) => p.id === id)!.name)]!;
  await phoneOf(a)
    .getByRole("button", { name: /^Betcha I can name/ })
    .click();
  await phoneOf(b)
    .getByRole("button", { name: /^Prove it, / })
    .click();

  // The only one betting: their bet ends the step, and the page gets shorter, with Leave room moving up.
  const bettor = phoneOf(room()!.players.find((p) => p.id !== a && p.id !== b)!.id);
  const bet = bettor.getByRole("button", { name: /doesn't$/ });
  const leave = bettor.getByRole("button", { name: "Leave room" });
  // The second tap, at a person's speed: on it, just after it's moved.
  await leave.evaluate((el) => {
    const top = () => el.getBoundingClientRect().top + scrollY;
    const from = top();
    const look = setInterval(() => {
      if (Math.abs(top() - from) < 20) return;
      clearInterval(look);
      setTimeout(() => {
        el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 }));
        el.setAttribute("data-tapped", "");
      }, 200);
    }, 20);
  });
  await bet.click();
  await expect(leave).toHaveAttribute("data-tapped", "");
  await bettor.waitForTimeout(500);
  expect(room()!.players).toHaveLength(3);

  // Tapped once it's still, it leaves. (It moves again when the 3-2-1 ends and the naming starts.)
  await expect.poll(() => Date.now() > (room()?.faceoff?.startsAt ?? Infinity)).toBe(true);
  await leave.evaluate(
    (el) =>
      new Promise<void>((done) => {
        const top = () => el.getBoundingClientRect().top + scrollY;
        let [y, since] = [top(), performance.now()];
        const look = setInterval(() => {
          if (top() !== y) [y, since] = [top(), performance.now()];
          if (performance.now() - since < 900) return;
          clearInterval(look);
          done();
        }, 20);
      }),
  );
  await leave.click();
  await expect.poll(() => room()!.players.length).toBe(2);
});
