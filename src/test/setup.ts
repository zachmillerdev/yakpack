// Runs before each UI test file (src/**/*.test.tsx): Testing Library's matchers, and stand-ins for the API and
// WebSockets, reset between tests along with this browser's storage.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { fakeFetch, resetApi } from "./api";
import { FakeWebSocket } from "./socket";
import { forgetSession } from "../lib/session";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
  vi.stubGlobal("WebSocket", FakeWebSocket);
});

afterEach(() => {
  cleanup();
  FakeWebSocket.all = [];
  resetApi();
  forgetSession();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
