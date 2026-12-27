// The Worker's pages (previews.ts).
import { expect, it } from "vitest";
import type { Env } from "./env";
import { servePage } from "./previews";

it("answers a POST to an address that isn't a file, without crashing on its used-up body", async () => {
  // Like the real assets: reads what it's sent, and has no file at this address.
  const ASSETS = {
    fetch: async (request: Request) => {
      await request.text();
      return new Response("Not found", { status: new URL(request.url).pathname === "/" ? 405 : 404 });
    },
  };
  const request = new Request("https://yakpack.fun/xmlrpc.php", { method: "POST", body: "x=1" });
  expect((await servePage(request, { ASSETS } as unknown as Env)).status).toBe(405);
});
