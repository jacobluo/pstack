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
  const sync = (...extra) =>
    spawnSync(
      process.execPath,
      [resolve("scripts/sync-upstream.mjs"), "--repo", repo, ...extra],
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
  const pinned = git("rev-parse", "HEAD");
  writeFileSync(join(repo, "pstack/README.md"), "next");
  commit();
  const retry = sync("--commit", pinned, "--inspect");
  assert.equal(retry.stdout.trim(), json(file).tree, retry.stderr);
  assert.notEqual(sync("--commit", "--invalid").status, 0);
  symlinkSync("../other", join(repo, "pstack/link"));
  commit();
  assert.match(sync().stderr, /Unsafe upstream/);
  rmSync(join(repo, "pstack/link"));
  writeFileSync(generator, "v2");
  commit();
  assert.match(sync().stderr, /generator changed/);
  assert.equal(read(file), lock);
});
test("PR review summary classifies added, deleted, renamed and changed workflows", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "market-summary-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", ["-C", dir, ...args]);
  git("init", "-b", "main");
  function add(name, text) {
    const path = join(dir, "upstream/pstack/skills", name);
    mkdirSync(path, { recursive: true });
    writeFileSync(join(path, "SKILL.md"), text);
  }
  add("old", "first");
  add("deleted", "gone");
  add("changed", "permission v1");
  git("add", ".");
  git(
    "-c",
    "user.name=test",
    "-c",
    "user.email=test@example.org",
    "commit",
    "-m",
    "base",
  );
  git("mv", "upstream/pstack/skills/old", "upstream/pstack/skills/new");
  git("rm", "-r", "upstream/pstack/skills/deleted");
  add("changed", "permission v2");
  add("added", "new");
  git("add", ".");
  const result = spawnSync(
    process.execPath,
    [resolve("scripts/describe-sync.mjs")],
    { cwd: dir, encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
  for (const entry of ["A added", "D deleted", "R old -> new", "M changed"])
    assert.ok(result.stdout.includes(entry), result.stdout);
});
