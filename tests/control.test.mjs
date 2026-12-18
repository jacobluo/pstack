import test from "node:test";
import assert from "node:assert/strict";
import { decide } from "../scripts/control.mjs";
const base = "a".repeat(40),
  head = "b".repeat(40),
  snapshot = "c".repeat(40),
  other = "d".repeat(40);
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
