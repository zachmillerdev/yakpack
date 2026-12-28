// Friends: asking someone in your lobby, joining them from the home page and a game's page, and removing people.
import { expect, type Browser, type Page } from "@playwright/test";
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

test("a friend request in the lobby: sent, cancelled, sent again and accepted", async ({ browser }) => {
  const { ann, bob } = await lobby(browser);
  const ask = ann.getByRole("button", { name: "Send Bob a friend request" });
  const asked = ann.getByRole("button", { name: "Friend request sent to Bob" });
  const got = bob.getByRole("button", { name: "Ann sent you a friend request" });
  await ask.click();
  await expect(got).toBeVisible();
  for (const page of [ann, bob]) await checkLayout(page, "Lobby, asked");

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
  const { ann } = await lobby(browser);
  await ann.route("**/api/friends/room/**", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  const ask = ann.getByRole("button", { name: "Send Bob a friend request" });
  await ask.click();
  await expect(ann.getByRole("alert")).toHaveText("That didn't go through. Try again.");
  await expect(ask).toBeVisible();
});

test("removing a player asks first", async ({ browser }) => {
  const { ann, bob } = await lobby(browser);
  await expect(bob.getByRole("button", { name: /^Remove/ })).toBeHidden();
  const remove = ann.getByRole("button", { name: "Remove Bob" });
  const box = ann.getByRole("dialog", { name: "Remove Bob from the room?" });
  await remove.click();
  await checkLayout(ann, "Remove a player?");
  await box.getByRole("button", { name: "Cancel" }).click();
  await expect(box).toBeHidden();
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
  await bob.getByRole("link", { name: "Join Ann in Hivemind" }).click();
  await expect(bob).toHaveURL(url);
  await expect(bob.getByText("Players (2/8)")).toBeVisible();

  // Only that game's page has it.
  await bob.goto("/betcha");
  await expect(bob.getByRole("button", { name: "Create a room" })).toBeVisible();
  await expect(bob.getByRole("button", { name: "Join Ann" })).toBeHidden();
  await bob.goto("/hivemind");
  await expect(bob.getByRole("button", { name: "Join Ann" })).toBeVisible();
  await checkLayout(bob, "Game page, a friend playing");
  await bob.getByRole("button", { name: "Join Ann" }).click();
  await expect(bob).toHaveURL(url);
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
  const before = (await today.boundingBox())!.height;

  playing = rooms;
  await page.reload();
  await expect(page.getByRole("link", { name: "Join Dee in Slice" })).toBeVisible();
  expect((await today.boundingBox())!.height).toBe(before);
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
  await page.getByRole("link", { name: "See all 6" }).click();
  await expect(page.getByRole("link", { name: "Join Leo in Slice" })).toBeVisible();
});
