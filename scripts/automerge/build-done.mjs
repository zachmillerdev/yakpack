// Waits for Cloudflare to build and deploy a commit of main. Fails if the build did, or never came.
//   node scripts/automerge/build-done.mjs <commit>
// When commits land seconds apart, Cloudflare builds only the newest of those waiting. A commit it skipped is fine: the
// newer one has it too, and gets its own smoke test. Says so in the step's output (`replaced=true`), to test nothing here.
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { api, buildOf, wait } from "./github.mjs";

/** How a commit's build went: Cloudflare's word for it, "replaced" by a newer commit's, or "not started". */
export async function buildResult(sha) {
  let build;
  for (let i = 0; i < 60; i++) {
    if (i) await wait(10);
    build = buildOf(sha);
    if (build?.status === "completed") return build.conclusion;
    // Cloudflare builds in order, so once a newer commit has a build, one without won't get any.
    if (!build && api(`compare/${sha}...main`).commits.some((c) => buildOf(c.sha))) return "replaced";
  }
  return build?.status ?? "not started";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const result = await buildResult(process.argv[2]);
  console.log(`Cloudflare's build: ${result}`);
  if (result === "replaced") appendFileSync(/** @type {string} */ (process.env.GITHUB_OUTPUT), "replaced=true\n");
  else if (result !== "success") process.exitCode = 1;
}
