// Friends: asking someone in your lobby, joining them from the home page and a game's page, and removing people.
import { expect, type Browser, type Locator, type Page } from "@playwright/test";
import { newPlayer, test } from "./helpers";
import { checkLayout } from "./layout";

/** Ann and Bob in one lobby, Ann the host. */
async function lobby(browser: Browser, game = "hivemind"): Promise<{ ann: Page; bob: Page; url: string }> {
  const [ann, bob] = [await newPlayer(browser), await newPlayer(browser)];
  await ann.goto(`/${game}`);
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/room=[A-Z]{4}/);
  const url = ann.url();
  await bob.goto(`/${game}`);
  await bob.getByLabel("Your name").fill("Bob");
  await bob.getByLabel("Join with a code").fill(url.slice(-4));
  await bob.getByRole("button", { name: "Join", exact: true }).click();
  await expect(ann.getByText("Bob", { exact: true })).toBeVisible();
  return { ann, bob, url };
}

/** The same, already friends. */
async function friends(browser: Browser, game?: string) {
  const room = await lobby(browser, game);
  await room.ann.getByRole("button", { name: "Send Bob a friend request" }).click();
  await room.bob.getByRole("button", { name: "Ann sent you a friend request" }).click();
  await room.bob.getByRole("button", { name: "Accept" }).click();
  await expect(room.ann.getByRole("img", { name: "Bob is your friend" })).toBeVisible();
  return room;
}

/** Tap something that leads to `url`: again if it did nothing, as it does just after a list of friends has changed. */
async function follow(link: Locator, url: string | RegExp) {
  await expect(async () => {
    await link.click({ timeout: 2_000 });
    await expect(link.page()).toHaveURL(url, { timeout: 2_000 });
  }).toPass();
}

/** Friends' rooms, as the server would list them. */
const roomsOf = (names: string[], game = "slice") =>
  names.map((name, i) => ({
    game,
    code: `ABC${"DEFGHJKMNP"[i]}`,
    friends: [{ id: `f_${name}`, name }],
    lobby: true,
    players: 3,
    max: 8,
    full: false,
  }));

/** Stand in for the server's list of friends. Change what's in the result, then `again` has the page ask for it. */
async function fakeFriends(page: Page, names: string[]) {
  const lists = { friends: names.map((name) => ({ id: `f_${name}`, name })), requests: [], sent: [], playing: roomsOf([]), visible: true };
  await page.route("**/api/friends", (route) => route.fulfill({ json: lists }));
  return { lists, again: () => page.evaluate(() => void window.dispatchEvent(new Event("online"))) };
}

test("a friend request in the lobby: sent, cancelled, sent again and accepted", async ({ browser }) => {
  const { ann, bob } = await lobby(browser);
  const ask = ann.getByRole("button", { name: "Send Bob a friend request" });
  const asked = ann.getByRole("button", { name: "Friend request sent to Bob" });
  const got = bob.getByRole("button", { name: "Ann sent you a friend request" });
  await ask.click();
  await expect(got).toBeVisible();
  for (const page of [ann, bob]) await checkLayout(page, "Lobby, asked");

  // (Not at once: that's a double tap, which only asks.)
  await ann.waitForTimeout(700);
  await asked.click();
  await expect(ann.getByText("Friend request sent", { exact: true })).toBeVisible();
  await checkLayout(ann, "Lobby, request sent");
  await ann.keyboard.press("Escape");
  await expect(ann.getByRole("button", { name: "Cancel request" })).toBeHidden();
  await asked.click();
  await ann.getByRole("button", { name: "Cancel request" }).click();
  await expect(ask).toBeVisible();
  await expect(got).toBeHidden();

  await ask.click();
  await got.click();
  await checkLayout(bob, "Lobby, answering");
  await bob.getByRole("button", { name: "Accept" }).click();
  await expect(bob.getByRole("img", { name: "Ann is your friend" })).toBeVisible();
  await expect(ann.getByRole("img", { name: "Bob is your friend" })).toBeVisible();
});

