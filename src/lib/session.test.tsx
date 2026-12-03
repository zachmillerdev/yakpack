// Who this browser is (session.ts): a guest is made only before a save (POST), once per page load, and tried again
// if it failed; just looking (GET) makes no one.
import { expect, it, vi } from "vitest";
import { api, calls, fakeFetch } from "../test/api";

it("makes a session once, and again after a failure", async () => {
  vi.resetModules();
  const { ensureSession } = await import("./session");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new Error("offline")));
  expect(await ensureSession()).toBeNull();
  vi.stubGlobal("fetch", vi.fn(fakeFetch));
  api({ "POST /api/me": { id: "u_1", displayName: "Ann" } });
  expect(await ensureSession()).toEqual({ id: "u_1", displayName: "Ann" });
  expect(await ensureSession()).toEqual({ id: "u_1", displayName: "Ann" });
  expect(calls.filter((c) => c.path === "/api/me")).toEqual([{ method: "POST", path: "/api/me", body: null }]);
});

it("has no session when the server says no", async () => {
  vi.resetModules();
  const { ensureSession } = await import("./session");
  api({ "POST /api/me": new Response("", { status: 500 }) });
  expect(await ensureSession()).toBeNull();
});

it("only looks when asked who you are, and knows once a session is made", async () => {
  vi.resetModules();
  const { ensureSession, fetchMe } = await import("./session");
  api({ "GET /api/me": null, "POST /api/me": { id: "u_2", displayName: null, account: null } });
  expect(await fetchMe()).toBeNull();
  expect(await fetchMe()).toBeNull();
  await ensureSession();
  expect(await fetchMe()).toEqual({ id: "u_2", displayName: null, account: null });
  expect(calls.map((c) => c.method)).toEqual(["GET", "POST"]);
});
