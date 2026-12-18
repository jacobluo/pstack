// Standalone integration test. Runs npm test inside each candidate, so keep outside that suite.
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  cpSync,
  mkdtempSync,
  rmSync,
  mkdirSync,
  appendFileSync,
} from "node:fs";
import assert from "node:assert/strict";
import { json, write } from "../scripts/files.mjs";
import { sha } from "../scripts/transfer.mjs";
const dir = mkdtempSync(join(tmpdir(), "pstack-e2e-"));
const remote = join(dir, "origin.git"),
  market = join(dir, "market"),
  upstream = join(dir, "upstream"),
  store = join(dir, "fixture.json");
const env = {
  PATH: process.env.PATH,
  HOME: dir,
  LANG: "en_US.UTF-8",
  GIT_CONFIG_NOSYSTEM: "1",
  REHEARSAL_STORE: store,
  GITHUB_REPOSITORY: "fixture/pstack",
  GITHUB_REF: "refs/heads/main",
  RUNNER_TEMP: dir,
  GITHUB_STEP_SUMMARY: join(dir, "summary"),
  GITHUB_RUN_ID: "123",
  GITHUB_OUTPUT: join(dir, "output"),
};
const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
const commit = (cwd) => {
  git(
    cwd,
    "add",
    "-f",
    "--",
    "." + (cwd === market ? "/upstream.lock.json" : ""),
  );
  git(cwd, "commit", "-m", "fixture");
};
const branch = "sync/cursor-pstack";
function cycle(mode, expected, inputs = {}) {
  git(market, "fetch", "origin");
  git(market, "reset", "--hard", "origin/main");
  const run = (file, extra = {}) =>
    execFileSync(
      process.execPath,
      [
        "--import",
        resolve("tests/rehearsal-api.mjs"),
        "scripts/" + file + ".mjs",
      ],
      {
        env: {
          ...env,
          GITHUB_SHA: git(market, "rev-parse", "HEAD"),
          MODE: mode,
          ...inputs,
          ...extra,
        },
        cwd: market,
        stdio: "inherit",
      },
    );
  const before = git(market, "ls-remote", "origin"),
    objects = json(store);
  run("prepare");
  const path = join(dir, "candidate/plan.json"),
    data = json(path);
  console.log("RESULT", mode, data.action, data.version, data.reason);
  assert.equal(data.action, expected);
  assert.equal(git(market, "ls-remote", "origin"), before);
  assert.deepEqual(json(store), objects);
  git(market, "reset", "--hard", "HEAD");
  if (
    !["check", "dry-run"].includes(mode) &&
    ["propose", "pause", "withdraw"].includes(data.action)
  )
    run("propose", { DIGEST: sha(path) });
  return data;
}
try {
  write(store, { pulls: [], comments: [] });
  git(dir, "config", "--global", "user.name", "test");
  git(dir, "config", "--global", "user.email", "test@example.org");
  git(dir, "clone", "--bare", process.cwd(), remote);
  git(dir, "clone", remote, market);
  cpSync("node_modules", join(market, "node_modules"), { recursive: true });
  git(dir, "init", "-b", "main", upstream);
  cpSync("upstream/pstack", join(upstream, "pstack"), { recursive: true });
  const lock = json("upstream.lock.json");
  const [major, minor, patch] = lock.version.split(".").map(Number);
  const newer = [major, minor, patch + 1].join(".");
  const bumpUpstream = () => {
    const file = join(upstream, "pstack/plugin.json");
    write(file, { ...json(file), version: newer });
  };
  write(join(upstream, lock.generator), "fixture generator");
  commit(upstream);
  lock.generatorBlob = git(upstream, "rev-parse", "HEAD:" + lock.generator);
  write(join(market, "upstream.lock.json"), lock);
  commit(market);
  git(market, "push", "origin", "main");
  git(
    dir,
    "config",
    "--global",
    "url." + upstream + ".insteadOf",
    "https://github.com/cursor/plugins.git",
  );
  cycle("check", "clean");
  const doc = join(upstream, "pstack/README.md");
  if (process.argv.includes("--pin")) {
    appendFileSync(doc, "\nHistorical candidate\n");
    commit(upstream);
    const pin = git(upstream, "rev-parse", "HEAD"),
      tree = git(upstream, "rev-parse", "HEAD:pstack");
    appendFileSync(doc, "\nNewer change\n");
    commit(upstream);
    assert.ok(cycle("retry", "propose", { TARGET: tree + "@" + pin }).pending);
    cycle("sync", "pause");
    const approved = cycle("resume", "propose", {
      EXPECTED: git(dir, "--git-dir=" + remote, "rev-parse", branch),
      VERSION: lock.version,
    });
    assert.equal(approved.snapshot, tree);
    assert.equal(approved.version, lock.version);
    console.log("PASS pin", pin, tree);
  } else if (process.argv.includes("--rollback")) {
    assert.equal(git(market, "remote", "get-url", "origin"), remote);
    const original = git(upstream, "rev-parse", "HEAD");
    bumpUpstream();
    appendFileSync(doc, "\nfirst\n");
    commit(upstream);
    const rev = git(upstream, "rev-parse", "HEAD");
    const tree = git(upstream, "rev-parse", "HEAD:pstack");
    cycle("retry", "propose", { TARGET: tree });
    git(upstream, "restore", "--source=" + original, "pstack");
    commit(upstream);
    cycle("sync", "withdraw");
    assert.equal(json(store).pulls[0].state, "closed");
    git(upstream, "restore", "--source=" + rev, "pstack");
    commit(upstream);
    cycle("sync", "propose");
    function merge() {
      const objs = json(store);
      objs.pulls[0].state = "closed";
      objs.pulls[0].merged_at = "2026-12-18T08:00:00Z";
      write(store, objs);
      git(market, "fetch", "origin");
      git(market, "merge", "--ff-only", "origin/" + branch);
      git(market, "push", "origin", "HEAD:main");
      console.log("fixture main", git(market, "rev-parse", "HEAD"));
    }
    merge();
    const released = git(market, "rev-parse", "HEAD");
    git(upstream, "restore", "--source=" + original, "pstack");
    commit(upstream);
    assert.ok(cycle("check", "propose").pending);
    git(upstream, "restore", "--source=" + rev, "pstack");
    appendFileSync(doc, "\nsecond\n");
    commit(upstream);
    assert.equal(cycle("sync", "propose").version, newer);
    merge();
    git(market, "tag", "v" + newer, released);
    const objs = json(store);
    objs.releases = [
      { tag_name: "v" + newer, draft: false, prerelease: false },
    ];
    write(store, objs);
    git(upstream, "restore", "--source=" + original, "pstack");
    commit(upstream);
    assert.deepEqual(cycle("check", "risk").risk, ["v" + newer]);
    console.log("PASS rollback chain and next batch");
  } else {
    // An existing tag must not prevent a new snapshot with unchanged version.
    const tag = "v" + lock.version;
    if (!git(market, "tag", "--list", tag)) git(market, "tag", tag);
    const published = git(market, "rev-parse", tag);
    for (const note of ["one", "two"]) {
      appendFileSync(doc, "\n" + note + "\n");
      commit(upstream);
      assert.equal(cycle("sync", "propose").version, lock.version);
    }
    cycle("sync", "current");
    assert.equal(git(market, "rev-parse", tag), published);
    bumpUpstream();
    for (let i = 1; i <= 5; i++)
      write(
        join(upstream, "pstack/skills/new-" + i + "/SKILL.md"),
        "---\nname: new-" +
          i +
          "\ndescription: New workflow " +
          i +
          "\ndisable-model-invocation: true\n---\n# Guide\n",
      );
    commit(upstream);
    assert.equal(cycle("sync", "propose").version, newer);
    const manual = join(dir, "manual");
    git(dir, "clone", "--branch", branch, remote, manual);
    const dict = json(join(manual, "adapters/zh.json"));
    dict.skills["new-1"] = { label: "追加翻译" };
    write(join(manual, "adapters/zh.json"), dict);
    git(manual, "commit", "-am", "manual translation");
    git(manual, "push", "origin", branch);
    cycle("sync", "pause");
    cycle("resume", "propose", { EXPECTED: git(manual, "rev-parse", "HEAD") });
    const result = json(store);
    assert.equal(result.pulls.length, 1);
    assert.equal(
      result.comments.filter((c) => c.path.startsWith("issues/")).length,
      1,
    );
    assert.match(
      git(dir, "--git-dir=" + remote, "show", branch + ":docs/skills.md"),
      /追加翻译/,
    );
    result.pulls[0].state = "closed";
    write(store, result);
    cycle("sync", "skip");
    console.log(
      "PASS",
      git(dir, "--git-dir=" + remote, "log", branch, "--oneline", "-7"),
    );
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