test("a friend request that doesn't go through says so", async ({ browser }) => {
  const { ann, bob } = await lobby(browser);
  const ask = ann.getByRole("button", { name: "Send Bob a friend request" });
  await expect(ask).toBeVisible();
  await ann.route("**/api/friends/room/**", (route) => route.abort());
  await ask.click();
  await expect(ann.getByRole("alert")).toHaveText("That didn't go through. Try again.");
  await expect(ask).toBeVisible();

  // The same for accepting one.
  await bob.getByRole("button", { name: "Send Ann a friend request" }).click();
  await expect(bob.getByRole("button", { name: "Friend request sent to Ann" })).toBeVisible();
  await ann.unroute("**/api/friends/room/**");
  const got = ann.getByRole("button", { name: "Bob sent you a friend request" });
  await ann.evaluate(() => void window.dispatchEvent(new Event("online")));
  await expect(got).toBeVisible();
  await ann.route("**/api/friends/room/**", (route) => route.abort());
  await got.click();
  await ann.getByRole("button", { name: "Accept" }).click();
  await expect(ann.getByRole("alert")).toHaveText("That didn't go through. Try again.");
  await expect(got).toBeVisible();
});

test("friend icons turn up even if they couldn't load at first", async ({ browser }) => {
  const { ann, url } = await lobby(browser);
  const cat = await newPlayer(browser);
  let asked = 0;
  await cat.route("**/api/friends/room/**", (route) => (asked++ < 2 ? route.fulfill({ status: 500 }) : route.continue()));
  await cat.goto(url);
  await expect(cat.getByRole("button", { name: "Send Ann a friend request" })).toBeVisible({ timeout: 10_000 });
  await ann.close();
});

test("asking each other at the same moment: both see they're friends", async ({ browser }) => {
  const { ann, bob } = await lobby(browser);
  const asks = [
    ann.getByRole("button", { name: "Send Bob a friend request" }),
    bob.getByRole("button", { name: "Send Ann a friend request" }),
  ];
  for (const ask of asks) await expect(ask).toBeVisible();
  // Ann's answer comes back late, after she's heard about Bob's.
  await ann.route("**/api/friends/room/**", async (route) => {
    const res = await route.fetch();
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 1_000));
    await route.fulfill({ response: res });
  });
  await Promise.all(asks.map((ask) => ask.click()));
  await expect(ann.getByRole("img", { name: "Bob is your friend" })).toBeVisible();
  await expect(bob.getByRole("img", { name: "Ann is your friend" })).toBeVisible();
});

for (const game of ["hivemind", "betcha", "wildcard", "her-name", "dibs", "slice", "offside", "ballpark"])
  test(`the smallest phones: a long name, and answering a friend request, fit in ${game}'s lobby`, async ({ browser }) => {
    const { ann, bob } = await lobby(browser, game);
    await ann.setViewportSize({ width: 320, height: 640 });
    await bob.getByRole("button", { name: "Change your name" }).click();
    await bob.getByRole("textbox", { name: "Your name" }).fill("WWWWWWWW");
    await bob.getByRole("button", { name: "Save" }).click();
    await bob.getByRole("button", { name: "Send Ann a friend request" }).click();
    const got = ann.getByRole("button", { name: "WWWWWWWW sent you a friend request" });
    await got.click();
    const pop = (await ann.locator("[popover]").boundingBox())!;
    expect(pop.x, "pop-up").toBeGreaterThanOrEqual(0);
    expect(pop.x + pop.width, "pop-up").toBeLessThanOrEqual(320);
    await ann.keyboard.press("Escape");
    // The name's text, not its box, stops before the icons.
    const gap = await got.evaluate((button) => {
      const end = button.closest("li, tr, div")!.querySelector("[class*=end]")!;
      const name = document.createRange();
      name.selectNodeContents(end.previousElementSibling!);
      return end.getBoundingClientRect().left - Math.max(...[...name.getClientRects()].map((r) => r.right));
    });
    expect(gap, "name and icons").toBeGreaterThanOrEqual(0);
  });

test("removing a player asks first", async ({ browser }) => {
  const { ann, bob } = await lobby(browser);
  await expect(bob.getByRole("button", { name: /^Remove/ })).toBeHidden();
  const remove = ann.getByRole("button", { name: "Remove Bob" });
  const box = ann.getByRole("dialog", { name: "Remove Bob from the room?" });
  // A double tap opens it, and doesn't close it again.
  await remove.dblclick();
  await checkLayout(ann, "Remove a player?");
  await box.getByRole("button", { name: "Cancel" }).click();
  await expect(box).toBeHidden();
  await expect(remove).toBeFocused();
  await expect(ann.getByText("Bob", { exact: true })).toBeVisible();

  await remove.click();
  await box.getByRole("button", { name: "Remove" }).click();
  await expect(ann.getByText("Bob", { exact: true })).toBeHidden();
  await expect(bob).not.toHaveURL(/room=/);
});

