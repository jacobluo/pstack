import test from "node:test";
import assert from "node:assert/strict";
import { reconcile } from "../scripts/maintenance.mjs";

const sha = "a".repeat(40);
const check = {
  id: 1,
  head_sha: sha,
  head_branch: "main",
  event: "workflow_dispatch",
  status: "completed",
  conclusion: "success",
};
function fixture(verification = check, release = null) {
  const sent = [];
  const api = {
    repo: "fixture/pstack",
    async get(path) {
      if (path === "git/ref/heads/main") return { object: { sha } };
      if (path.startsWith("actions/workflows/check.yml/runs?"))
        return { workflow_runs: [verification].filter(Boolean) };
      if (path.startsWith("actions/workflows/release.yml/runs?"))
        return { workflow_runs: [release].filter(Boolean) };
      if (path === "actions/runs/2/jobs")
        return { jobs: [{ name: "verify-published", conclusion: "failure" }] };
      if (path === "actions/runs/1/jobs")
        return {
          jobs: [
            {
              name: "verify",
              conclusion: "success",
              steps: [
                { name: "Verify nine required checks", conclusion: "success" },
              ],
            },
          ],
        };
      if (path.startsWith("git/ref/tags/") || path.startsWith("releases/tags/"))
        throw Object.assign(Error("missing"), { status: 404 });
      throw Error(path);
    },
    async list(path) {
      if (["releases", "tags"].includes(path) || path.startsWith("issues?"))
        return [];
      throw Error(path);
    },
    async post(path, body) {
      sent.push([path, body]);
      return true;
    },
  };
  return { api, sent };
}

test("a stale daily sync opens a separate issue and a failed main check never dispatches a release", async () => {
  const { api, sent } = fixture({ ...check, conclusion: "failure" });
  const get = api.get;
  api.get = async (path) =>
    path.startsWith("actions/workflows/sync.yml/runs?")
      ? {
          workflow_runs: [
            { created_at: "2025-01-01T00:00:00Z", event: "schedule" },
          ],
        }
      : get(path);
  await reconcile(api, { sha, tag: "v0.16.0", event: null, watch: true });
  assert.deepEqual(
    sent.map(([path, body]) => [path, body.title]),
    [
      ["issues", "[PStack] 定时同步超时"],
      ["issues", "[PStack] 主分支验证失败"],
    ],
  );
});

test("health check recovers a missing verification, never duplicates a running release", async () => {
  const config = { sha, tag: "v0.16.0", event: null };
  const lost = fixture(null);
  await reconcile(lost.api, config);
  assert.deepEqual(lost.sent, [
    ["actions/workflows/check.yml/dispatches", { ref: "main" }],
  ]);
  const busy = fixture(check, { ...check, status: "in_progress" });
  await reconcile(busy.api, config);
  assert.deepEqual(busy.sent, []);
});

test("a failed installation after release opens a blocker instead of publishing another version", async () => {
  const previous = {
    ...check,
    id: 2,
    head_sha: "c".repeat(40),
    conclusion: "failure",
    path: ".github/workflows/release.yml",
  };
  for (const event of [previous, null]) {
    const { api, sent } = fixture(check, previous);
    await reconcile(api, { sha, tag: "v0.16.0", event });
    assert.deepEqual(
      sent.map(([path]) => path),
      ["issues"],
    );
    assert.ok(sent[0][1].labels.includes("release-failure"));
    assert.match(sent[0][1].body, /verify-published/);
  }
});

test("a new version dispatches release only for verified main, never a PR or stale run", async () => {
  for (const change of [
    { event: "pull_request" },
    { head_sha: "b".repeat(40) },
    { head_branch: "other" },
    {},
  ]) {
    const { api, sent } = fixture();
    await reconcile(api, {
      sha,
      tag: "v0.16.0",
      event: { ...check, ...change, path: ".github/workflows/check.yml" },
    });
    assert.deepEqual(
      sent,
      Object.keys(change).length
        ? []
        : [
            [
              "actions/workflows/release.yml/dispatches",
              { ref: "main", inputs: { tag: "auto", revision: sha } },
            ],
          ],
    );
  }
});
