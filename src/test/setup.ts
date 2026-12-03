// Runs before each UI test file (src/**/*.test.tsx): Testing Library's matchers, and stand-ins for the API and
// WebSockets, reset between tests along with this browser's storage.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, vi } from "vitest";
import { fakeFetch, resetApi } from "./api";
import { FakeWebSocket } from "./socket";
import { forgetSession } from "../lib/session";
import { preloadPages } from "../lib/lazyPage";
import "../App";

// Every page's code, loaded up front, so tests see a page as soon as they render it (lazyPage.tsx).
beforeAll(preloadPages);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
  vi.stubGlobal("WebSocket", FakeWebSocket);
});

afterEach(async () => {
  cleanup();
  // Requests already on their way (a page's own, once GET /api/me is back) reach the fake API, not the network.
  vi.useRealTimers();
  await new Promise((ok) => setTimeout(ok, 0));
  FakeWebSocket.all = [];
  resetApi();
  forgetSession();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
