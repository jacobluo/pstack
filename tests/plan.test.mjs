import { test } from "node:test";
import assert from "node:assert/strict";
import { proposal, changeLog } from "../scripts/plan.mjs";
const skill = (source) => ({ source, content: source, meta: {} });
const main = {
  version: "0.1.0",
  index: { skills: { guide: skill("a") }, playbooks: {}, agents: {} },
  lock: { tree: "a", version: "0.15.51" },
};
const next = (tree, skills) => ({
  index: { ...main.index, skills },
  lock: { tree, version: "0.15.51" },
});
test("one cumulative version and changelog per batch, even when upstream keeps its version", () => {
  const fix1 = next("b", { guide: skill("b") }),
    fix2 = next("c", { guide: skill("c") }),
    added = next("d", { ...fix2.index.skills, extra: skill("d") });
  const plans = [fix1, fix2, added].map((x) => proposal(main, x));
  assert.deepEqual(
    plans.map((p) => p.version),
    ["0.1.1", "0.1.1", "0.2.0"],
  );
  const merged = { ...added, version: "0.2.0" };
  assert.equal(
    proposal(merged, next("e", { ...added.index.skills, guide: skill("x") }))
      .version,
    "0.2.1",
  );
  assert.equal(proposal(main, main).version, "0.1.0");
  let history = "# 变更记录\n\n## 0.1.0\n\n历史";
  const first = changeLog(history, plans[0]);
  const refreshed = changeLog(
    first.replace("## 0.1.0", "人工说明\n\n## 0.1.0"),
    plans[2],
  );
  assert.match(refreshed, /人工说明[\s\S]*历史/);
  assert.doesNotMatch(refreshed, /0\.1\.1/);
  assert.match(refreshed, /0\.2\.0/);
  const rename = proposal(main, next("z", { renamed: skill("a") }));
  assert.equal(rename.pending, true);
  assert.match(rename.report, /guide → renamed/);
  assert.match(
    proposal(main, next("z", { other: skill("different") })).report,
    /疑似/,
  );
});
