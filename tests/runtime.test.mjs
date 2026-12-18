import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  mkdirSync,
  existsSync,
  rmSync,
} from "node:fs";
import { zstdCompressSync } from "node:zlib";
const run = (file, ...args) =>
  spawnSync(process.execPath, [file, ...args], { encoding: "utf8" });
function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), "pstack space "));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
for (const host of ["codex", "claude-code"]) {
  test(
    host + " selects only the current project even for a known foreign ID",
    (t) => {
      const home = temp(t),
        cwd = "/tmp/cart";
      const codex = host === "codex";
      const tool =
        "plugins/" + host + "/pstack/docs/harness/" + host + "/sessions.mjs";
      const dir = join(home, codex ? "sessions" : "projects/-tmp-cart");
      mkdirSync(dir, { recursive: true });
      for (const [id, workspace] of [
        ["expected", cwd],
        ["foreign", cwd + "-other"],
      ]) {
        const record = codex
          ? { type: "session_meta", payload: { id, cwd: workspace } }
          : { type: "user", cwd: workspace, sessionId: id };
        writeFileSync(
          join(dir, id + ".jsonl"),
          JSON.stringify(record) +
            "\n" +
            JSON.stringify({ type: "user", cwd: workspace, text: id }) +
            "\n",
        );
      }
      const cmd = (...args) => run(tool, "--home", home, "--cwd", cwd, ...args);
      const res = cmd();
      assert.equal(res.status, 0, res.stderr);
      assert.deepEqual(
        JSON.parse(res.stdout).map((s) => s.id),
        ["expected"],
      );
      assert.match(cmd("--read", "--id", "expected").stdout, /expected/);
      const blocked = cmd("--read", "--id", "foreign");
      assert.notEqual(blocked.status, 0);
      assert.equal(blocked.stdout, "");
      if (codex) {
        mkdirSync(join(home, "archived_sessions"));
        writeFileSync(
          join(home, "archived_sessions/archive.jsonl.zst"),
          zstdCompressSync(
            JSON.stringify({
              type: "session_meta",
              payload: { id: "old", cwd },
            }) + "\n",
          ),
        );
        const archived = cmd("--id", "old");
        if (archived.stderr.includes("Skipped"))
          assert.match(archived.stderr, /Compressed Codex history requires/);
        else assert.equal(JSON.parse(archived.stdout)[0].id, "old");
      }
    },
  );
}
test("optional agent registration refuses conflicts and protects local edits", (t) => {
  const home = temp(t);
  const tool = "plugins/codex/pstack/docs/harness/codex/register-agents.mjs";
  const cmd = (action) => run(tool, action, "--dir", home);
  const agent = join(home, "poteto-agent.toml");
  const review = join(home, "comment-sicko.toml");
  writeFileSync(agent, "custom");
  assert.notEqual(cmd("install").status, 0);
  assert.equal(existsSync(review), false);
  rmSync(agent);
  assert.equal(cmd("install").status, 0);
  assert.equal(cmd("remove").status, 0);
  assert.equal(existsSync(agent), false);
  assert.equal(cmd("install").status, 0);
  writeFileSync(review, "modified");
  assert.notEqual(cmd("remove").status, 0);
  assert.equal(readFileSync(review, "utf8"), "modified");
  assert.equal(existsSync(agent), true);
});
test("worktree audit holds a recent workspace with spaces without consulting Cursor", (t) => {
  const dir = temp(t),
    repo = join(dir, "main"),
    other = join(dir, "active tree");
  const git = (...args) => {
    const r = spawnSync("git", ["-C", dir, ...args], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
  };
  git("init", "-b", "main", repo);
  git(
    "-C",
    repo,
    "-c",
    "user.name=test",
    "-c",
    "user.email=test@example.org",
    "commit",
    "--allow-empty",
    "-m",
    "base",
  );
  git("-C", repo, "worktree", "add", "-b", "review", other);
  mkdirSync(join(dir, "sessions"));
  writeFileSync(
    join(dir, "sessions/current.jsonl"),
    JSON.stringify({
      type: "session_meta",
      payload: { id: "now", cwd: other },
    }) + "\n",
  );
  // A child may switch projects. Its malformed body must never enter this audit.
  writeFileSync(
    join(dir, "sessions/foreign.jsonl"),
    JSON.stringify({
      type: "session_meta",
      payload: {
        id: "child",
        parent_thread_id: "now",
        cwd: join(dir, "unrelated"),
      },
    }) + "\nprivate-sentinel\n",
  );
  git("-C", repo, "worktree", "add", "-b", "idle", join(dir, "idle"));
  const res = spawnSync(
    process.execPath,
    [
      "plugins/codex/pstack/docs/harness/codex/worktree-audit.mjs",
      "--home",
      dir,
      "-b",
      "main",
      repo,
    ],
    {
      encoding: "utf8",
      env: { PATH: process.env.PATH, HOME: dir, GH_HOST: "example.invalid" },
    },
  );
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /verify-recent-chat\t.*active tree/);
  assert.ok(existsSync(other));
});
test("Codex excludes later foreign turns and reports corrupt neighbors while retaining valid history", (t) => {
  const home = temp(t),
    cwd = "/one",
    dir = join(home, "sessions");
  mkdirSync(dir);
  const cmd = () =>
    run(
      "plugins/codex/pstack/docs/harness/codex/sessions.mjs",
      "--cwd",
      cwd,
      "--home",
      home,
      "--id",
      "mixed",
      "--read",
    );
  writeFileSync(
    join(dir, "mixed.jsonl"),
    [
      { type: "session_meta", payload: { id: "mixed", cwd } },
      { type: "response_item", payload: { text: "current-project" } },
      { type: "turn_context", payload: { cwd: "/two" } },
      { type: "response_item", payload: { text: "private-other-project" } },
    ]
      .map((line) => JSON.stringify(line))
      .join("\n"),
  );
  assert.doesNotMatch(cmd().stdout, /private-other-project/);
  writeFileSync(join(dir, "broken.jsonl"), "bad metadata");
  const result = cmd();
  assert.equal(result.status, 0);
  assert.match(result.stdout, /current-project/);
  assert.match(result.stderr, /Skipped/);
});
