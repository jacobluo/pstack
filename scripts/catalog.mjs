import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { parse } from "yaml";
import { files, digest, read, write, json } from "./files.mjs";
export const hash = (data) => createHash("sha256").update(data).digest("hex");
export const groups = { skills: "技能", playbooks: "工作流", agents: "角色" };
export const books = "skills/poteto-mode/playbooks";
const clean = (s) =>
  String(s)
    .replace(/[\n\r|<>\[\]`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
export function inventory(root = "upstream/pstack") {
  const result = {};
  // Only include files named by the entry. A directory example is a unit.
  // Resolve against the enumerated snapshot, never fetch links or follow paths outside it.
  const snapshot = files(root);
  function translationSource(path, text) {
    const normalized = text.replace(/^name: .*$/m, "");
    const targets = new Set();
    for (const m of text.matchAll(
      /\]\(([^)#?\s]+)|`(?:(?:Read )?<path>\/)?((?:[.\w-]+\/)*[.\w-]+(?:\/|\.[\w-]+))(?=[\s`])/g,
    )) {
      const ref = m[1] || m[2];
      if (ref.includes(":")) continue;
      const target = join(dirname(path), ref);
      for (const f of snapshot)
        if (
          f !== path &&
          (f === target || (target.endsWith("/") && f.startsWith(target)))
        )
          targets.add(f);
    }
    if (!targets.size) return hash(normalized);
    return hash(
      JSON.stringify([
        normalized,
        ...[...targets]
          .sort()
          .map((file) => [
            relative(dirname(path), file),
            hash(read(join(root, file))),
          ]),
      ]),
    );
  }
  for (const kind of Object.keys(groups)) {
    const base = join(root, kind === "playbooks" ? books : kind);
    const items = (result[kind] = {});
    for (const file of readdirSync(base).sort()) {
      const id = kind === "skills" ? file : file.replace(/\.md$/, "");
      if (
        !/^[a-z0-9][a-z0-9-]*$/.test(id) ||
        id in items ||
        (kind !== "skills" && file !== id + ".md")
      )
        throw Error("Unsupported " + kind + ": " + file);
      const path = join(base, file),
        text = read(kind === "skills" ? join(path, "SKILL.md") : path);
      const meta =
        kind === "playbooks"
          ? {}
          : parse(text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] || "");
      if (kind !== "playbooks" && meta?.name !== id)
        throw Error("Invalid " + kind + ": " + id);
      const description =
        meta.description || text.match(/^#+\s+(.+)$/m)?.[1] || id;
      items[id] = {
        title: clean(description) || id,
        source: translationSource(
          kind === "skills"
            ? join("skills", id, "SKILL.md")
            : join(kind === "playbooks" ? books : kind, file),
          text,
        ),
        content: kind === "skills" ? digest(path) : hash(text),
        meta,
      };
    }
  }
  return result;
}
export function guideSources() {
  const dir = "upstream/pstack/docs/guide";
  return Object.fromEntries(
    files(dir)
      .filter((file) => file.endsWith(".md"))
      .map((file) => [file, hash(read(join(dir, file)))]),
  );
}
export function translations(index, dict = json("adapters/zh.json")) {
  const pending = [],
    labels = new Map(),
    rows = {};
  const sources = guideSources();
  const reviewed = dict.guide ?? {};
  for (const file of new Set([
    ...Object.keys(sources),
    ...Object.keys(reviewed),
  ])) {
    const page = "指南 " + clean(file) + " · ";
    if (!Object.hasOwn(sources, file))
      pending.push(page + "原文移除，复核链接");
    else if (!Object.hasOwn(reviewed, file)) pending.push(page + "待翻译");
    else if (reviewed[file] !== sources[file])
      pending.push(page + "原文变动，复核译文");
  }
  for (const kind of ["skills", "playbooks"]) {
    const items = index[kind],
      lookup = dict[kind];
    const ids = [
      ...new Set([...Object.keys(lookup), ...Object.keys(items)]),
    ].filter((id) => Object.hasOwn(items, id));
    rows[kind] = ids.map((id) => {
      const { source, title } = items[id];
      const matches = Object.keys(lookup).filter(
        (k) => !Object.hasOwn(items, k) && lookup[k].source === source,
      );
      const origin = Object.hasOwn(lookup, id)
        ? id
        : matches.length === 1 &&
            Object.values(items).filter((i) => i.source === source).length === 1
          ? matches[0]
          : null;
      const entry = origin ? lookup[origin] : {};
      if (entry.label && (!entry.source || origin !== id)) {
        lookup[id] = {
          ...entry,
          source: entry.source || source,
          ...(origin === id ? {} : { from: origin }),
        };
      }
      const label = clean(entry.label || title);
      if (!entry.label || (entry.source && entry.source !== source))
        pending.push(
          groups[kind] +
            " " +
            id +
            " · " +
            (entry.label ? "原文变动，复核译文" : "待翻译"),
        );
      if (kind === "skills") labels.set(id, label);
      return (
        "| `" +
        id +
        "` | " +
        label +
        " | " +
        clean(entry.example || "待补充") +
        " | " +
        clean(entry.impact || "影响待核实") +
        (lookup[id]?.from ? "（译自 " + clean(lookup[id].from) + "）" : "") +
        " |"
      );
    });
  }
  return { rows, labels, pending };
}
export function generateDocs(out, index, version) {
  const dict = json("adapters/zh.json");
  const { rows, labels, pending } = translations(index, dict);
  write(join(out, "adapters/zh.json"), dict);
  const n = rows.skills.length,
    b = rows.playbooks.length,
    p = Object.keys(index.skills).filter((k) =>
      k.startsWith("principle-"),
    ).length,
    a = Object.keys(index.agents).length;
  const summary =
    n +
    " 个技能（含 " +
    p +
    " 条工程原则）、" +
    b +
    " 个工作流和 " +
    a +
    " 个角色";
  const table = (key, kind) =>
    "| " +
    key +
    " | 用途 | 示例 | 所需能力或影响 |\n|---|---|---|---|\n" +
    rows[kind].join("\n") +
    "\n";
  const put = (file, data) => write(join(out, file), data);
  put(
    "docs/skills.md",
    "# 技能索引\n\nCodex 选择 `$pstack:名称`，Claude Code 输入 `/pstack:名称`。仅 setup-pstack 支持自动匹配。其余 " +
      (n - 1) +
      " 项需要点名或由已启动的工作流读取。远程写入须授权。\n\n" +
      table("名称", "skills"),
  );
  put(
    "docs/playbooks.md",
    "# " +
      b +
      " 个工作流\n\n通过 poteto-mode 使用，工作流不是独立命令。授权规则同样适用于自动化流程。\n\n" +
      table("标识", "playbooks"),
  );
  put(
    "docs/translation-queue.md",
    "# 待翻译与复核\n\n见[补译指南](upstream-sync.md)。\n\n" +
      (pending.map((s) => "- " + s).join("\n") || "暂无") +
      "\n",
  );
  put(
    "README.md",
    read("README.md")
      .replace(/按需使用 .*?。/, "按需使用 " + summary + "。")
      .replace(
        /\*\*(?:首版候选|当前版本) [\d.]+\*\*/,
        "**当前版本 " + version + "**",
      ),
  );
  put(
    "README.en.md",
    read("README.en.md")
      .replace(
        /plugin with .*? agent roles/,
        `plugin with ${n} skills, including ${p} principles, ${b} playbooks and ${a} agent roles`,
      )
      .replace(
        /\*\*Current version [\d.]+\*\*/,
        `**Current version ${version}**`,
      ),
  );
  return { labels, summary };
}
export function guard(index) {
  for (const name of [
    "poteto-mode",
    "setup-pstack",
    "poteto-help",
    "make-bot-ui",
  ])
    if (!index.skills[name]) throw Error("Missing skill " + name);
  for (const name of ["poteto-agent", "comment-sicko"])
    if (!index.agents[name]) throw Error("Missing agent " + name);
  for (const kind of ["skills", "agents"])
    for (const [id, { meta }] of Object.entries(index[kind])) {
      const allowed =
        kind === "skills"
          ? ["disable-model-invocation", "icon", "color", "paths"]
          : ["model", "is_background"];
      for (const field of Object.keys(meta))
        if (!["name", "description", ...allowed].includes(field))
          throw Error(id + " unsupported capability " + field);
      if (
        kind === "agents" &&
        (!meta.description || typeof meta.description !== "string")
      )
        throw Error("Invalid agent description " + id);
      if (
        kind === "skills" &&
        (id === "setup-pstack"
          ? ![false, undefined].includes(meta["disable-model-invocation"])
          : meta["disable-model-invocation"] !== true)
      )
        throw Error(id + " invocation policy requires review");
    }
  const targets = {
    "skills/poteto-help/SKILL.md": /## Get set up[\s\S]*?## Pick a skill/,
    "skills/setup-pstack/SKILL.md":
      /# Setup pstack[\s\S]*?### 7\. Offer[\s\S]*?### 8\. Offer/,
    "skills/poteto-mode/SKILL.md":
      /\*\*Defaults for every [\s\S]*?\*\*Fresh subagents/,
    "skills/make-bot-ui/SKILL.md":
      /## Create the webhook routine[\s\S]*?## Handle the webhook wake/,
    [books + "/opening-a-pr.md"]:
      /Invoked at the end of every other playbook\./,
    [books + "/worktree-cleanup.md"]: /### Worktree and simulator cleanup/,
    "skills/poteto-mode/scripts/worktree-audit.sh":
      /# The base drives[\s\S]*?# Transcripts dir:/,
  };
  for (const [file, pattern] of Object.entries(targets))
    if (!pattern.test(read("upstream/pstack/" + file)))
      throw Error("Adaptation mismatch: " + file);
}
