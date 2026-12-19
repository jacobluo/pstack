import { mkdirSync, writeFileSync } from "node:fs";
import { guard, inventory, translations } from "./catalog.mjs";
import { json, write, read } from "./files.mjs";
import { github, run, redact } from "./github.mjs";
import { state, upstream } from "./remote.mjs";
import { verify, summary, output } from "./verify.mjs";
import { decide } from "./control.mjs";
import { proposal, applyVersion, compare } from "./plan.mjs";
import { git, exec, blob, stage, sha } from "./transfer.mjs";

const dir = process.env.RUNNER_TEMP + "/candidate";
function riskLines() {
  const diff = git("diff", "--cached", "-U0", "--", "upstream/pstack");
  const risks = new Set();
  let file = "";
  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --git "))
      file = line
        .split(" b/")
        .pop()
        .replace(/[^a-z0-9_./-]/gi, "?");
    else if (/^[+-][^+-]/.test(line)) {
      for (const [name, re] of Object.entries({
        远端或删除: /git push|gh pr|merge|deploy|rm -|worktree remove/i,
        隐私或权限:
          /token|transcript|session|sandbox|permission|credential|secret|tools?:/i,
        模型或触发: /model|invocation|budget|agent_type/i,
        "Cursor 专属能力": /cursor|webhook/i,
      })) {
        if (re.test(line)) risks.add(name + " · " + file);
      }
    }
  }
  return [...risks];
}
async function reversal(api, base, lock) {
  if (base.tree === lock.tree) return {};
  const history = git(
    "log",
    "--first-parent",
    "--format=%H",
    "--",
    "upstream.lock.json",
  )
    .split("\n")
    .filter(Boolean);
  const trees = history.map(
    (ref) => JSON.parse(blob(ref, "upstream.lock.json")).tree,
  );
  const prior = trees.indexOf(lock.tree);
  if (prior < 0)
    return compare(lock.version, base.version) < 0
      ? { rollback: "上游版本降低但内容并非已知快照，需人工判断" }
      : {};
  const published = [];
  for (const r of await api.list("releases")) {
    if (r.draft || r.prerelease || !/^v\d+\.\d+\.\d+$/.test(r.tag_name))
      continue;
    const tag = "refs/tags/" + r.tag_name;
    if (
      trees
        .slice(0, prior)
        .includes(JSON.parse(blob(tag, "upstream.lock.json")).tree)
    )
      published.push(r.tag_name);
  }
  return { rollback: "上游恢复到历史快照，人工审核回滚", published };
}
function preserve(s) {
  const { receipt: r, head } = s;
  if (!s.pr || !r || !head) return false;
  const paths = git("diff", "--name-only", r.head, head)
    .split("\n")
    .filter(Boolean);
  if (paths.length)
    summary(
      "人工差异 · " +
        paths.map(redact).join("、") +
        " · " +
        r.head +
        " → " +
        head,
    );
  if (paths.some((p) => !["adapters/zh.json", "CHANGELOG.md"].includes(p)))
    throw Error("存在非翻译或变更记录的人工修改，请手动协调后再恢复");
  const manual = Boolean(r.manual || paths.length);
  if (git("rev-parse", r.head + "^{tree}") !== r.tree)
    throw Error("机器人候选摘要不一致");
  for (const path of ["adapters/zh.json", "CHANGELOG.md"]) {
    if (!manual && path === "CHANGELOG.md") continue;
    const old = blob(r.base, path);
    let text = blob(head, path);
    if (path === "CHANGELOG.md") {
      const block = /<!-- pstack from [^>]+ -->[\s\S]*?<!-- \/pstack -->\n\n/;
      const original = blob(r.head, path).match(block)?.[0];
      if (!original || text.match(block)?.[0] !== original)
        throw Error("自动变更记录冲突");
      text = text.replace(block, "");
    }
    if (old === text) continue;
    if (read(path) !== old && read(path) !== text)
      throw Error("main 与人工修改冲突 " + path);
    write(path, text);
  }
  return manual;
}
async function prepare() {
  const api = github(),
    source = github("cursor/plugins");
  delete process.env.GH_TOKEN;
  if (
    process.env.GITHUB_REF !== "refs/heads/main" ||
    git("status", "--porcelain")
  )
    throw Error("Requires clean, disposable main checkout");
  mkdirSync(dir, { recursive: true });
  const mode = process.env.MODE || "sync";
  output("stage", "读取上游与 PR");
  const remote = await state(api);
  const base = {
    version: json("package.json").version,
    index: inventory(),
    lock: json("upstream.lock.json"),
  };
  const [target, requestedPin = "", ...extra] = (
    mode === "retry" ? process.env.TARGET || "" : ""
  ).split("@");
  if (extra.length) throw Error("Expected tree or tree@commit");
  const pin =
    mode === "resume" && remote.pr ? remote.receipt?.pin || "" : requestedPin;
  await upstream(false, pin, source);
  const lock = json("upstream.lock.json");
  output("snapshot", lock.tree);
  output("version", lock.version);
  const rollback = await reversal(api, base.lock, lock);
  if (pin && lock.tree !== base.lock.tree && !rollback.rollback)
    rollback.rollback = "人工指定历史快照，请核对差异";
  output("risk", (rollback.published || []).join("、"));
  const input = {
    ...remote,
    mode,
    snapshot: lock.tree,
    changed: base.lock.tree !== lock.tree,
    expected: process.env.EXPECTED,
    versionInput: mode === "resume" ? process.env.VERSION || "" : "",
    target,
    pin,
    ...rollback,
  };
  const data = {
    ...input,
    ...decide(input),
    run,
    manual: false,
    confirmed: "",
    checks: {},
    tree: "",
    patch: "",
    version: base.version,
    report: "",
    labels: [],
  };
  summary(
    "模式 " +
      mode +
      " · main " +
      remote.base +
      " · 快照 " +
      lock.tree +
      " · 分支 " +
      (remote.head || "无") +
      " · PR " +
      (remote.pr || "无"),
  );
  output("stage", "生成与权限复核");
  git("add", "-f", "-A", "--", "upstream/pstack", "upstream.lock.json");
  const index = inventory();
  if (["propose", "current"].includes(data.action) && data.pr) {
    try {
      data.manual = preserve(data);
    } catch (e) {
      data.action = "pause";
      data.reason = redact(e.message);
    }
  }
  const options = {
    ...rollback,
    risks: riskLines(),
    pendingTranslations: translations(index).pending,
  };
  let plan = proposal(base, { index, lock }, options);
  if (["propose", "current"].includes(data.action) && plan.breaking) {
    data.confirmed =
      (mode === "resume" && process.env.VERSION) ||
      (data.pr &&
        data.receipt?.snapshot === lock.tree &&
        data.receipt.confirmed) ||
      "";
    if (data.confirmed)
      plan = proposal(
        base,
        { index, lock },
        { ...options, confirmed: data.confirmed },
      );
  }
  Object.assign(data, plan);
  output("translations", options.pendingTranslations.length);
  output("pr", data.pr || "");
  summary(data.action + " · " + data.reason + "\n\n" + plan.report);
  if (mode === "dry-run" || (mode !== "check" && data.action === "propose")) {
    guard(index);
    if (plan.changed) {
      if (git("tag", "--list", "v" + plan.version))
        summary(
          "标签 v" + plan.version + " 已存在。本次仅同步内容，保留原发布。",
        );
      applyVersion(plan);
    }
    exec(process.execPath, ["scripts/build.mjs"]);
    data.tree = stage();
    const path = dir + "/sync.patch";
    writeFileSync(
      path,
      exec(
        "git",
        ["diff", "--cached", "--no-renames", "--binary", "--full-index"],
        { encoding: "buffer" },
      ),
    );
    data.patch = sha(path);
    if (process.env.GITHUB_ACTIONS)
      exec(process.execPath, ["scripts/network.mjs", "clients"], {
        stdio: "inherit",
      });
    data.checks = verify(true);
    if (stage() !== data.tree) throw Error("Candidate changed during checks");
    data.report +=
      "\n\nmain " +
      data.base +
      " · 候选树 " +
      data.tree +
      " · 快照 " +
      data.snapshot +
      "\n\n" +
      Object.keys(data.checks)
        .map((c) => c + "通过")
        .join("、") +
      "\n\n" +
      run;
    summary("已验证候选树 " + data.tree + " · 补丁 SHA-256 " + data.patch);
  } else summary("未运行候选验收，无分支写入。");
  write(dir + "/plan.json", data);
  output("digest", sha(dir + "/plan.json"));
  output("action", data.action);
  output("detail", redact(data.reason));
}
try {
  await prepare();
} catch (e) {
  output("detail", redact(e.message));
  summary("同步失败 · " + redact(e.message));
  process.exitCode = 1;
}
