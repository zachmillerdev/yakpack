// Sign in with Google, in the corner of the Yak Pack page.
import { screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { api, calls } from "../test/api";
import { renderApp } from "../test/render";

const signedIn = { id: "u_me", displayName: "Ann", account: { name: "Ann Lee", email: "ann@example.com" } };

it("offers to sign in, coming back to this page", async () => {
  renderApp("/?x=1");
  expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/api/auth/google?return=%2F%3Fx%3D1");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("says when sign-in didn't work, and doesn't come back to that", async () => {
  renderApp("/?signin=failed");
  expect(await screen.findByRole("alert")).toHaveTextContent("Sign-in didn't work. Try again.");
  expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/api/auth/google?return=%2F");
});

it("shows your initial, with a menu to sign out", async () => {
  api({ "GET /api/me": signedIn });
  const { user } = renderApp("/");
  const button = await screen.findByRole("button", { name: "Account: Ann Lee" });
  expect(button).toHaveTextContent("A");
  expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
  await user.click(button);
  expect(screen.getByRole("menu")).toHaveTextContent("ann@example.com");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  await user.click(button);
  expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Sign out"]);
});

it("signs out, and reloads as a fresh guest", async () => {
  api({ "GET /api/me": signedIn, "POST /api/auth/signout": { ok: true } });
  const reload = vi.fn<() => void>();
  vi.stubGlobal("location", { ...window.location, reload });
  const { user } = renderApp("/");
  await user.click(await screen.findByRole("button", { name: /^Account/ }));
  await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
  await waitFor(() => expect(reload).toHaveBeenCalled());
  expect(calls.some((c) => c.method === "POST" && c.path === "/api/auth/signout")).toBe(true);
});

it("doesn't offer to sign in on a TV's browser", async () => {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
    "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 Chrome/79.0 Safari/537.36",
  );
  renderApp("/");
  expect(await screen.findByRole("heading", { name: "Playing together on a TV?" })).toBeInTheDocument();
  await waitFor(() => expect(calls.some((c) => c.path === "/api/me")).toBe(true));
  expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
  vi.restoreAllMocks();
});
