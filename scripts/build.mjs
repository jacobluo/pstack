import { adapt } from "./adapt.mjs";
import { tmpdir } from "node:os";
import { audit, checkOperations } from "./audit.mjs";
import {
  cpSync,
  rmSync,
  existsSync,
  mkdtempSync,
  lstatSync,
  readdirSync,
  readFileSync,
  copyFileSync,
  mkdirSync,
  chmodSync,
} from "node:fs";
import { join, dirname } from "node:path";

import { read, write, json, files, digest } from "./files.mjs";

import { guard, inventory, generateDocs } from "./catalog.mjs";
const source = "upstream/pstack";
const lock = json("upstream.lock.json");
if (digest(source) !== lock.sha256)
  throw new Error("Source mismatch: verify upstream.lock.json");
const { version } = lock;
if (
  version !== json(source + "/plugin.json").version ||
  version !== json("package.json").version
)
  throw Error("Package version must match pinned upstream " + version);
const destination = process.argv[2] || ".";
const target = process.argv[3];
if (target !== undefined && !["codebuddy", "skills"].includes(target))
  throw Error("Unsupported export: " + target);
if (target && lstatSync(destination, { throwIfNoEntry: false }))
  throw Error("Export directory already exists: " + destination);
const name = "pstack";
const description =
  target === "codebuddy"
    ? "CodeBuddy 本地插件。历史仅使用当前对话和用户提供的材料。"
    : "在 Codex 与 Claude Code 中使用 pstack 的工程工作流，完成架构设计、缺陷复现、测试驱动开发和独立评审。";
