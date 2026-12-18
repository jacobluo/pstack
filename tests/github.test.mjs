import test from "node:test";
import assert from "node:assert/strict";
import { github, incident } from "../scripts/github.mjs";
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
    if (options.method === "PATCH")
      return Response.json(Object.assign(issues[0], data));
    return Response.json(issues.filter((i) => i.state === "open"));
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
