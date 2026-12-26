// Screenshots for pull requests (pr-images.mjs), against a throwaway repository.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { BRANCH, table, upload } from "./pr-images.mjs";

let dir, cwd;
const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const picture = (name, contents) => {
  writeFileSync(join(dir, name), contents);
  return join(dir, name);
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "pr-images-test-"));
  cwd = join(dir, "repo");
  execFileSync("git", ["init", "-q", "--bare", join(dir, "remote.git")]);
  execFileSync("git", ["init", "-q", "-b", "main", cwd]);
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.com");
  git("remote", "add", "origin", join(dir, "remote.git"));
  writeFileSync(join(cwd, "code.txt"), "code");
  git("add", ".");
  git("commit", "-qm", "code");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it("adds pictures to their own branch, keeps earlier ones and leaves the checkout alone", () => {
  writeFileSync(join(cwd, "code.txt"), "half-finished");
  const before = [git("status", "--porcelain"), git("rev-parse", "HEAD")];
  const [first] = upload([picture("after.png", "one")], { cwd });
  const [second] = upload([picture("after.png", "two")], { cwd });
  expect([git("status", "--porcelain"), git("rev-parse", "HEAD")]).toEqual(before);

  git("fetch", "-q", "origin", BRANCH);
  const files = git("ls-tree", "--name-only", "FETCH_HEAD").split("\n");
  expect(files).toHaveLength(2); // No code.txt, and the second after.png didn't replace the first.
  for (const url of [first, second]) {
    const [commit, path] = url.split("/").slice(-2);
    expect(files).toContain(path);
    expect(["one", "two"]).toContain(git("show", `${commit}:${path}`));
  }
});

it("only takes pictures", () => {
  expect(() => upload([picture(".env.logs", "secret")], { cwd })).toThrow("Not a picture");
});

it("heads each picture with its file name", () => {
  expect(table(["x/before-375.png", "x/after-375.png"], ["u1", "u2"])).toBe(
    '| before 375 | after 375 |\n| --- | --- |\n| <img src="u1" alt="before 375"> | <img src="u2" alt="after 375"> |',
  );
});