test("joining a friend from the home page, and from their game's page", async ({ browser }) => {
  const { bob, url } = await friends(browser);
  await bob.goto("/");
  await expect(bob.getByText(/Hivemind · \d of 8/)).toBeVisible();
  await checkLayout(bob, "Home, a friend playing");
  await follow(bob.getByRole("link", { name: "Join Ann in Hivemind" }), url);
  await expect(bob.getByText("Players (2/8)")).toBeVisible();

  // Only that game's page has it.
  await bob.goto("/betcha");
  await expect(bob.getByRole("button", { name: "Create a room" })).toBeVisible();
  await expect(bob.getByRole("button", { name: "Join Ann" })).toBeHidden();
  await bob.goto("/hivemind");
  await expect(bob.getByRole("button", { name: "Join Ann" })).toBeVisible();
  await checkLayout(bob, "Game page, a friend playing");
  await follow(bob.getByRole("button", { name: "Join Ann" }), url);

  // From the Friends page, Leave goes back to it.
  await bob.goto("/friends");
  await follow(bob.getByRole("link", { name: "Join Ann in Hivemind" }), url);
  await follow(bob.getByRole("button", { name: "Leave room" }), /\/friends$/);
});

test("the Friends page: answering a request, hiding, and removing a friend who's playing", async ({ browser }) => {
  const { ann, bob } = await lobby(browser, "slice");
  await ann.getByRole("button", { name: "Send Bob a friend request" }).click();
  await expect(bob.getByRole("button", { name: "Ann sent you a friend request" })).toBeVisible();
  await bob.goto("/");
  await bob.getByRole("link", { name: "Friends, 1 friend request" }).click();
  await expect(bob.getByRole("heading", { name: "Friend requests" })).toBeVisible();
  await bob.getByRole("button", { name: "Accept Ann" }).click();
  await expect(bob.getByRole("link", { name: "Join Ann in Slice" })).toBeVisible();
  await expect(bob.getByText("Sign in to keep your friends")).toBeVisible();
  await checkLayout(bob, "Friends page");

  // Ann hides, and Bob's page stops showing her room.
  const page = await ann.context().newPage();
  await page.goto("/friends");
  await page.getByRole("switch", { name: "Friends can join my games" }).click();
  await expect(page.getByRole("switch")).not.toBeChecked();
  await bob.reload();
  await expect(bob.getByRole("button", { name: "Remove Ann" })).toBeVisible();
  await expect(bob.getByRole("link", { name: /^Join Ann/ })).toBeHidden();
  await page.getByRole("switch").click();
  await expect(page.getByRole("switch")).toBeChecked();
  await bob.reload();
  await expect(bob.getByRole("link", { name: "Join Ann in Slice" })).toBeVisible();

  await bob.getByRole("button", { name: "Remove Ann" }).click();
  const box = bob.getByRole("dialog", { name: "Remove Ann as a friend?" });
  await checkLayout(bob, "Remove a friend?");
  await box.getByRole("button", { name: "Cancel" }).click();
  await expect(bob.getByRole("button", { name: "Remove Ann" })).toBeVisible();
  await bob.getByRole("button", { name: "Remove Ann" }).click();
  await box.getByRole("button", { name: "Remove" }).click();
  await expect(bob.getByText(/^No friends yet/)).toBeVisible();
});

test("a Friends page that can't load says so, and tries again", async ({ page }) => {
  await page.route("**/api/friends", (route) => route.abort(), { times: 1 });
  await page.goto("/friends");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(/^No friends yet/)).toBeVisible();
});

