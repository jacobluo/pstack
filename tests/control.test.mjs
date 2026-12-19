import test from "node:test";
import assert from "node:assert/strict";
import { decide } from "../scripts/control.mjs";
import * as controls from "../scripts/control.mjs";

test("automatic sync admits guides and version bumps, not new instructions or permission changes", () => {
  const candidate = {
    mode: "sync",
    action: "propose",
    version: "1.1.0",
    baseVersion: "1.0.0",
    labels: ["upstream-sync", "needs-translation"],
  };
  const guide = {
    path: "docs/guide/01-setup.md",
    before: "sample",
    after: "new example",
  };
  const manifest = {
    path: "plugin.json",
    before: '{"version":"1.0.0"}',
    after: '{"version":"1.1.0"}',
  };
  const review = (change, override = {}) =>
    controls.automaticReview({ ...candidate, ...override }, [
      guide,
      manifest,
      change,
    ]);
  const skill = {
    path: "skills/tdd/SKILL.md",
    before: "Only read",
    after: "Only read\n",
  };
  assert.equal(review(skill), "");
  for (const edit of [
    { ...skill, after: "Push to main" },
    { ...skill, before: null },
    { ...skill, after: null },
    { ...manifest, after: '{"version":"1.1.0","permissions":"write"}' },
    { ...guide, path: "agents/agent.md" },
    { ...guide, path: "docs/guide/hook.js" },
  ])
    assert.ok(review(edit), edit.path);
  for (const override of [
    { manual: true },
    { breaking: true },
    { mode: "resume" },
    { version: "0.9.0" },
    { labels: ["needs-adaptation"] },
    { pin: "historical" },
  ])
    assert.ok(review(skill, override));
});
const base = "a".repeat(40),
  head = "b".repeat(40),
  snapshot = "c".repeat(40),
  other = "d".repeat(40);
test("translation backlog does not block merging, while pending reviews survive the next sync", () => {
  const output = {
    ACTION: "propose",
    PR: "7",
    TRANSLATIONS: "2",
    MERGED: head,
  };
  const tickets = (change) => controls.syncTickets({ ...output, ...change });
  assert.deepEqual(
    tickets({}).map((t) => [t.key, t.resolved]),
    [
      ["sync-review", true],
      ["translation", false],
    ],
  );
  for (const ACTION of ["current", "pause", "propose"]) {
    const item = tickets({ MERGED: "", ACTION })[0];
    assert.equal(item.resolved, false);
    assert.match(item.detail, /#7/);
  }
  assert.ok(
    tickets({ ACTION: "clean", TRANSLATIONS: "0", MERGED: "" }).every(
      (t) => t.resolved,
    ),
  );
  assert.deepEqual(tickets({ ACTION: "skip" }), []);
});
const first = { base, head: "", snapshot, changed: true, mode: "sync" };
const open = {
  ...first,
  head,
  pr: 1,
  receipt: { base, head, snapshot, pr: 1 },
};
test("operator control and content identity survive retries, intervening commits and withdrawal", () => {
  const action = (s) => decide(s).action;
  assert.equal(action(first), "propose");
  assert.equal(action(open), "current");
  assert.equal(action({ ...open, snapshot: other }), "propose");
  const human = { ...open, head: other };
  assert.equal(action(human), "pause");
  assert.equal(action({ ...human, mode: "retry", target: snapshot }), "pause");
  assert.equal(action({ ...human, mode: "resume", expected: head }), "pause");
  assert.equal(
    action({ ...human, mode: "resume", expected: other }),
    "propose",
  );
  assert.equal(action({ ...open, paused: true }), "pause");
  assert.equal(action({ ...open, head: "" }), "pause");
  assert.equal(action({ ...open, changed: false }), "withdraw");
  assert.equal(action({ ...human, changed: false }), "pause");
  const closed = { ...open, pr: 0, rejected: snapshot };
  assert.equal(action(closed), "skip");
  assert.equal(
    action({ ...closed, mode: "retry", target: snapshot }),
    "propose",
  );
  assert.throws(
    () => action({ ...closed, mode: "retry", target: other }),
    /snapshot/,
  );
  assert.equal(action({ ...closed, snapshot: other }), "propose");
  assert.equal(action({ ...first, changed: false }), "clean");
  assert.equal(action({ ...first, published: ["v0.1.0"] }), "risk");
  assert.equal(action({ ...first, head }), "pause");
  assert.equal(
    action({ ...open, pr: 0, merged: true, changed: true }),
    "propose",
  );
});
import { proof, checks } from "../scripts/control.mjs";
test("only the verified candidate, with all nine successful checks, can cross the write boundary", () => {
  const evidence = {
    ...first,
    tree: other,
    checks: Object.fromEntries(checks.map((c) => [c, "success"])),
  };
  assert.equal(checks.length, 9);
  proof(evidence, first, other);
  for (const step of checks)
    for (const status of [
      "failure",
      "cancelled",
      "skipped",
      "waiting",
      undefined,
    ])
      assert.throws(() =>
        proof(
          { ...evidence, checks: { ...evidence.checks, [step]: status } },
          first,
          other,
        ),
      );
  for (const key of ["base", "head", "snapshot", "pr"])
    assert.throws(() => proof(evidence, { ...first, [key]: other }, other));
  assert.throws(() => proof(evidence, first, snapshot));
});
test("merge retires the previous pause and released reversals stay visible even when the branch is paused", () => {
  assert.equal(
    decide({
      ...first,
      merged: true,
      receipt: { ...open.receipt, paused: true },
    }).action,
    "propose",
  );
  const decision = decide({ ...open, paused: true, published: ["v0.1.0"] });
  assert.equal(decision.action, "pause");
  assert.deepEqual(decision.risk, ["v0.1.0"]);
});
test("only the exact merged tip can be reused, version consent is tied to the reviewed snapshot", () => {
  const merged = {
    ...first,
    merged: true,
    receipt: open.receipt,
    mergedHead: other,
    head: other,
  };
  assert.equal(decide(merged).action, "propose");
  assert.equal(decide({ ...merged, head: base }).action, "pause");
  assert.equal(
    decide({
      ...open,
      mode: "resume",
      snapshot: other,
      expected: head,
      versionInput: "1.0.0",
    }).action,
    "pause",
  );
  assert.equal(
    decide({ ...open, mode: "resume", expected: head, versionInput: "1.0.0" })
      .action,
    "propose",
  );
  assert.equal(
    decide({
      ...open,
      receipt: { ...open.receipt, pin: base },
      snapshot: other,
    }).action,
    "pause",
  );
});
