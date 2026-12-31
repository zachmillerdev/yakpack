// Saves what git doesn't have (the builds' downloads and Claude's cached answers, mockups, notes) to the private
// yakpack-backup repo. The Wildcard and Dibs builds do it when they finish. By hand, after new mockups or notes:
//   node scripts/backup.mjs
// Its own backup.sh does the work, in ~/Desktop/repos/yakpack-backup. Where that isn't there (the cloud), nothing happens.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

export function backUp(script = path.join(os.homedir(), "Desktop/repos/yakpack-backup/backup.sh")) {
  if (!fs.existsSync(script)) return;
  // CACHES: this copy of the repo, which may be a worktree with downloads of its own.
  const { status } = spawnSync(script, { stdio: "inherit", env: { ...process.env, CACHES: ROOT } });
  if (status !== 0) console.warn("The backup didn't work (see above). Run it again: node scripts/backup.mjs");
}

/** Back up when this script ends, even if it fails: answers it paid for are saved by then. */
export const backUpAtExit = () => process.on("exit", () => backUp());

if (process.argv[1] === fileURLToPath(import.meta.url)) backUp();
