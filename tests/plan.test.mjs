import { test } from "node:test";
import assert from "node:assert/strict";
import { proposal, changeLog } from "../scripts/plan.mjs";
import { releaseEntry } from "../scripts/release.mjs";

const skill = (source) => ({ source, content: source, meta: {} });
const snapshot = (tree, version, skills = null) => ({
  version,
  index: {
    skills: skills ?? { guide: skill(tree) },
    playbooks: {},
    agents: {},
  },
  lock: { tree, version, commit: "revision-" + tree },
});
const main = snapshot("a", "0.15.51");

test("the snapshot supplies the version even for same-version changes, additions and upstream jumps", () => {
  assert.equal(proposal(main, main).changed, false);
  const same = proposal(main, snapshot("b", main.version));
  assert.equal(same.changed, true);
  assert.equal(same.version, main.version);
  const more = { ...main.index.skills, extra: skill("x") };
  assert.equal(
    proposal(main, snapshot("c", main.version, more)).version,
    main.version,
  );
  assert.equal(proposal(main, snapshot("d", "0.17.23")).version, "0.17.23");
  assert.throws(() => proposal(main, snapshot("e", "not-semver")));
});
test("refreshes replace only their own batch and release notes retain consecutive same-version batches", () => {
  const one = snapshot("b", main.version),
    two = snapshot("c", main.version);
  const initial = "# 变更记录\n\n## 0.1.0\n\n历史";
  const first = changeLog(initial, proposal(main, one));
  const refreshed = changeLog(
    first.replace("## 0.1.0", "人工说明\n\n## 0.1.0"),
    proposal(main, two),
  );
  assert.match(refreshed, /人工说明[\s\S]*历史/);
  assert.doesNotMatch(refreshed, /revision-b/);
  const later = changeLog(
    refreshed,
    proposal(two, snapshot("d", main.version)),
  );
  const notes = releaseEntry(later, main.version);
  assert.match(notes, /revision-d[\s\S]*revision-a[\s\S]*人工说明/);
  assert.doesNotMatch(notes, /历史/);
  assert.throws(() =>
    releaseEntry(later.replace("人工说明", "禁止发布"), main.version),
  );
});
test("compatibility review cannot assign a different version even on rollback", () => {
  for (const version of ["0.15.52", "0.15.51", "0.15.47"]) {
    const next = snapshot("z", version, { renamed: skill("a") });
    const pending = proposal(main, next);
    assert.equal(pending.version, version);
    assert.equal(pending.pending, true);
    assert.match(pending.report, /guide → renamed/);
    assert.throws(() =>
      releaseEntry(changeLog("# 变更记录\n", pending), version),
    );
    assert.throws(() => proposal(main, next, { confirmed: "1.0.0" }));
    assert.equal(proposal(main, next, { confirmed: version }).pending, false);
  }
  assert.match(
    proposal(main, snapshot("x", "0.15.52", { other: skill("different") }))
      .report,
    /疑似/,
  );
});
