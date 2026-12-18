import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  appendFileSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
test("validator catches removed resources, inverted policy and broken links in a built market", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "pstack-validation-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  execFileSync(process.execPath, ["scripts/build.mjs", dir]);
  const check = () =>
    spawnSync(process.execPath, ["scripts/validate.mjs", dir], {
      encoding: "utf8",
    });
  const ok = check();
  assert.equal(ok.status, 0, ok.stderr);
  const base = join(dir, "plugins/codex/pstack/skills");
  rmSync(join(base, "poteto-help/SKILL.md"));
  const yaml = join(base, "poteto-mode/agents/openai.yaml");
  writeFileSync(yaml, readFileSync(yaml, "utf8").replace("false", "true"));
  appendFileSync(
    join(base, "setup-pstack/SKILL.md"),
    "\n[broken](missing.md)\n",
  );
  const bad = check();
  assert.notEqual(bad.status, 0);
  for (const path of [
    "poteto-help/SKILL.md",
    "poteto-mode/agents/openai.yaml",
    "missing.md",
  ])
    assert.ok(bad.stderr.includes(path), path);
});
