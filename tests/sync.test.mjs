import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  symlinkSync,
  cpSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { json, read } from "../scripts/files.mjs";
test("sync ignores unrelated changes, updates once, and rejects links or generator drift", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "market-sync-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const repo = join(dir, "remote");
  mkdirSync(join(repo, "scripts"), { recursive: true });
  cpSync("upstream/pstack", join(repo, "pstack"), { recursive: true });
  cpSync("upstream", join(dir, "upstream"), { recursive: true });
  cpSync("upstream.lock.json", join(dir, "upstream.lock.json"));
  const git = (...args) =>
    execFileSync("git", ["-C", repo, ...args], { encoding: "utf8" }).trim();
  git("init", "-b", "main");
  const commit = () => {
    git("add", "-f", ".");
    git(
      "-c",
      "user.name=test",
      "-c",
      "user.email=test@example.org",
      "commit",
      "-m",
      "fixture",
    );
  };
  const sync = () =>
    spawnSync(
      process.execPath,
      [resolve("scripts/sync-upstream.mjs"), "--repo", repo],
      { cwd: dir, encoding: "utf8" },
    );
  const file = join(dir, "upstream.lock.json");
  const generator = join(repo, json(file).generator);
  writeFileSync(generator, "v1");
  commit();
  writeFileSync(
    file,
    JSON.stringify({
      ...json(file),
      generatorBlob: git("rev-parse", "HEAD:" + json(file).generator),
    }),
  );
  writeFileSync(join(repo, "other"), "different");
  commit();
  assert.match(sync().stdout, /unchanged/);
  writeFileSync(join(repo, "pstack/README.md"), "updated");
  commit();
  const result = sync();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(read(join(dir, "upstream/pstack/README.md")), "updated");
  assert.equal(json(file).commit, git("rev-parse", "HEAD"));
  assert.match(sync().stdout, /unchanged/);
  const lock = read(file);
  symlinkSync("../other", join(repo, "pstack/link"));
  commit();
  assert.match(sync().stderr, /Unsafe upstream/);
  rmSync(join(repo, "pstack/link"));
  writeFileSync(generator, "v2");
  commit();
  assert.match(sync().stderr, /generator changed/);
  assert.equal(read(file), lock);
});
