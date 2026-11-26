// For tests of a game's TV screen: the TV page (/tv) makes a new room of that game, as a TV does, and shows it.
import { screen, waitFor } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { expect } from "vitest";
import { api } from "./api";
import { renderApp } from "./render";
import { FakeWebSocket } from "./socket";

/** The games' cards on /tv, by name. */
const NAMES = { slice: "Slice", ballpark: "Ballpark", dibs: "Dibs", offside: "Offside", betcha: "Betcha" } as const;

/**
 * Opens /tv, presses `game`'s card, and makes a room (`code`). Gives the TV's connection to the room, open, and the
 * user (for clicks and keys on the TV page).
 */
export async function showOnTv(
  game: keyof typeof NAMES,
  code = "KQTR",
): Promise<{ ws: FakeWebSocket; user: ReturnType<typeof userEvent.setup>; unmount: () => void }> {
  api({ [`POST /api/${game}/rooms`]: { code } });
  const { user, unmount } = renderApp("/tv");
  await user.click(screen.getByRole("button", { name: NAMES[game] }));
  await waitFor(() => expect(FakeWebSocket.all.length).toBeGreaterThan(0));
  const ws = FakeWebSocket.last();
  expect(ws.path).toBe(`/api/${game}/rooms/${code}/ws`);
  ws.accept();
  return { ws, user, unmount };
}
