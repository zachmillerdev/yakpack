import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router";
import { useResultsBack } from "./useResultsBack";

function Back({ slug }: { slug: string }) {
  const back = useResultsBack(slug, { to: `/${slug}/history`, label: "Your games" });
  return <a href={back.to}>{back.label}</a>;
}

const at = (slug: string, state: unknown) =>
  render(
    <MemoryRouter initialEntries={[{ pathname: `/${slug}/results/g_1`, state }]}>
      <Back slug={slug} />
    </MemoryRouter>,
  );

describe("useResultsBack", () => {
  it("goes back to the room a game summary was opened from", () => {
    at("slice", { room: "/slice?room=KQTR" });
    expect(screen.getByRole("link", { name: "Room KQTR" })).toHaveAttribute("href", "/slice?room=KQTR");
  });

  it("goes back to the Daily it was opened from", () => {
    at("ballpark", { daily: "/ballpark/daily/2026-11-22", dailyName: "Daily lineup #40" });
    expect(screen.getByRole("link", { name: "Daily lineup #40" })).toHaveAttribute("href", "/ballpark/daily/2026-11-22");
  });

  it("ignores another game's room", () => {
    at("ballpark", { room: "/slice?room=KQTR" });
    expect(screen.getByRole("link", { name: "Your games" })).toHaveAttribute("href", "/ballpark/history");
  });

  it("ignores an address that isn't a room", () => {
    at("slice", { room: "https://example.com/?room=KQTR" });
    expect(screen.getByRole("link", { name: "Your games" })).toBeInTheDocument();
  });
});
