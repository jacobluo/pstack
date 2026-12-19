import test from "node:test";
import assert from "node:assert/strict";
import { github, bot } from "../scripts/github.mjs";
import { observe, publishReport } from "../scripts/pulls.mjs";
import * as pullsApi from "../scripts/pulls.mjs";
import { checks, branch } from "../scripts/control.mjs";

test("merge only the verified bot PR at its expected head and base", async () => {
  const base = "a".repeat(40),
    head = "b".repeat(40),
    tree = "c".repeat(40),
    merged = "d".repeat(40);
  const repo = "test/repo";
  const plan = {
    base,
    tree,
    checks: Object.fromEntries(checks.map((k) => [k, "success"])),
  };
  const pr = {
    state: "open",
    draft: false,
    user: { login: bot },
    head: { ref: branch, sha: head, repo: { full_name: repo } },
    base: { sha: base, ref: "main" },
    labels: [{ name: "upstream-sync" }],
  };
  let current = pr;
  const requests = [];
  const api = {
    repo,
    get: async (path) => {
      if (path === "pulls/3") return current;
      if (path === "git/ref/heads/main") return { object: { sha: base } };
      if (path === "git/commits/" + head || path === "git/commits/" + merged)
        return { tree: { sha: tree } };
      throw Error(path);
    },
    put: async (path, body) => {
      requests.push([path, body]);
      return { merged: true, sha: merged };
    },
  };
  for (const change of [
    { draft: true },
    { user: { login: "maintainer" } },
    { base: { ref: "main", sha: head } },
    { head: { ...pr.head, sha: base } },
    { labels: [...pr.labels, { name: "sync-paused" }] },
  ]) {
    current = { ...pr, ...change };
    await assert.rejects(pullsApi.mergeVerified(api, plan, 3, head));
  }
  current = pr;
  await assert.rejects(
    pullsApi.mergeVerified(api, { ...plan, tree: base }, 3, head),
  );
  await assert.rejects(
    pullsApi.mergeVerified(api, { ...plan, checks: {} }, 3, head),
  );
  assert.deepEqual(requests, []);
  assert.equal(await pullsApi.mergeVerified(api, plan, 3, head), merged);
  assert.deepEqual(requests, [
    ["pulls/3/merge", { sha: head, merge_method: "merge" }],
  ]);
});
test("one bot report preserves human text, labels and observed pause until explicit resume", async () => {
  let pulls = [],
    comments = [];
  const api = github("test/repo", "", async (url, options) => {
    const path = new URL(url).pathname.replace("/repos/test/repo/", "");
    const data = JSON.parse(options.body || "{}");
    if (options.method === "GET") {
      if (path === "pulls") return Response.json(pulls);
      if (path === "issues/1/comments") return Response.json(comments);
      if (path.endsWith("/comments")) return Response.json([]);
    }
    if (path === "pulls" && options.method === "POST") {
      const pr = {
        ...data,
        head: { repo: { full_name: "test/repo" }, sha: "b".repeat(40) },
        number: 1,
        state: "open",
        labels: [{ name: "human" }],
        user: { login: bot },
      };
      pulls.push(pr);
      return Response.json(pr);
    }
    if (path === "issues/1/comments") {
      let msg = { ...data, id: 2, user: { login: bot } };
      comments.push(msg);
      return Response.json(msg);
    }
    if (path === "issues/comments/2")
      return Response.json(Object.assign(comments[0], data));
    if (path === "issues/1/labels") {
      for (const name of data.labels)
        if (!pulls[0].labels.some((l) => l.name === name))
          pulls[0].labels.push({ name });
      return Response.json([]);
    }
    if (path.startsWith("issues/1/labels/")) {
      pulls[0].labels = pulls[0].labels.filter(
        (l) => l.name !== path.split("/").pop(),
      );
      return Response.json([]);
    }
    if (path === "pulls/1") return Response.json(Object.assign(pulls[0], data));
    return new Response(null, { status: 404 });
  });
  const head = "b".repeat(40);
  const plan = {
    action: "propose",
    base: "a".repeat(40),
    snapshot: "c".repeat(40),
    tree: "d".repeat(40),
    version: "0.1.1",
    report: "修复",
    labels: ["upstream-sync", "needs-translation"],
    run: "test",
    head: "",
    pr: 0,
  };
  await publishReport(api, plan, head);
  pulls[0].body += "维护者备注";
  const state = await observe(api, head);
  assert.equal(state.receipt.head, head);
  await publishReport(
    api,
    { ...plan, ...state, action: "pause", reason: "人工接管" },
    head,
  );
  assert.ok((await observe(api, head)).paused);
  pulls[0].labels = pulls[0].labels.filter((l) => l.name !== "sync-paused");
  assert.ok((await observe(api, head)).paused);
  await publishReport(
    api,
    {
      ...plan,
      ...(await observe(api, head)),
      action: "propose",
      labels: ["upstream-sync"],
      mode: "resume",
    },
    head,
  );
  assert.equal(pulls.length, 1);
  assert.equal(comments.length, 1);
  assert.match(pulls[0].body, /维护者备注/);
  assert.deepEqual(
    pulls[0].labels.map((l) => l.name),
    ["human", "upstream-sync"],
  );
  pulls[0].state = "closed";
  assert.equal((await observe(api, head)).rejected, plan.snapshot);
});
test("a bot PR interrupted before its first report recovers only with a matching commit receipt", async () => {
  const head = "f".repeat(40);
  const stamp = {
    pr: 0,
    base: "a".repeat(40),
    head,
    tree: "b".repeat(40),
    snapshot: "c".repeat(40),
  };
  const pr = {
    number: 12,
    state: "open",
    head: { repo: { full_name: "test/repo" }, sha: head },
    user: { login: bot },
    labels: [],
  };
  const api = {
    repo: "test/repo",
    list: async (path) =>
      path.startsWith("pulls")
        ? [pr]
        : path.startsWith("commits")
          ? [
              {
                user: { login: bot },
                body: "<!-- pstack-control " + JSON.stringify(stamp) + " -->",
              },
            ]
          : [],
  };
  const result = await observe(api, head);
  assert.equal(result.receipt?.pr, 12);
  assert.equal(result.receipt?.incomplete, true);
  pr.user.login = "unknown";
  assert.equal((await observe(api, head)).receipt, null);
});
