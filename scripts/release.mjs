import { github, run } from "./github.mjs";
import { git, exec } from "./transfer.mjs";
import { json, read, digest } from "./files.mjs";
import { network } from "./network.mjs";
import { appendFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export function gate(sha, verification, jobs) {
  const job = jobs.find((j) => j.name === "verify");
  if (
    verification?.head_sha !== sha ||
    verification.head_branch !== "main" ||
    !["push", "workflow_dispatch"].includes(verification.event) ||
    verification.status !== "completed" ||
    verification.conclusion !== "success" ||
    job?.conclusion !== "success" ||
    !job.steps?.some(
      (s) =>
        s.name === "Verify nine required checks" && s.conclusion === "success",
    ) ||
    jobs.some((j) => j.conclusion !== "success")
  )
    throw Error("Verify PStack incomplete or stale for " + sha);
}
async function optional(api, path) {
  try {
    return await api.get(path);
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}
export async function publish(api, { sha, tag, notes }) {
  const checkMain = async () => {
    if ((await api.get("git/ref/heads/main")).object.sha !== sha)
      throw Error("main moved");
  };
  const getTag = async () => {
    const ref = await optional(api, "git/ref/tags/" + tag);
    const target =
      ref?.object.type === "tag"
        ? (await api.get("git/tags/" + ref.object.sha)).object
        : ref?.object;
    if (ref && (target?.type !== "commit" || target.sha !== sha))
      throw Error("Tag conflict " + tag);
    return ref;
  };
  const getRelease = () => optional(api, "releases/tags/" + tag);
  await checkMain();
  if (!(await getTag())) {
    if (await getRelease()) throw Error("Missing original tag");
    await checkMain();
    await api.post("git/refs", { ref: "refs/tags/" + tag, sha }, getTag);
  }
  if (!(await getTag())) throw Error("Tag missing");
  if (!(await getRelease())) {
    await checkMain();
    await api.post(
      "releases",
      {
        tag_name: tag,
        target_commitish: sha,
        name: "PStack " + tag,
        body: notes,
        draft: false,
        prerelease: false,
      },
      getRelease,
    );
  }
  const result = await getRelease();
  if (
    !(await getTag()) ||
    !result ||
    result.tag_name !== tag ||
    result.draft ||
    result.prerelease
  )
    throw Error("Release verification failed");
  return result;
}
export function releaseEntry(text, version) {
  // Several snapshots can land before the upstream version advances.
  const sections = text
    .split(/^## (?=\d+\.\d+\.\d+|版本待定|兼容性待确认)/m)
    .slice(1);
  const notes = [];
  for (const section of sections) {
    if (section.split("\n")[0] !== version) break;
    notes.push(
      section
        .slice(version.length)
        .replace(/<!-- \/?pstack[^>]*-->/g, "")
        .trim(),
    );
  }
  const entry = [version, ...notes].join("\n\n");
  if (!notes.length || /版本待定|兼容性待确认|禁止发布|待适配阻断/.test(entry))
    throw Error("Confirm version, compatibility and changelog");
  return entry;
}
async function release() {
  const env = process.env,
    sha = env.GITHUB_SHA;
  if (
    env.GITHUB_EVENT_NAME !== "workflow_dispatch" ||
    env.GITHUB_REF !== "refs/heads/main" ||
    git("rev-parse", "HEAD") !== sha
  )
    throw Error("Manual main releases only");
  const api = github(),
    version = json("package.json").version,
    tag = "v" + version;
  if (
    !/^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(tag) ||
    tag !== env.RELEASE_TAG
  )
    throw Error("Confirm exact release tag " + tag);
  const lock = json("upstream.lock.json");
  if (
    git("rev-parse", sha + ":upstream/pstack") !== lock.tree ||
    digest("upstream/pstack") !== lock.sha256 ||
    version !== lock.version ||
    json("upstream/pstack/plugin.json").version !== lock.version ||
    lock.repository !== "cursor/plugins"
  )
    throw Error("Source lock mismatch");
  for (const p of [
    "package-lock.json",
    "plugins/codex/pstack/.codex-plugin/plugin.json",
    "plugins/claude-code/pstack/.claude-plugin/plugin.json",
  ])
    if (json(p).version !== version) throw Error("Version mismatch " + p);
  const entry = releaseEntry(read("CHANGELOG.md"), version);
  const { workflow_runs: runs } = await api.get(
    "actions/workflows/check.yml/runs?branch=main&head_sha=" + sha,
  );
  const latest = runs.find((r) =>
    ["push", "workflow_dispatch"].includes(r.event),
  );
  if (!latest) throw Error("Missing Verify PStack");
  const { jobs } = await api.get("actions/runs/" + latest.id + "/jobs");
  gate(sha, latest, jobs);
  if ((await api.get("git/ref/heads/main")).object.sha !== sha)
    throw Error("Stale release");
  const root = "https://github.com/" + api.repo;
  const notes =
    entry +
    "\n\n上游 [Cursor pstack " +
    lock.version +
    "](https://github.com/cursor/plugins/tree/" +
    lock.commit +
    "/pstack) · " +
    sha +
    "\n\n[安装和升级](" +
    root +
    "/blob/" +
    tag +
    "/README.md) · [兼容性与限制](" +
    root +
    "/blob/" +
    tag +
    "/docs/compatibility.md) · [验证](" +
    latest.html_url +
    ") · [双端复验](" +
    run +
    ")\n\n回退时从历史标签检出独立目录，重新添加本地市场。保留已发布标签，修复后使用新版本。";
  if (process.argv[2] === "publish") {
    const result = await publish(api, { sha, tag, notes });
    console.log("正式发布已存在，继续验证归档和远程安装", result.html_url);
    const dir = mkdtempSync(join(tmpdir(), "pstack-archive-"));
    try {
      const file = join(dir, "release.tar.gz");
      exec("curl", [
        "-fsSL",
        "--retry",
        "3",
        "-o",
        file,
        "https://codeload.github.com/" + api.repo + "/tar.gz/refs/tags/" + tag,
      ]);
      const digest = await network("python3", [
        "scripts/archive.py",
        sha,
        file,
      ]);
      appendFileSync(
        env.GITHUB_STEP_SUMMARY,
        result.html_url + " · " + sha + " · " + digest + "\n",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  } else {
    appendFileSync(env.GITHUB_OUTPUT, "revision=" + sha + "\n");
    console.log(notes);
  }
}
if (import.meta.main) await release();
