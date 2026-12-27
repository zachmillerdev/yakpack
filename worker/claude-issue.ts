// Starts Claude on something as it happens: opens a GitHub issue whose label a scheduled task in Claude's cloud waits
// for (docs/automation.md). Without the GITHUB_ISSUES_TOKEN secret it does nothing.
import { dailyDay } from "../src/lib/daily/daily";
import type { Env } from "./env";

const ISSUES = "https://api.github.com/repos/zachmillerdev/yakpack/issues";

export interface ClaudeIssue {
  /** The issue's label, which says what Claude should do with it: "crash". */
  label: string;
  /** What it's about. Each key gets one issue, ever. */
  key: string;
  /** Anyone can read both of these, so never put in text a visitor sent. */
  title: string;
  body: string;
  /** The most issues with this label in a day, for the whole site: each one starts a paid run. */
  perDay: number;
}

/**
 * Take `key`, unless it's taken or the day's are used up. One statement, so requests at the same moment can't go over.
 * Kept in grade_counts, a plain table of counts by name: "crash:1a2b3c" and the day it was taken, like 20261227.
 */
async function take(env: Env, { label, key, perDay }: ClaudeIssue): Promise<boolean> {
  const taken = await env.DB.prepare(
    `INSERT INTO grade_counts (day, n)
     SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM grade_counts WHERE day >= ?3 AND day < ?4 AND n = ?2) < ?5
     ON CONFLICT (day) DO NOTHING RETURNING n`,
  )
    .bind(`${label}:${key}`, Number(dailyDay().replaceAll("-", "")), `${label}:`, `${label};`, perDay)
    .first<number>("n");
  return taken !== null;
}

/**
 * Open the issue, once per key and at most `perDay` a day. Says whether it did, and never throws. A key stays taken if
 * GitHub fails, so trying again can't go over the day's limit. Run it after the response is sent: `later(env, …)`.
 */
export async function openClaudeIssue(env: Env, issue: ClaudeIssue): Promise<boolean> {
  if (!env.GITHUB_ISSUES_TOKEN) return false;
  try {
    if (!(await take(env, issue))) return false;
    const res = await fetch(ISSUES, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.GITHUB_ISSUES_TOKEN}`,
        accept: "application/vnd.github+json",
        "content-type": "application/json",
        "user-agent": "yakpack",
        "x-github-api-version": "2022-11-28",
      },
      body: JSON.stringify({ title: issue.title, body: issue.body, labels: [issue.label] }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("GitHub didn't open an issue", issue.label, res.status);
    return res.ok;
  } catch (err) {
    console.error("Couldn't open an issue", issue.label, err);
    return false;
  }
}
