import { files, read, json, digest } from "./files.mjs";
import { join, resolve, dirname, sep } from "node:path";
import {
  mkdtempSync,
  rmSync,
  existsSync,
  readFileSync,
  statSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

const only = process.argv[3];
const root = resolve(process.argv[2] || ".");
const reference = mkdtempSync(join(tmpdir(), "pstack-reference-"));
const errors = [];
const source = "upstream/pstack";
const lock = json("upstream.lock.json");
const checks = [
  [
    json("package-lock.json").version,
    json("package.json").version,
    "lock version",
  ],
  [
    json("package-lock.json").packages[""].version,
    json("package.json").version,
    "lock root",
  ],
  [json(source + "/plugin.json").version, lock.version, "upstream version"],
  [digest(source), lock.sha256, "snapshot"],
];
for (const [got, want, kind] of checks)
  if (got !== want) errors.push(kind + ": " + got + " expected " + want);
try {
  execFileSync(process.execPath, ["scripts/build.mjs", reference], {
    stdio: "inherit",
  });
  for (const file of [
    "docs/skills.md",
    "docs/playbooks.md",
    "docs/translation-queue.md",
    "docs/skill-portability.md",
    "README.md",
    "README.en.md",
  ]) {
    if (read(join(reference, file)) !== read(join(root, file)))
      errors.push("Generated content differs: " + file);
  }
  for (const dir of [
    "plugins/codex/pstack",
    "plugins/claude-code/pstack",
    ".agents/plugins",
    ".claude-plugin",
  ]) {
    const expected = join(reference, dir),
      actual = join(root, dir);
    if (!existsSync(actual)) {
      errors.push("Missing " + dir);
      continue;
    }
    const disk = files(actual);
    for (const file of new Set([...files(expected), ...disk])) {
      const want = join(expected, file),
        got = join(actual, file);
      if (
        !existsSync(want) ||
        !existsSync(got) ||
        !readFileSync(want).equals(readFileSync(got)) ||
        (statSync(got).mode ^ statSync(want).mode) & 0o111
      )
        errors.push("Generated content differs: " + dir + "/" + file);
      if (!file.endsWith(".md") || !existsSync(got)) continue;
      const text = read(got);
      if (only === "generate") continue;
      for (const [, href] of text.matchAll(/\]\(([^\s)#?]+)/g)) {
        if (/^https?:\/\//i.test(href)) continue;
        const dest = resolve(dirname(got), href);
        if (
          (dest !== actual && !dest.startsWith(actual + sep)) ||
          !existsSync(dest)
        )
          errors.push(file + " broken link: " + href);
      }
      if (/^skills\/[^/]+\/SKILL\.md$/.test(file)) {
        const explicit = /^disable-model-invocation:\s*true\s*$/m.test(
          text.split("---")[1],
        );
        if (explicit === file.includes("/setup-pstack/"))
          errors.push(file + " invalid invocation policy");
      }
    }
  }
} finally {
  rmSync(reference, { recursive: true, force: true });
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else
  console.log(
    "Verified pinned source, both standalone packages, policies, links and reproducible outputs.",
  );
