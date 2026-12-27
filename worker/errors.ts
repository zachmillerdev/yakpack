// POST /api/errors: a page's crash (src/lib/errors.ts), written to the Worker's logs with its own errors. Read them
// with scripts/errors.mjs. Anyone can send anything here, so whatever reads the logs must treat it as untrusted text.
// A new kind of crash also starts Claude on it, through a GitHub issue (docs/automation.md, "Crash to fix").
import { gameAt } from "../src/games/list";
import { crashId } from "../src/lib/crash";
import { openClaudeIssue } from "./claude-issue";
import type { Env } from "./env";
import { overLimit } from "./http";
import { later } from "./session";

const MAX_BYTES = 10_000;
/** The most crashes Claude starts on in a day. Anyone can send made-up ones, and each costs a run. */
export const MAX_CRASHES_A_DAY = 20;

/** "Chrome 143 on Android": enough to reproduce a bug, too little to tell people apart. */
export function browserName(userAgent: string): string {
  // (Edge, Opera and Samsung's browser say Chrome too.)
  const [, name, version] = /(Edg|OPR|SamsungBrowser|Firefox|FxiOS|CriOS)\/(\d+)/.exec(userAgent) ??
    /(Chrome)\/(\d+)/.exec(userAgent) ??
    /(Safari)/.exec(userAgent) ?? [undefined, "Other"];
  const os = /Web0S|SmartTV|Tizen/.test(userAgent)
    ? "TV"
    : ["iPhone", "iPad", "Android", "Windows", "Mac OS X", "Linux"].find((name) => userAgent.includes(name));
  const safari = name === "Safari" ? /Version\/(\d+)/.exec(userAgent)?.[1] : undefined;
  return [name, version ?? safari, os && `on ${os}`].filter(Boolean).join(" ");
}

/** Whether `build` is the one that's live: an old page's crash may be fixed already. */
async function isLive(build: string, env: Env): Promise<boolean> {
  const res = await env.ASSETS.fetch("https://assets.local/version.json");
  const live = res.ok ? ((await res.json()) as { id?: unknown }) : null;
  return !!build && live?.id === build;
}

/**
 * Start Claude on a crash of a new kind. The issue is public, so it only has the crash's id and the game: Claude finds
 * the report in the logs by that id.
 */
async function startOnCrash(message: string, path: string, build: string, env: Env): Promise<void> {
  if (!env.GITHUB_ISSUES_TOKEN) return;
  try {
    if (!(await isLive(build, env))) return;
    const game = gameAt(path);
    const id = await crashId(message, game?.slug);
    await openClaudeIssue(env, {
      label: "crash",
      key: id,
      title: `Crash ${id} ${game ? `in ${game.name}` : "outside the games"}`,
      body: `A new kind of crash in a player's browser. Claude is looking into it (\`.claude/skills/crash/SKILL.md\`).\n\nThe report: \`node scripts/errors.mjs --crash ${id}\``,
      perDay: MAX_CRASHES_A_DAY,
    });
  } catch (err) {
    console.error("Couldn't check a crash", err);
  }
}

export async function reportError(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
  if (await overLimit(env.ERROR_LIMITER, request)) return new Response(null, { status: 429 });
  if (Number(request.headers.get("content-length") ?? MAX_BYTES + 1) > MAX_BYTES) return new Response(null, { status: 413 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const text = (key: string, max: number) => (typeof body?.[key] === "string" ? body[key].slice(0, max) : "");
  const message = text("message", 300);
  if (!message) return new Response(null, { status: 400 });
  const [path, build] = [text("path", 100), text("build", 20)];
  console.error({
    event: "browser_error",
    message,
    stack: text("stack", 2000),
    path,
    build,
    browser: browserName(request.headers.get("user-agent") ?? ""),
  });
  await later(env, startOnCrash(message, path, build, env));
  return new Response(null, { status: 204 });
}
