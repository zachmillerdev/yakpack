// Runs before each UI test file (src/**/*.test.tsx): Testing Library's matchers, and stand-ins for the API and
// WebSockets, reset between tests along with this browser's storage.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { fakeFetch, resetApi } from "./api";
import { FakeWebSocket } from "./socket";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
  vi.stubGlobal("WebSocket", FakeWebSocket);
});

afterEach(() => {
  cleanup();
  // Back on the default site (see setOrigin in render.tsx).
  (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL("http://localhost:3000/");
  FakeWebSocket.all = [];
  resetApi();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
