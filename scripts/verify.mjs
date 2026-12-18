import { execFileSync } from "node:child_process";
import { appendFileSync, readdirSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { checks } from "./control.mjs";
import { json, read, digest } from "./files.mjs";
import { guard, inventory, books } from "./catalog.mjs";
import { git } from "./transfer.mjs";

export function summary(text) {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + "\n\n");
}
export function output(name, value) {
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      name + "=" + String(value).replace(/[\r\n]/g, " ") + "\n",
    );
}
export function verify(isolated = false) {
  const results = {};
  const node = (...args) =>
    execFileSync(process.execPath, args, { stdio: "inherit" });
  const index = inventory();
  const steps = [
    () => {
      const l = json("upstream.lock.json");
      if (
        l.repository !== "cursor/plugins" ||
        l.generator !== "scripts/generate-pstack-harness-trees.mjs" ||
        ![l.commit, l.generatorBlob, l.tree].every((v) =>
          /^[0-9a-f]{40}$/.test(v),
        ) ||
        l.sha256 !== digest("upstream/pstack") ||
        git("rev-parse", git("write-tree") + ":upstream/pstack") !== l.tree
      )
        throw Error("Source lock mismatch");
    },
    () => node("scripts/validate.mjs", ".", "generate"),
    () => {
      for (const host of ["codex", "claude-code"])
        for (const [kind, path] of Object.entries({
          skills: "skills",
          agents: "agents",
          playbooks: books,
        })) {
          const ids = readdirSync("plugins/" + host + "/pstack/" + path)
            .filter((f) => !f.endsWith(".toml"))
            .map((f) => f.replace(/\.md$/, ""))
            .sort();
          if (!isDeepStrictEqual(ids, Object.keys(index[kind]).sort()))
            throw Error(host + " " + kind + " mismatch");
        }
    },
    () => node("scripts/validate.mjs", ".", "links"),
    () => guard(index),
    () => node("node_modules/typescript/bin/tsc", "--noEmit"),
    () => execFileSync("npm", ["test"], { stdio: "inherit" }),
    () => node("scripts/smoke.mjs", "codex"),
    () => node("scripts/smoke.mjs", "claude"),
  ];
  for (const [i, step] of steps.entries()) {
    const label = checks[i];
    output("stage", label);
    try {
      step();
      results[label] = "success";
      summary("通过 · " + label);
    } catch (e) {
      summary(
        "失败 · " + label + "。未运行 · " + checks.slice(i + 1).join("、"),
      );
      throw e;
    }
  }
  if (!isolated && /^## 版本待定/m.test(read("CHANGELOG.md")))
    throw Error("版本待定，禁止合并");
  return results;
}
if (import.meta.main) verify();
