// The home page's main buttons, as someone new sees them. The live check (smoke.mjs) looks for them, and so do the
// end-to-end tests (e2e/home.spec.ts), so renaming one without changing it here fails before it's on the site.

/** @param {import("@playwright/test").Page} page */
export const mainButtons = (page) => ({
  "Sign in": page.getByRole("link", { name: "Sign in", exact: true }),
  "Create a room": page.getByRole("button", { name: "Create a room", exact: true }),
  Join: page.getByRole("button", { name: "Join", exact: true }),
  "Today's puzzles": page.locator('a[href^="/slice/daily/"]').first(),
});
