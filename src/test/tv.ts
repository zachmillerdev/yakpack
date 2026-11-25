// For tests of a game's TV screen: the TV page (/tv) makes a new room of that game, as a TV does, and shows it.
import { act, screen, waitFor } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { expect } from "vitest";
import { api } from "./api";
import { renderApp } from "./render";
import { FakeWebSocket } from "./socket";

/** The games in /tv's slider order: how many times right from the first. */
const STEPS = { slice: 0, ballpark: 1, dibs: 2, offside: 3 } as const;

/**
 * Opens /tv, picks `game` with the remote's right arrow, and makes a room (`code`). Gives the TV's connection to the
 * room, open, and the user (for clicks and keys on the TV page).
 */
export async function showOnTv(
  game: keyof typeof STEPS,
  code = "KQTR",
): Promise<{ ws: FakeWebSocket; user: ReturnType<typeof userEvent.setup> }> {
  api({ [`POST /api/${game}/rooms`]: { code } });
  const { user } = renderApp("/tv");
  const create = () => screen.getByRole("button", { name: "Create room" });
  act(() => create().focus());
  for (let i = 0; i < STEPS[game]; i++) await user.keyboard("{ArrowRight}");
  await user.click(create());
  await waitFor(() => expect(FakeWebSocket.all.length).toBeGreaterThan(0));
  const ws = FakeWebSocket.last();
  expect(ws.path).toBe(`/api/${game}/rooms/${code}/ws`);
  ws.accept();
  return { ws, user };
}
