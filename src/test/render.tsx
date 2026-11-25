// Render the whole app at an address, as a test.
import { render, type RenderResult } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import App from "../App";

/** Where the app is now (path and query, and the link state it was opened with), kept up to date as it navigates. */
export const location: { current: string; state?: unknown } = { current: "" };

function TrackLocation() {
  const l = useLocation();
  location.current = l.pathname + l.search;
  location.state = l.state;
  return null;
}

/** The app at `path`, with a user to click and type. */
export function renderApp(path: string): RenderResult & { user: ReturnType<typeof userEvent.setup> } {
  const user = userEvent.setup();
  const result = render(
    <MemoryRouter initialEntries={[path]}>
      <TrackLocation />
      <App />
    </MemoryRouter>,
  );
  return { ...result, user };
}
