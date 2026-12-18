export const branch = "sync/cursor-pstack";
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