test("lots of friends playing: the home page and a game's page stay the same size", async ({ page, isMobile }) => {
  const rooms = ["Dee", "Kai", "Zoe", "Leo", "Priya", "Omar"].map((name, i) => ({
    game: "slice",
    code: `ABC${"DEFGHJ"[i]}`,
    friends: [{ id: `f_${name}`, name }],
    lobby: true,
    players: i === 5 ? 8 : 3,
    max: 8,
    full: i === 5,
  }));
  let playing: typeof rooms = [];
  await page.route("**/api/friends", (route) =>
    route.fulfill({ json: { friends: rooms.flatMap((r) => r.friends), requests: [], sent: [], playing, visible: true } }),
  );
  const today = page.getByRole("region", { name: "Today's puzzles" });
  await page.goto("/");
  await expect(today).toBeVisible();
  // (Its height changes a little as the fonts load.)
  const height = async () => {
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    return (await today.boundingBox())!.height;
  };
  const before = await height();

  playing = rooms;
  await page.reload();
  await expect(page.getByRole("link", { name: "Join Dee in Slice" })).toBeVisible();
  await expect.poll(height).toBe(before);
  await checkLayout(page, "Home, lots of friends");
  const last = page.getByText("Omar", { exact: true });
  await expect(last).not.toBeInViewport();
  if (isMobile) await last.scrollIntoViewIfNeeded();
  else await page.getByRole("button", { name: "More friends" }).click();
  await expect(last).toBeInViewport();
  await expect(page.getByRole("link", { name: /Omar/ })).toBeHidden();

  await page.goto("/slice");
  await expect(page.getByRole("button", { name: /^Join (Dee|Kai|Zoe)$/ })).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Join Leo" })).toBeHidden();
  // Friends' Join buttons line up with the room code's.
  const [friend, code] = [page.getByRole("button", { name: "Join Dee" }), page.getByRole("button", { name: "Join", exact: true })];
  const [a, b] = [(await friend.boundingBox())!, (await code.boundingBox())!];
  expect([a.x, a.width, a.height]).toEqual([b.x, b.width, b.height]);
  await checkLayout(page, "Game page, lots of friends");
  await follow(page.getByRole("link", { name: "See all 6" }), /\/friends$/);
  await expect(page.getByRole("link", { name: "Join Leo in Slice" })).toBeVisible();
});

test("a friend's room turning up as you tap Join doesn't take you there", async ({ page }) => {
  const { lists, again } = await fakeFriends(page, ["Dee"]);
  await page.goto("/slice");
  await page.getByLabel("Join with a code").fill("WXYZ");
  lists.playing = roomsOf(["Dee"]);
  const tapped = page.evaluate(async () => {
    for (;;) {
      const join = document.querySelector<HTMLElement>('button[aria-label="Join Dee"]');
      if (join) return join.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
      await new Promise(requestAnimationFrame);
    }
  });
  await again();
  expect(await tapped, "the tap did something").toBe(false);
  await expect(page).toHaveURL(/slice$/);
  await follow(page.getByRole("button", { name: "Join Dee" }), /room=ABCD/);
});

test("a long Friends page says a tap didn't work where you are", async ({ page }) => {
  await fakeFriends(
    page,
    Array.from({ length: 30 }, (_, i) => `P${i}`),
  );
  await page.route("**/api/friends/*", (route) => route.fulfill({ status: 500 }));
  await page.goto("/friends");
  const alert = page.getByRole("alert");
  await page.getByRole("button", { name: "Remove P29" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  await expect(alert).toBeInViewport();
  await checkLayout(page, "Friends page, didn't work");
  // The switch goes back.
  await page.getByRole("switch").click();
  await expect(alert).toBeInViewport();
  await expect(page.getByRole("switch")).toBeChecked();
});

test("the home page's friends: arrows once a room's too wide, and none on a TV", async ({ page, isMobile, browser }) => {
  test.skip(isMobile, "Phones have no arrows");
  await page.setViewportSize({ width: 1000, height: 800 });
  const { lists, again } = await fakeFriends(page, ["Dee", "Kai", "Zoe"]);
  lists.playing = roomsOf(["Dee", "Kai", "Zoe"]);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Join Zoe in Slice" })).toBeVisible();
  await expect(page.getByRole("button", { name: "More friends" })).toBeHidden();
  lists.playing[0]!.friends = ["Wilhelm", "Wolfgang", "Winnie"].map((name) => ({ id: `f_${name}`, name }));
  lists.playing[1]!.friends = ["Montague", "Marmaduk", "Minnie"].map((name) => ({ id: `f_${name}`, name }));
  await again();
  await expect(page.getByRole("button", { name: "More friends" })).toBeVisible();

  const tv = await browser.newPage({ userAgent: "Mozilla/5.0 (SMART-TV; LINUX; Tizen 7.0) AppleWebKit/537.36 94.0 TV Safari/537.36" });
  (await fakeFriends(tv, ["Dee"])).lists.playing = roomsOf(["Dee"]);
  await tv.goto("/");
  await expect(tv.getByRole("region", { name: "Today's puzzles" })).toBeVisible();
  await expect(tv.getByText("Dee", { exact: true })).toBeHidden();
  await tv.close();
});
