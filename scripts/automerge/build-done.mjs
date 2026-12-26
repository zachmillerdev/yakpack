// Waits for Cloudflare to build and deploy a commit of main. Fails if the build did, or never came.
//   node scripts/automerge/build-done.mjs <commit>
import { buildOf, wait } from "./github.mjs";

let build;
for (let i = 0; i < 60 && build?.status !== "completed"; i++) {
  if (i) await wait(10);
  build = buildOf(process.argv[2]);
}
console.log(`Cloudflare's build: ${build?.conclusion ?? build?.status ?? "not started"}`);
if (build?.conclusion !== "success") process.exitCode = 1;
