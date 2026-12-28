// The account corner of the home page, signed in: your initial, and its menu. (Someone new: home.spec.ts.)
import { expect, type Page } from "@playwright/test";
import { emailFor, EMOJI_NAME, NAME, tokenFor } from "./accounts.mjs";
import { test } from "./helpers";

/** Opens the home page signed in to an account nothing else uses. Gives its email. */
async function signedIn(page: Page, what: "out" | "delete" | "stuck" | "emoji") {
  const { project, retry, repeatEachIndex } = test.info();
  const token = tokenFor(`${project.name}-${what}`, repeatEachIndex * 2 + retry);
  const url = project.use.baseURL!;
  await page.context().addCookies([{ name: "yak_session", value: token, url, httpOnly: true, secure: true, sameSite: "Lax" }]);
  await page.goto("/");
  return emailFor(token);
}

const signIn = (page: Page) => page.getByRole("link", { name: "Sign in" });

test("signed in, your initial opens a menu that signs you out", async ({ page }) => {
  const email = await signedIn(page, "out");
  const you = page.getByRole("button", { name: `Account: ${NAME}` });
  await expect(you).toHaveText(NAME[0]);
  await expect(signIn(page)).toBeHidden();

  await you.click();
  await expect(page.getByRole("menu")).toContainText(email);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();

  await you.click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(signIn(page)).toBeVisible();
  await expect(you).toBeHidden();
});

test("deleting your account asks first", async ({ page }) => {
  await signedIn(page, "delete");
  const you = page.getByRole("button", { name: `Account: ${NAME}` });
  await you.click();
  await page.getByRole("menuitem", { name: "Delete account" }).click();
  await expect(page.getByRole("alert")).toContainText("This can't be undone.");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.reload();

  await you.click();
  await page.getByRole("menuitem", { name: "Delete account" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(signIn(page)).toBeVisible();
  await expect(you).toBeHidden();
});

test("signing out that doesn't work says so, and you can try again", async ({ page }) => {
  await signedIn(page, "stuck");
  await page.route("**/api/auth/signout", (route) => route.abort(), { times: 1 });
  await page.getByRole("button", { name: `Account: ${NAME}` }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("alert")).toHaveText("That didn't work. Try again.");

  // Signed out in another tab meanwhile: Delete account finds out, instead of failing every time.
  await page.request.post("/api/auth/signout");
  await page.getByRole("menuitem", { name: "Delete account" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(signIn(page)).toBeVisible();
});

test("a name that starts with an emoji shows the whole emoji", async ({ page }) => {
  await signedIn(page, "emoji");
  await expect(page.getByRole("button", { name: `Account: ${EMOJI_NAME}` })).toHaveText("🦬");
});

test("a sign-in that failed is said once", async ({ page }) => {
  await page.goto("/api/auth/google/callback?code=x&state=y");
  await expect(page.getByRole("alert")).toHaveText("Sign-in didn't work. Try again.");
  await expect(page).toHaveURL("/");
  await page.reload();
  await expect(signIn(page)).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();
});

test("a dropped connection doesn't hide the account corner for good", async ({ page }) => {
  await page.route("**/api/me", (route) => route.abort(), { times: 1 });
  const dropped = page.waitForEvent("requestfailed");
  await page.goto("/");
  await dropped;
  await page.getByRole("link", { name: "Privacy" }).click();
  await page.getByRole("link", { name: "← Yak Pack" }).click();
  await expect(signIn(page)).toBeVisible();
});
