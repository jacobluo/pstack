import { groups } from "./catalog.mjs";
import { json, write, read } from "./files.mjs";
export function semver(v) {
  if (
    !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(v) ||
    !v.split(".").map(Number).every(Number.isSafeInteger)
  )
    throw Error("Invalid version " + v);
  return v.split(".").map(Number);
}
export function compare(a, b) {
  const other = semver(b);
  return (
    semver(a)
      .map((n, i) => n - other[i])
      .find(Boolean) || 0
  );
}
export function proposal(
  base,
  next,
  { risks = [], rollback = "", confirmed = "", pendingTranslations = [] } = {},
) {
  const lines = [],
    review = [...risks];
  let breaking = Boolean(rollback),
    bumpMinor = false;
  const changed = base.lock.tree !== next.lock.tree;
  if (rollback) review.push(rollback);
  for (const [kind, label] of Object.entries(groups)) {
    const before = base.index[kind],
      after = next.index[kind];
    const added = Object.keys(after).filter((id) => !before[id]);
    const removed = Object.keys(before).filter((id) => !after[id]);
    const modified = Object.keys(after).filter(
      (id) => before[id] && after[id].content !== before[id].content,
    );
    const list = (type, ids) => {
      if (ids.length) lines.push(label + type + " · " + ids.join("、"));
    };
    list("新增", added);
    list("删除", removed);
    list("修改", modified);
    if (removed.length) breaking = true;
    if (added.length) bumpMinor = true;
    if (
      kind === "agents" &&
      (removed.length || modified.length || added.length)
    )
      review.push(
        "角色结构与模型 " + [...added, ...removed, ...modified].join("、"),
      );
    for (const id of modified)
      if (JSON.stringify(before[id].meta) !== JSON.stringify(after[id].meta))
        review.push(id + " 元数据变化，复核触发、模型与工具权限");
    for (const old of removed) {
      const matches = added.filter(
        (id) => after[id].source === before[old].source,
      );
      if (
        matches.length === 1 &&
        removed.filter((id) => before[id].source === before[old].source)
          .length === 1
      )
        lines.push(label + "改名（正文相同）· " + old + " → " + matches[0]);
      else if (added.length)
        lines.push(
          label + "疑似改名，未迁移 · " + old + " → " + added.join("、"),
        );
    }
  }
  const [major, minor, patch] = semver(base.version);
  if (confirmed && (!breaking || compare(confirmed, base.version) <= 0))
    throw Error(
      "Version confirmation requires a breaking candidate and higher version",
    );
  const pending = breaking && !confirmed;
  const version =
    !changed || pending
      ? base.version
      : confirmed ||
        (bumpMinor ? [major, minor + 1, 0] : [major, minor, patch + 1]).join(
          ".",
        );
  const title = pending
    ? "版本待定（隔离验证 " + version + "，禁止合并或发布）"
    : version;
  const heading =
    "Cursor pstack " +
    base.lock.version +
    " (" +
    base.lock.commit +
    ") → " +
    next.lock.version +
    " (" +
    next.lock.commit +
    ")";
  const changes = [
    heading,
    ...lines,
    breaking
      ? "破坏性变化，需人工确认兼容性。"
      : "未识别到删除或回滚，仍需人工审查。",
    ...review,
  ];
  const report = [
    "### 候选 " + title,
    ...changes,
    "权限、触发与待适配（关键词仅供复核）· " +
      (review.length ? "见上" : "未检出，仍须检查人工授权"),
    "待翻译或复核 · " + (pendingTranslations.join("、") || "无"),
    "请审核差异及确切提交上的 Verify PStack，合并与发布分开操作。",
  ].join("\n\n");
  return {
    changed,
    version,
    title,
    breaking,
    pending,
    report,
    changes,
    baseVersion: base.version,
    tree: next.lock.tree,
    labels: [
      "upstream-sync",
      ...(breaking ? ["breaking-change"] : []),
      ...(review.length ? ["needs-adaptation"] : []),
      ...(pendingTranslations.length ? ["needs-translation"] : []),
    ],
  };
}
export function changeLog(text, plan) {
  const prefix = "<!-- pstack from " + plan.baseVersion + " -->",
    end = "<!-- /pstack -->";
  const block = [
    prefix,
    "## " + plan.title,
    "",
    ...plan.changes.map((s) => "- " + s),
    end,
  ].join("\n");
  const start = text.indexOf(prefix);
  if (start !== -1) {
    const stop = text.indexOf(end, start);
    if (stop < 0) throw Error("CHANGELOG conflict");
    return text.slice(0, start) + block + text.slice(stop + end.length);
  }
  if (!text.startsWith("# 变更记录\n"))
    throw Error("CHANGELOG heading changed");
  return text.replace("# 变更记录\n", "# 变更记录\n\n" + block + "\n");
}
export function applyVersion(plan) {
  for (const file of ["package.json", "package-lock.json"]) {
    const pkg = json(file);
    pkg.version = plan.version;
    if (pkg.packages) pkg.packages[""].version = plan.version;
    write(file, pkg);
  }
  write("CHANGELOG.md", changeLog(read("CHANGELOG.md"), plan));
}
