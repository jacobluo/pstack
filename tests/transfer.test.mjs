import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { write } from "../scripts/files.mjs";
import { git, validateIndex } from "../scripts/transfer.mjs";
test("write runner rejects executable payloads, workflow changes, links and altered dependencies", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "pstack-index-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const prev = process.cwd();
  process.chdir(dir);
  t.after(() => process.chdir(prev));
  git("init", "-b", "main");
  write("package.json", { version: "0.1.0" });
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
  write("docs/skills.md", "ok");
  git("add", ".");
  validateIndex();
  for (const path of [
    ".github/workflows/r.yml",
    "scripts/write.mjs",
    "upstream/pstack/skills/a/scripts/run.sh",
    "plugins/codex/pstack/x.js",
    "package.json",
    "upstream/pstack/link",
  ]) {
    git("reset", "--hard", "HEAD");
    if (path.endsWith("link")) {
      write("upstream/pstack/README.md", "ok");
      symlinkSync("/tmp", path);
    } else write(path, { version: "0.1.1", scripts: { postinstall: "bad" } });
    git("add", ".");
    assert.throws(() => validateIndex(), /Forbidden/);
  }
});
import { pushCandidate } from "../scripts/push.mjs";
test("controlled remote accepts fast forwards once, refuses stale or deleted heads, and preserves a maintainer commit", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "pstack-remote-")),
    cwd = process.cwd();
  t.after(() => {
    process.chdir(cwd);
    rmSync(dir, { recursive: true, force: true });
  });
  process.chdir(dir);
  git("init", "-b", "main");
  git("config", "user.name", "test");
  git("config", "user.email", "test@example.org");
  git("init", "--bare", "origin.git");
  git("remote", "add", "origin", join(dir, "origin.git"));
  const make = (msg) => {
    write("file", msg);
    git("add", "file");
    git("commit", "-m", msg);
    return git("rev-parse", "HEAD");
  };
  const base = make("initial");
  git("push", "origin", "main");
  const first = make("candidate");
  await pushCandidate(first, "");
  const second = make("next");
  await pushCandidate(second, first);
  const human = make("human");
  git("push", "origin", human + ":refs/heads/sync/cursor-pstack");
  const next = make("proposal");
  await assert.rejects(pushCandidate(next, second));
  assert.match(
    git("ls-remote", "origin", "refs/heads/sync/cursor-pstack"),
    new RegExp(human),
  );
  git("push", "origin", "--delete", "sync/cursor-pstack");
  await assert.rejects(pushCandidate(next, human));
  assert.equal(git("ls-remote", "origin", "refs/heads/sync/cursor-pstack"), "");
  assert.match(git("ls-remote", "origin", "refs/heads/main"), new RegExp(base));
});
import { applyEvidence, sha } from "../scripts/transfer.mjs";
test("artifact transfer refuses an edited verification report or patch before attempting Git writes", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "pstack-evidence-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const patch = join(dir, "sync.patch"),
    plan = join(dir, "plan.json");
  write(patch, "original");
  write(plan, { action: "propose", patch: sha(patch) });
  const expected = sha(plan);
  write(patch, "edited");
  assert.throws(() => applyEvidence(dir, expected), /Patch digest/);
  write(plan, { action: "propose", patch: sha(patch) });
  assert.throws(() => applyEvidence(dir, expected), /Evidence digest/);
});