const homepage = "https://github.com/jacobluo/pstack";
const manifest = {
  name,
  version,
  description,
  author: { name: "jacobluo" },
  homepage,
  repository: homepage,
  license: "MIT",
};
const market = {
  name: target === "codebuddy" ? "pstack-codebuddy" : "pstack-plugins",
};
const index = inventory();
guard(index);
const out = mkdtempSync(join(tmpdir(), "pstack-build-"));
try {
  const labels = target ? new Map() : generateDocs(out, index, version).labels;
  const operations = new Map();
  function build(host) {
    const codex = host === "codex";
    const path = "./plugins/" + host + "/pstack";
    const root = join(out, path);
    const put = (file, value) => write(join(root, file), value);
    const copy = (src, dest = src) =>
      cpSync(join(source, src), join(root, dest), { recursive: true });

    for (const dir of [
      "skills",
      "agents",
      "docs/guide",
      "LICENSE",
      "README.md",
    ])
      copy(dir);
    put("NOTICE", read("NOTICE"));
    if (codex) {
      cpSync("adapters/codex/helpers", join(root, "docs/harness/codex"), {
        recursive: true,
      });
      put(".codex-plugin/plugin.json", {
        ...manifest,
        skills: "./skills/",
        interface: { displayName: "PStack", shortDescription: description },
      });
      write(join(out, ".agents/plugins/marketplace.json"), {
        ...market,
        interface: { displayName: "PStack Plugins" },
        plugins: [
          {
            name,
            source: { source: "local", path },
            policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
            category: "Developer Tools",
          },
        ],
      });
    } else {
      if (host === "claude-code")
        put(
          "docs/harness/claude-code/sessions.mjs",
          read("adapters/claude-code/sessions.mjs"),
        );
      put(".claude-plugin/plugin.json", manifest);
      write(join(out, ".claude-plugin/marketplace.json"), {
        ...market,
        owner: manifest.author,
        description: "PStack Plugins · " + description,
        plugins: [{ name, source: path, description }],
      });
    }
    put("plugin.json", {
      $schema: json(source + "/plugin.json").$schema,
      ...manifest,
    });
    if (codex)
      for (const [skill, { meta }] of Object.entries(index.skills)) {
        put(
          "skills/" + skill + "/agents/openai.yaml",
          "interface:\n  display_name: " +
            JSON.stringify(skill) +
            "\n  short_description: " +
            JSON.stringify(labels.get(skill)) +
            "\npolicy:\n  allow_implicit_invocation: " +
            !meta["disable-model-invocation"] +
            "\n",
        );
      }
    adapt(root, host, index.skills, operations);
    checkOperations(root, host);
    for (const file of files(root).filter((p) => p.endsWith(".md"))) {
      const text = read(join(root, file));
      const linked = text.replace(
        /\]\(([^)\s#?]+)([^)\s]*)\)/g,
        (link, href, tail) => {
          if (/^https?:\/\//i.test(href)) return link;
          if (href.includes(":") || /^(?:[\\/]|.*%(?:2e|2f|5c))/i.test(href))
            throw Error("Unsafe link " + file + " " + href);
          const target = join(dirname(file), href);
          if (target.startsWith("../") || target === "..")
            throw Error("Unsafe link " + file + " " + href);
          if (
            existsSync(join(root, target)) ||
            !existsSync(join(source, target))
          )
            return link;
          return (
            "](https://github.com/cursor/plugins/blob/" +
            lock.commit +
            "/pstack/" +
            target +
            tail +
            ")"
          );
        },
      );
      if (text !== linked) put(file, linked);
    }
  }
  if (target) {
    if (target === "skills") exportStandalone();
    else build(target);
    mkdirSync(destination);
  } else {
    build("codex");
    build("claude-code");
    audit(out, index, operations);
    for (const host of ["codex", "claude-code"]) {
      removeObsolete(join("plugins", host, "pstack"));
    }
  }
  for (const file of files(out)) {
    const path = join(destination, file),
      built = join(out, file);
    const before = lstatSync(path, { throwIfNoEntry: false });
    const mode = lstatSync(built).mode;
    if (before) {
      if (!before.isFile()) throw Error("Expected regular output: " + file);
      if (
        !((before.mode ^ mode) & 0o111) &&
        readFileSync(path).equals(readFileSync(built))
      )
        continue;
    }
    mkdirSync(dirname(path), { recursive: true });
    copyFileSync(built, path);
    chmodSync(path, mode & 0o777);
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}

// These entries have been reviewed for use without plugin roles or sibling skills.
function exportStandalone() {
  for (const id of [
    "benchmark-checklist",
    "bro",
    "correct",
    "in-your-own-words",
    "reframe",
    "sharpen",
    "tdd",
    "unslop",
    "why",
  ]) {
    const dir = join("skills", id);
    const src = join(source, dir);
    if (
      !index.skills[id]?.meta["disable-model-invocation"] ||
      files(src).join() !== "SKILL.md"
    )
      throw Error("Review standalone skill resources: " + id);
    const text = read(join(src, "SKILL.md"));
    if (
      /\.\.\/|\]\((?!https?:\/\/|#)|\bsubagent\b|\.claude\/|\.codex\/|\.codebuddy\/|pstack:/i.test(
        text,
      )
    )
      throw Error("Review standalone skill dependencies: " + id);
    const dest = join(out, dir);
    write(join(dest, "SKILL.md"), text);
    write(
      join(dest, "agents/openai.yaml"),
      "policy:\n  allow_implicit_invocation: false\n",
    );
    copyFileSync(join(source, "LICENSE"), join(dest, "LICENSE"));
    copyFileSync("NOTICE", join(dest, "NOTICE"));
  }
  checkOperations(out, "skills");
}

// Only plugin trees are owned wholesale by this generator.
function removeObsolete(dir) {
  const path = join(destination, dir);
  if (!existsSync(path)) return;
  if (!lstatSync(path).isDirectory())
    throw Error("Unexpected plugin directory: " + dir);
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const child = join(dir, entry.name);
    if (!existsSync(join(out, child)))
      rmSync(join(destination, child), { recursive: true });
    else if (entry.isDirectory()) removeObsolete(child);
    else if (!entry.isFile()) throw Error("Unsafe output: " + child);
  }
}
