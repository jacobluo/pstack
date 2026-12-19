import test from "node:test";
import assert from "node:assert/strict";
import { github, incident, ticket } from "../scripts/github.mjs";
const failure = {
  key: "sync-blocked",
  title: "同步受阻",
  detail: "检查失败",
  labels: ["sync"],
  run: "https://github.com/test/repo/actions/runs/123",
};
test("repeated failures update one managed issue despite a lost POST response and preserve notes", async () => {
  const { api, issues } = fixture();
  await ticket(api, failure);
  issues[0].body += "\n\n人工备注：等待复核";
  await ticket(api, { ...failure, detail: "仍然阻塞" });
  assert.equal(issues.length, 1);
  assert.deepEqual(issues[0].labels.sort(), ["auto-managed", "sync"]);
  assert.equal(issues[0].title, failure.title);
  assert.ok(issues[0].body.includes(failure.run));
  assert.match(issues[0].body, /仍然阻塞/);
  assert.match(issues[0].body, /人工备注：等待复核/);
});
test("only an explicit successful recheck closes a matching ticket and records its run", async () => {
  const { api, issues } = fixture();
  await ticket(api, { ...failure, resolved: "false" });
  assert.equal(issues[0].state, "open");
  const recovery = { ...failure, resolved: true, run: failure.run + "4" };
  await ticket(api, recovery);
  assert.equal(issues[0].state, "closed");
  assert.ok(issues[0].body.includes(recovery.run));
  await ticket(api, recovery);
  assert.equal(issues.length, 1);
});
test("a persistent blocker reopens the manually closed bot issue, not a copy or PR", async () => {
  const { api, issues } = fixture();
  await ticket(api, failure);
  const original = issues[0];
  issues.unshift(
    { ...original, number: 2, user: { login: "maintainer" } },
    { ...original, number: 3, pull_request: {} },
  );
  original.state = "closed";
  original.body = "人工备注\n" + original.body;
  await ticket(api, { ...failure, detail: "再次失败" });
  assert.equal(issues.length, 3);
  assert.equal(original.state, "open");
  assert.match(original.body, /人工备注/);
  assert.match(original.body, /再次失败/);
  assert.doesNotMatch(issues[0].body + issues[1].body, /再次失败/);
});
test("external detail cannot forge another ticket marker, embed images or expose credentials", async () => {
  const { api, issues } = fixture();
  await ticket(api, {
    ...failure,
    title: "故障 @team token=private-test",
    detail:
      "<!-- pstack-ticket:release --> `![x](https://evil.test)` ghp_private @team",
    run: failure.run + "?token=private-test",
  });
  await ticket(api, { ...failure, key: "release" });
  assert.equal(issues.length, 2);
  assert.doesNotMatch(
    issues[0].title + issues[0].body,
    /private|@team|!\[x\]\(/,
  );
  await assert.rejects(ticket(api, { ...failure, key: "a -->" }));
});
const fixture = () => {
  const issues = [],
    delays = [];
  const fetcher = async (url, options) => {
    const data = JSON.parse(options.body || "{}");
    if (options.method === "POST") {
      issues.push({
        ...data,
        number: issues.length + 1,
        state: "open",
        user: { login: "github-actions[bot]" },
      });
      throw new TypeError("connection reset");
    }
    if (options.method === "PATCH") {
      const number = Number(url.split("/").at(-1));
      return Response.json(
        Object.assign(
          issues.find((i) => i.number === number),
          data,
        ),
      );
    }
    const state = new URL(url).searchParams.get("state") || "open";
    return Response.json(
      issues.filter((i) => state === "all" || i.state === state),
    );
  };
  return {
    issues,
    api: github("test/repo", "", fetcher, async (ms) => {
      delays.push(ms);
    }),
  };
};
test("a lost creation response, repeated faults and recovery share one sanitized incident", async () => {
  const { api, issues } = fixture();
  const data = {
    mode: "sync",
    action: "failure",
    detail: "build failed token=secret-test",
    run: "run/123",
    snapshot: "abc",
    version: "0.1.1",
  };
  await incident(api, data);
  await incident(api, { ...data, run: "run/124" });
  assert.equal(issues.length, 1);
  assert.doesNotMatch(issues[0].body, /secret-test/);
  assert.match(issues[0].body, /累计 2/);
  for (const action of ["pause", "skip", "risk"])
    await incident(api, { ...data, action });
  await incident(api, { ...data, mode: "check", action: "clean" });
  assert.equal(issues[0].state, "open");
  await incident(api, { ...data, action: "propose" });
  assert.equal(issues[0].state, "closed");
});
test("temporary failures back off up to three times while permission errors stop immediately", async () => {
  for (const status of [403, 429, 503]) {
    const waits = [];
    const api = github(
      "test/repo",
      "",
      async () =>
        new Response("error", {
          status,
          headers: status === 429 ? { "retry-after": "4" } : {},
        }),
      async (n) => {
        waits.push(n);
      },
    );
    await assert.rejects(api.get("issues"));
    assert.deepEqual(
      waits,
      status === 403
        ? []
        : status === 429
          ? [4000, 4000, 4000]
          : [1000, 2000, 4000],
    );
  }
});
test("an authorization header cannot leak its second word into a public report", async () => {
  const { api, issues } = fixture();
  await incident(api, {
    mode: "sync",
    action: "failure",
    detail: "Authorization: Bearer private-test-value",
    run: "run/123",
  });
  assert.doesNotMatch(issues[0].body, /private-test-value/);
});
