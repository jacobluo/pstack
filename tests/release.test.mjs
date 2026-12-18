import test from "node:test";
import assert from "node:assert/strict";
import { publish, gate } from "../scripts/release.mjs";
const sha = "a".repeat(40),
  other = "b".repeat(40);
const verification = {
  id: 3,
  status: "completed",
  conclusion: "success",
  head_sha: sha,
  head_branch: "main",
  event: "push",
};
const job = {
  name: "verify",
  conclusion: "success",
  steps: [{ name: "Verify nine required checks", conclusion: "success" }],
};
test("only exact successful main verification unlocks publication", () => {
  gate(sha, verification, [job]);
  for (const conclusion of ["neutral", "cancelled", "failure", "skipped", null])
    assert.throws(() => gate(sha, verification, [{ ...job, conclusion }]));
  for (const key of [
    "head_sha",
    "head_branch",
    "status",
    "conclusion",
    "event",
  ])
    assert.throws(() => gate(sha, { ...verification, [key]: other }, [job]));
  assert.throws(() => gate(sha, verification, []));
  assert.throws(() => gate(sha, verification, [{ ...job, steps: [] }]));
});
test("release resumes from a tag, verifies existing output, refuses drift and never moves a tag", async () => {
  let tag = "",
    main = sha,
    release = null,
    events = [];
  const api = {
    get: async (p) => {
      if (p.endsWith("heads/main")) return { object: { sha: main } };
      if (p.includes("tags/") && p.startsWith("git/") && tag)
        return { object: { sha: tag, type: "commit" } };
      if (p.startsWith("releases/") && release) return release;
      throw Object.assign(Error("not found"), { status: 404 });
    },
    post: async (p, data) => {
      events.push(p);
      if (p === "git/refs") {
        tag = data.sha;
        return { object: { sha: tag } };
      }
      if (p === "releases") {
        release = data;
        return release;
      }
      throw Error(p);
    },
  };
  const data = { sha, tag: "v0.2.0", notes: "摘要" };
  main = other;
  await assert.rejects(publish(api, data));
  assert.deepEqual(events, []);
  main = sha;
  tag = other;
  await assert.rejects(publish(api, data));
  assert.equal(tag, other);
  tag = sha;
  await publish(api, data);
  await publish(api, data);
  assert.deepEqual(events, ["releases"]);
  tag = "";
  release = null;
  events = [];
  await publish(api, data);
  assert.deepEqual(events, ["git/refs", "releases"]);
});
import { releaseEntry } from "../scripts/release.mjs";
test("release respects maintainer blockers and notes below the generated changelog", () => {
  const entry =
    "# 变更记录\n\n## 0.2.0\n- 变化\n<!-- /pstack -->\n\n人工说明\n\n## 0.1.0\n旧版禁止发布";
  assert.match(releaseEntry(entry, "0.2.0"), /人工说明/);
  assert.throws(() =>
    releaseEntry(entry.replace("人工说明", "禁止发布"), "0.2.0"),
  );
});
test("annotated release tags resolve to the verified commit and concurrent reruns do not republish", async () => {
  const tag = "v0.2.0";
  let subject = sha;
  const api = {
    get: async (path) => {
      if (path === "git/ref/heads/main") return { object: { sha } };
      if (path === "git/ref/tags/" + tag)
        return { object: { type: "tag", sha: other } };
      if (path === "git/tags/" + other)
        return { object: { type: "commit", sha: subject } };
      if (path === "releases/tags/" + tag)
        return { tag_name: tag, draft: false, prerelease: false };
      throw Error(path);
    },
    post: async () => {
      throw Error("unexpected write");
    },
  };
  const rerun = () => publish(api, { sha, tag, notes: "existing" });
  await Promise.all([rerun(), rerun()]);
  subject = other;
  await assert.rejects(rerun(), /Tag conflict/);
});
