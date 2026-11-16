// The guest session (session.ts): asked for once per page load, and tried again if it failed.
import { expect, it, vi } from "vitest";
import { api, calls, fakeFetch } from "../test/api";

it("asks for a session once, and again after a failure", async () => {
  vi.resetModules();
  const { ensureSession } = await import("./session");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new Error("offline")));
  expect(await ensureSession()).toBeNull();
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
  api({ "GET /api/me": { id: "u_1", displayName: "Ann" } });
  expect(await ensureSession()).toEqual({ id: "u_1", displayName: "Ann" });
  expect(await ensureSession()).toEqual({ id: "u_1", displayName: "Ann" });
  expect(calls.filter((c) => c.path === "/api/me")).toHaveLength(1);
});

it("has no session when the server says no", async () => {
  vi.resetModules();
  const { ensureSession } = await import("./session");
  api({ "GET /api/me": new Response("", { status: 500 }) });
  expect(await ensureSession()).toBeNull();
});
