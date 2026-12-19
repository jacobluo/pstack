import { github, run, ticket, redact } from "./github.mjs";
import { gate, releasePlan } from "./release.mjs";
import { json } from "./files.mjs";

const onMain = (r) =>
  r.head_branch === "main" && ["push", "workflow_dispatch"].includes(r.event);
const history = async (api, workflow, filter = "") =>
  (await api.get(`actions/workflows/${workflow}.yml/runs?branch=main${filter}`))
    .workflow_runs;
const link = (api, id) => `https://github.com/${api.repo}/actions/runs/${id}`;

async function releaseBlocked(api) {
  const releases = (
    await history(api, "release", "&event=workflow_dispatch")
  ).filter(onMain);
  if (releases.some((r) => r.status !== "completed")) return true;
  let failure;
  for (const release of releases) {
    const { jobs } = await api.get(`actions/runs/${release.id}/jobs`);
    const installation = jobs.find((job) => job.name === "verify-published");
    const installed =
      installation?.conclusion === "success" &&
      release.conclusion === "success";
    const blocked =
      !installed &&
      ((installation && installation.conclusion !== "skipped") ||
        jobs.some((j) => j.name === "publish" && j.conclusion === "success"));
    if (!failure && release.conclusion !== "success") failure = release;
    if (!installed && !blocked) continue;
    if (installed && !failure)
      await ticket(api, {
        key: "release",
        resolved: true,
        run: link(api, release.id),
      });
    if (blocked) {
      await ticket(api, {
        key: "release",
        title: "[PStack] 发布后安装验证失败",
        labels: ["release-failure", "needs-human"],
        detail: `${release.head_sha} · verify-published 失败，暂停后续自动发布。修复后重新运行失败的验证。`,
        run: link(api, release.id),
      });
      return true;
    }
    break;
  }
  if (failure)
    await ticket(api, {
      key: "release",
      title: "[PStack] 发布失败",
      labels: ["release-failure", "needs-human"],
      detail: `${failure.head_sha} · 核对标签与附件，修复后重跑发布。`,
      run: link(api, failure.id),
    });
  return false;
}

export async function reconcile(
  api,
  { sha, tag, event, watch = false, enabled = true },
) {
  const published = event?.path === ".github/workflows/release.yml";
  if (
    event &&
    (!onMain(event) ||
      (!published &&
        (event.head_sha !== sha ||
          event.path !== ".github/workflows/check.yml")))
  )
    return;
  if ((await api.get("git/ref/heads/main")).object.sha !== sha) return;
  if (watch) {
    const [sync] = await history(api, "sync", "&event=schedule&per_page=1");
    await ticket(api, {
      key: "schedule",
      title: "[PStack] 定时同步超时",
      labels: ["needs-human"],
      detail:
        "48 小时内未检测到定时同步。检查 Sync Cursor PStack 的启用状态与 Actions 队列。",
      run,
      resolved: Date.parse(sync?.created_at) >= Date.now() - 48 * 3600000,
    });
  }
  if ((await releaseBlocked(api)) || published) return;
  const verification = (await history(api, "check", `&head_sha=${sha}`)).find(
    onMain,
  );
  if (!verification && !event && enabled)
    return api.post("actions/workflows/check.yml/dispatches", { ref: "main" });
  if (
    !verification ||
    verification.status !== "completed" ||
    (event && event.id !== verification.id)
  )
    return;
  const jobs = (await api.get(`actions/runs/${verification.id}/jobs`)).jobs;
  try {
    gate(sha, verification, jobs);
  } catch {
    return ticket(api, {
      key: "main-check",
      title: "[PStack] 主分支验证失败",
      labels: ["needs-human"],
      detail: `请检查 ${sha} 上的九项检查，在 main 重新运行 Verify PStack。`,
      run: link(api, verification.id),
    });
  }
  await ticket(api, {
    key: "main-check",
    resolved: true,
    run: link(api, verification.id),
  });
  if (!enabled) return;
  if ((await releasePlan(api, sha, tag)) !== "skip") {
    await api.post("actions/workflows/release.yml/dispatches", {
      ref: "main",
      inputs: { tag: "auto", revision: sha },
    });
  }
  await ticket(api, { key: "dispatch", resolved: true, run });
}

if (import.meta.main) {
  const env = process.env;
  if (
    env.GITHUB_REF !== "refs/heads/main" ||
    !["workflow_run", "schedule", "workflow_dispatch"].includes(
      env.GITHUB_EVENT_NAME,
    )
  )
    throw Error("Maintenance requires main");
  const event = json(env.GITHUB_EVENT_PATH).workflow_run;
  if (
    env.GITHUB_EVENT_NAME === "workflow_run" &&
    event?.head_repository?.full_name !== env.GITHUB_REPOSITORY
  )
    throw Error("Unexpected workflow repository");
  const api = github();
  try {
    await reconcile(api, {
      sha: env.GITHUB_SHA,
      tag: "v" + json("package.json").version,
      event,
      watch: !event,
      enabled: env.PSTACK_AUTOMATION !== "off",
    });
  } catch (e) {
    await ticket(api, {
      key: "dispatch",
      title: "[PStack] 维护调度失败",
      detail: `${env.GITHUB_SHA} · ${redact(e.message)}。检查工作流授权和标签，修复后重新运行 PStack Maintenance。`,
      labels: ["needs-human", "release-failure"],
      run,
    });
    throw e;
  }
}
