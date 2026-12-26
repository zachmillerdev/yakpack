// GitHub's API, through its command line tool (on every Actions runner), signed in with GH_TOKEN.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

export const repo = process.env.GITHUB_REPOSITORY;
/** What started this workflow. */
export const event = () => JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));

export const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 28 }).trim();
export const gh = (...args) => run("gh", ...args);
export const api = (path) => JSON.parse(gh("api", `repos/${repo}/${path}`));
/** Every page of a list. */
export const apiAll = (path) => JSON.parse(gh("api", "--paginate", "--slurp", `repos/${repo}/${path}`)).flat();

/** Whether main waits for its checks, so automerge can be trusted to. */
export const branchRules = () => apiAll("rules/branches/main");
