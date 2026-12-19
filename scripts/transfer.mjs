import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
export const exec = (cmd, args, options = {}) =>
  execFileSync(cmd, args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
export const git = (...args) => exec("git", args).trimEnd();
export const blob = (ref, path) => exec("git", ["show", ref + ":" + path]);
export const sha = (file) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");
export const generatedDocs = [
  "README.md",
  "README.en.md",
  "docs/skills.md",
  "docs/playbooks.md",
  "docs/translation-queue.md",
  "docs/skill-portability.md",
];
export const outputs = [
  ...generatedDocs,
  "CHANGELOG.md",
  "upstream.lock.json",
  "package.json",
  "package-lock.json",
  "adapters/zh.json",
];
export const roots = [
  "plugins/codex/pstack",
  "plugins/claude-code/pstack",
  "upstream/pstack",
];
function versionOnly(path) {
  const a = JSON.parse(blob("HEAD", path)),
    b = JSON.parse(blob("", path));
  b.version = a.version;
  if (path === "package-lock.json")
    b.packages[""].version = a.packages[""].version;
  return JSON.stringify(a) === JSON.stringify(b);
}
export function validateIndex() {
  for (const entry of git("diff", "--cached", "--raw", "--no-renames", "-z")
    .split("\0")
    .filter(Boolean)
    .reduce((pairs, x, i) => {
      if (i % 2) pairs.at(-1).push(x);
      else pairs.push([x]);
      return pairs;
    }, [])) {
    const [header, path] = entry;
    const [from, to] = header.slice(1).split(" ");
    const safe =
      outputs.includes(path) ||
      roots.some(
        (root) =>
          path.startsWith(root + "/") &&
          /\.(?:md|json|yaml|toml|png|jpe?g|txt|tsv)$/.test(path),
      );
    if (
      !safe ||
      path
        .split("/")
        .some(
          (p) =>
            /^\.(?:git.*|env|npmrc|hooks?)$/i.test(p) ||
            ["scripts", "node_modules"].includes(p),
        ) ||
      !["100644", "000000"].includes(to) ||
      from === "100755" ||
      (/^package.*json$/.test(path) && !versionOnly(path))
    )
      throw Error("Forbidden candidate file " + path);
  }
  return git("write-tree");
}
export function stage() {
  git("add", "-f", "-A", "--", ...outputs, ...roots);
  return validateIndex();
}
export function sourceChanges() {
  const prefix = "upstream/pstack/";
  const fields = exec("git", [
    "diff",
    "--cached",
    "--no-renames",
    "--name-status",
    "-z",
    "--",
    prefix,
  ]).split("\0");
  const changes = [];
  for (let i = 0; i + 1 < fields.length; i += 2) {
    const status = fields[i],
      file = fields[i + 1];
    const path = file.slice(prefix.length);
    const text = (rev) => (/\.(md|json)$/.test(path) ? blob(rev, file) : "");
    changes.push({
      path,
      before: status === "A" ? null : text("HEAD"),
      after: status === "D" ? null : text(""),
    });
  }
  return changes;
}
export function applyEvidence(dir, expected) {
  if (!/^[a-f0-9]{64}$/.test(expected) || sha(dir + "/plan.json") !== expected)
    throw Error("Evidence digest mismatch");
  const data = JSON.parse(readFileSync(dir + "/plan.json", "utf8"));
  if (data.action === "propose") {
    if (sha(dir + "/sync.patch") !== data.patch)
      throw Error("Patch digest mismatch");
    exec("git", [
      "apply",
      "--cached",
      "--whitespace=nowarn",
      dir + "/sync.patch",
    ]);
    if (
      validateIndex() !== data.tree ||
      git("rev-parse", data.tree + ":upstream/pstack") !== data.snapshot
    )
      throw Error("Candidate tree mismatch");
  }
  return data;
}
