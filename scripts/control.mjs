import { isDeepStrictEqual } from "node:util";
export const branch = "sync/cursor-pstack";

export function automaticReview(d, changes) {
  if (
    d.mode !== "sync" ||
    d.action !== "propose" ||
    d.manual ||
    d.pin ||
    d.breaking ||
    d.paused ||
    d.pending ||
    d.rollback ||
    d.risk?.length ||
    d.receipt?.manual ||
    d.receipt?.confirmed ||
    d.receipt?.pin
  )
    return "存在人工接管、兼容性或回退事项";
  if (
    !d.labels.includes("upstream-sync") ||
    d.labels.some(
      (label) => !["upstream-sync", "needs-translation"].includes(label),
    )
  )
    return "需要复核适配或权限变化";
  const previous = d.baseVersion.split(".").map(Number);
  const next = d.version.split(".").map(Number);
  if (next.map((n, i) => n - previous[i]).find(Boolean) < 0)
    return "上游版本回退";
  if (!changes.length) return "没有可核实的原文差异";
  for (const { path, before, after } of changes) {
    if (
      after !== null &&
      /^(?:README\.md|docs\/guide\/[\w-]+\.md|docs\/guide\/images\/[\w-]+\.(?:jpe?g|png))$/.test(
        path,
      )
    )
      continue;
    if (before !== null && after !== null) {
      if (["plugin.json", ".cursor-plugin/plugin.json"].includes(path)) {
        const old = JSON.parse(before);
        if (
          old.version === d.baseVersion &&
          isDeepStrictEqual({ ...old, version: d.version }, JSON.parse(after))
        )
          continue;
      }
      if (
        /^skills\/[\w-]+\/(?:SKILL|playbooks\/[\w-]+)\.md$/.test(path) &&
        before.replace(/\r\n/g, "\n").replace(/\n+$/, "") ===
          after.replace(/\r\n/g, "\n").replace(/\n+$/, "")
      )
        continue;
    }
    return "需人工核对上游文件：" + path;
  }
  return "";
}
export function syncTickets(env) {
  if (
    !["propose", "current", "pause", "clean", "withdraw"].includes(env.ACTION)
  )
    return [];
  const reference = env.PR ? `PR #${env.PR}` : "同步分支";
  const detail = `${reference} · ${env.VERSION} · ${env.SNAPSHOT}`;
  const items = [
    {
      key: "sync-review",
      title: "[PStack] 同步候选需要人工审核",
      labels: ["needs-human"],
      detail: `${detail} · ${env.REVIEW || env.ERROR_DETAIL || "核对候选差异"}。检查机器人报告和对应提交，暂停后按 docs/upstream-sync.md 恢复。`,
      resolved:
        Boolean(env.MERGED) || ["clean", "withdraw"].includes(env.ACTION),
    },
  ];
  if (/^\d+$/.test(env.TRANSLATIONS))
    items.push({
      key: "translation",
      title: "[PStack] 中文翻译待复核",
      labels: ["needs-translation"],
      detail: `${detail} · ${env.TRANSLATIONS} 项。检查 docs/translation-queue.md，复核后更新 adapters/zh.json。不阻塞发布。`,
      resolved: env.TRANSLATIONS === "0" && items[0].resolved,
    });
  return items.filter(
    (item) =>
      item.key !== "translation" || item.resolved || env.TRANSLATIONS !== "0",
  );
}
export const managed = [
  "upstream-sync",
  "needs-translation",
  "needs-adaptation",
  "breaking-change",
  "sync-paused",
];
export const readOnly = (mode) => ["check", "dry-run"].includes(mode);
export function decide(s) {
  const result = (action, reason) => ({
    action,
    reason,
    risk: s.published || [],
  });
  const { mode, receipt, pr, head, snapshot } = s;
  if (!["check", "dry-run", "sync", "retry", "resume"].includes(mode))
    throw Error("Invalid mode");
  if (mode === "retry" && s.target !== snapshot)
    throw Error("Specify current snapshot " + snapshot);
  if (mode === "resume" && (!pr || !head || head !== s.expected))
    return result("pause", "恢复需要当前 PR 和精确 HEAD");
  if ((pr && (!head || receipt?.pr !== pr)) || (head && !receipt))
    return result("pause", "无法核实机器人记录或分支缺失");
  if (mode === "resume" && s.versionInput && receipt?.snapshot !== snapshot)
    return result("pause", "批准的快照已变化，请先不带版本号恢复再审核");
  if (pr && receipt?.pin && receipt.snapshot !== snapshot)
    return result("pause", "已锁定历史快照，保留人工选择");
  const mergedTip = !pr && s.merged && head === s.mergedHead;
  if (
    ((head && !mergedTip && receipt?.head !== head) ||
      s.paused ||
      (pr && receipt?.paused)) &&
    mode !== "resume"
  )
    return result("pause", "人工提交或暂停标记，保留现状");
  if (s.pin && !s.changed)
    return result("skip", "历史目标与 main 一致，保留当前 PR");
  if (!s.changed) {
    if (pr && (mode === "resume" || receipt?.manual))
      return result("pause", "上游已撤回，保留人工修改");
    return pr
      ? result("withdraw", "上游撤回全部修改")
      : result("clean", "无相关变化");
  }
  if (!pr && s.rejected === snapshot && mode !== "retry")
    return result("skip", "维护者已关闭此快照");
  if (s.published?.length)
    return result("risk", "已发布内容被上游撤回 " + s.published.join("、"));
  if (
    pr &&
    !receipt?.incomplete &&
    mode !== "resume" &&
    receipt?.snapshot === snapshot &&
    receipt?.base === s.base
  )
    return result("current", "当前 PR 已包含此快照");
  return result("propose", pr ? "刷新候选" : "创建候选");
}
export const checks = [
  "来源",
  "双端生成",
  "动态清单",
  "内部引用",
  "权限与触发",
  "类型",
  "自动化测试",
  "Codex 安装",
  "Claude Code 安装",
];
export function unchanged(evidence, current) {
  for (const key of [
    "base",
    "head",
    "snapshot",
    "pr",
    "paused",
    "receiptId",
    "mergedHead",
    "rejected",
    "mode",
  ])
    if (evidence[key] !== current[key]) throw Error("Input drift: " + key);
}
export function proof(evidence, current, tree) {
  unchanged(evidence, current);
  if (tree !== evidence.tree) throw Error("Candidate digest mismatch");
  for (const step of checks)
    if (evidence.checks?.[step] !== "success")
      throw Error("Missing verification: " + step);
}
