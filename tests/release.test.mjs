import test from "node:test";
import assert from "node:assert/strict";
import { publish, gate, dispatchTag } from "../scripts/release.mjs";
test("manual and automatic releases only accept a main dispatch pinned to the checkout", () => {
  const env = {
    GITHUB_EVENT_NAME: "workflow_dispatch",
    GITHUB_REF: "refs/heads/main",
    GITHUB_SHA: sha,
    RELEASE_TAG: "auto",
    RELEASE_REVISION: sha,
  };
  const check = (changes = {}, head = sha) =>
    dispatchTag({ ...env, ...changes }, head, "1.2.3");
  assert.equal(check(), "v1.2.3");
  assert.equal(
    check({ RELEASE_TAG: "v1.2.3", RELEASE_REVISION: "" }),
    "v1.2.3",
  );
  for (const changes of [
    { GITHUB_EVENT_NAME: "workflow_run" },
    { GITHUB_REF: "refs/tags/v1.2.3" },
    { RELEASE_REVISION: other },
    { RELEASE_TAG: "v1.2.4" },
  ])
    assert.throws(() => check(changes));
  assert.throws(() => check({}, other));
});
const sha = "a".repeat(40),
  other = "b".repeat(40);
import { releasePlan } from "../scripts/release.mjs";
const baseline = "v0.15.51";
test("complete new releases do not trigger repackaging on a later same-version main", async () => {
  const tag = "v0.15.52";
  const assets = ["codex", "claude-code", "codebuddy", "skills"].map(
    (host) => ({
      name: `pstack-${host}-v0.15.52.zip`,
      state: "uploaded",
      size: 55,
      digest: "sha256:" + "a".repeat(64),
    }),
  );
  for (const target of [sha, other])
    assert.equal(
      await releasePlan(registry(tag, target, true, "", assets), sha, tag),
      "skip",
    );
});
function registry(tag, target, published, newer = "", assets = []) {
  const release = { tag_name: tag, draft: false, prerelease: false, assets };
  return {
    list: async (p) =>
      p === "releases"
        ? published
          ? [release]
          : []
        : newer
          ? [{ name: newer }]
          : [],
    get: async (p) => {
      if (p === "git/ref/tags/" + tag && target)
        return { object: { type: "commit", sha: target } };
      if (p === "releases/tags/" + tag && published) return release;
      if (p.startsWith("compare/")) return { status: "ahead" };
      if (p.startsWith("contents/package.json?"))
        return {
          content: Buffer.from(
            JSON.stringify({ version: tag.slice(1) }),
          ).toString("base64"),
        };
      throw Object.assign(Error(p), { status: 404 });
    },
  };
}
test("auto leaves an already published legacy tag alone even after main advances", async () => {
  for (const target of [sha, other])
    assert.equal(
      await releasePlan(registry(baseline, target, true), sha, baseline),
      "skip",
    );
});
test("auto publishes only a new version or an interrupted exact main; rejects rollback and tag conflicts", async () => {
  const tag = "v0.15.52";
  const plan = (target, published, newer = "") =>
    releasePlan(registry(tag, target, published, newer), sha, tag);
  assert.equal(await plan(null, false, "v0.9.99"), "publish");
  assert.equal(await plan(sha, false), "resume");
  assert.equal(await plan(sha, true), "resume");
  await assert.rejects(plan(null, true), /Missing original tag/);
  await assert.rejects(plan(other, false), /Tag conflict/);
  await assert.rejects(plan(other, true), /incomplete/);
  await assert.rejects(plan(null, false, "v0.100.0"), /Rollback/);
  await assert.rejects(
    releasePlan(registry(baseline, null, true), sha, baseline),
    /Missing original tag/,
  );
});
import { mkdtempSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exec, sha as checksum } from "../scripts/transfer.mjs";
import { json } from "../scripts/files.mjs";
test("four reproducible archives unpack as independent local markets and standalone skills", (t) => {
  const tmp = mkdtempSync(join(tmpdir(), "pstack-zips-"));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const tag = "v" + json("package.json").version;
  const build = (name) => {
    const dir = join(tmp, name);
    exec("python3", ["scripts/package-release.py", dir]);
    assert.equal(readdirSync(dir).length, 4);
    return ["codex", "claude-code", "codebuddy", "skills"].map((host) => {
      const file = join(dir, `pstack-${host}-${tag}.zip`);
      const names = exec("unzip", ["-Z1", file]).trim().split("\n");
      if (host === "skills") {
        assert(names.includes("skills/tdd/SKILL.md"));
        assert(names.every((p) => p.startsWith("skills/")));
      } else {
        const market =
          host === "codex"
            ? ".agents/plugins/marketplace.json"
            : ".claude-plugin/marketplace.json";
        const source = JSON.parse(exec("unzip", ["-p", file, market]))
          .plugins[0].source;
        assert.equal(source.path ?? source, "./plugins/" + host + "/pstack");
        assert(names.includes(`plugins/${host}/pstack/skills/tdd/SKILL.md`));
        assert(
          names.every(
            (p) => p === market || p.startsWith(`plugins/${host}/pstack/`),
          ),
        );
      }
      return checksum(file);
    });
  };
  assert.deepEqual(build("one"), build("two"));
});
import { syncAssets, assetNames } from "../scripts/release.mjs";
test("interrupted uploads resume only missing assets and verify GitHub digests without overwrites", async () => {
  const tag = "v1.0.0",
    names = assetNames(tag),
    hashes = Object.fromEntries(names.map((name) => [name, "c".repeat(64)]));
  const assets = [],
    writes = [];
  const release = {
    id: 42,
    tag_name: tag,
    assets,
    draft: false,
    prerelease: false,
  };
  const api = {
    get: async (p) => {
      if (p === "git/ref/heads/main" || p === "git/ref/tags/" + tag)
        return { object: { sha, type: "commit" } };
      if (p === "releases/tags/" + tag) return release;
      throw Error(p);
    },
  };
  const upload = async (name) => {
    writes.push(name);
    assets.push({
      name,
      digest: "sha256:" + hashes[name],
      size: 99,
      state: "uploaded",
    });
    if (writes.length === 2) throw Error("interrupted");
  };
  const resume = () => syncAssets(api, sha, release, hashes, upload);
  await assert.rejects(resume(), /interrupted/);
  await assert.rejects(syncAssets(api, sha, release, hashes), /Missing/);
  assets[1].digest = "sha256:" + "d".repeat(64);
  await assert.rejects(resume(), /conflict/);
  assert.deepEqual(writes, names.slice(0, 2));
  assets[1].digest = assets[0].digest;
  await resume();
  await syncAssets(api, sha, release, hashes);
  assert.deepEqual(writes, names);
});
import { parse } from "yaml";
import { read } from "../scripts/files.mjs";
test("release dispatch builds and re-verifies without write privileges, only publication can write", () => {
  const workflow = parse(read(".github/workflows/release.yml"));
  assert.deepEqual(Object.keys(workflow.on), ["workflow_dispatch"]);
  const { preflight, publish, "verify-published": verify } = workflow.jobs;
  assert.deepEqual(
    Object.values(workflow.jobs).filter(
      (j) => j.permissions.contents === "write",
    ),
    [publish],
  );
  assert.equal(preflight.permissions.contents, "read");
  assert.equal(verify.permissions.contents, "read");
  assert(
    preflight.steps.some((step) =>
      step.run?.includes("scripts/package-release.py"),
    ),
  );
  assert(
    publish.steps.some((step) =>
      step.uses?.startsWith("actions/download-artifact@"),
    ),
  );
  assert(
    verify.steps.some((step) => step.run === "node scripts/release.mjs verify"),
  );
});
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
