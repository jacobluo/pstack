// Local-only REST boundary used by the disposable Git rehearsal.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const store = process.env.REHEARSAL_STORE;
if (!store || process.env.GITHUB_REPOSITORY !== "fixture/pstack")
  throw Error("Fixture only");
globalThis.fetch = async (url, options) => {
  const path = new URL(String(url)).pathname.split("/repos/fixture/pstack/")[1];
  const compared = new URL(String(url)).pathname.match(
    /^\/repos\/cursor\/plugins\/compare\/([a-f0-9]{40})\.\.\.main$/,
  );
  if (compared)
    return Response.json({ merge_base_commit: { sha: compared[1] } });
  const body = JSON.parse(String(options.body || "{}"));
  const state = JSON.parse(readFileSync(store, "utf8"));
  const { pulls, comments } = state;
  const pr = pulls[0];
  const result = (value) => {
    if (options.method !== "GET") writeFileSync(store, JSON.stringify(state));
    return Response.json(value);
  };
  if (path === "releases") return result(state.releases || []);
  if (path === "pulls") {
    if (options.method === "GET") {
      if (pr?.state === "open")
        pr.head.sha = execFileSync(
          "git",
          ["ls-remote", "origin", "refs/heads/sync/cursor-pstack"],
          { encoding: "utf8" },
        ).split("\t")[0];
      return result(pulls);
    }
    const current = {
      ...body,
      head: {
        repo: { full_name: "fixture/pstack" },
        sha: execFileSync(
          "git",
          ["ls-remote", "origin", "refs/heads/sync/cursor-pstack"],
          { encoding: "utf8" },
        ).split("\t")[0],
      },
      labels: [],
      number: pulls.length + 1,
      state: "open",
      user: { login: "github-actions[bot]" },
    };
    pulls.unshift(current);
    return result(current);
  }
  if (path.endsWith("/comments")) {
    if (options.method === "GET")
      return result(comments.filter((c) => c.path === path));
    const msg = {
      ...body,
      path,
      user: { login: "github-actions[bot]" },
      id: comments.length + 1,
    };
    comments.push(msg);
    return result(msg);
  }
  if (path.startsWith("issues/comments/"))
    return result(
      Object.assign(
        comments.find((c) => c.id === Number(path.split("/").pop())),
        body,
      ),
    );
  if (path.endsWith("/labels")) {
    for (const name of body.labels)
      if (!pr.labels.some((l) => l.name === name)) pr.labels.push({ name });
    return result(pr.labels);
  }
  if (path.includes("/labels/")) {
    pr.labels = pr.labels.filter((l) => l.name !== path.split("/").pop());
    return result(pr.labels);
  }
  if (path.startsWith("pulls/")) return result(Object.assign(pr, body));
  throw Error("Unexpected path " + path);
};
