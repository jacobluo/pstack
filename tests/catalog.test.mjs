import test from "node:test";
import assert from "node:assert/strict";
import {
  statSync,
  mkdtempSync,
  cpSync,
  rmSync,
  readdirSync,
  symlinkSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { json, read, write, digest } from "../scripts/files.mjs";

function market(t) {
  const dir = mkdtempSync(join(tmpdir(), "pstack-market-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const file of [
    "upstream",
    "upstream.lock.json",
    "docs",
    "adapters",
    "package.json",
    "package-lock.json",
    "README.md",
    "README.en.md",
    "NOTICE",
  ])
    cpSync(file, join(dir, file), { recursive: true });
  symlinkSync(resolve("scripts"), join(dir, "scripts"));
  const path = (p) => join(dir, p);
  const skill = (id, description = "") =>
    write(
      path("upstream/pstack/skills/" + id + "/SKILL.md"),
      "---\nname: " +
        id +
        "\ndisable-model-invocation: true\n" +
        (description ? "description: " + description + "\n" : "") +
        "---\n# Example\n",
    );
  const run = (script) => {
    const lock = path("upstream.lock.json");
    write(lock, { ...json(lock), sha256: digest(path("upstream/pstack")) });
    const result = spawnSync(process.execPath, ["scripts/" + script + ".mjs"], {
      cwd: dir,
      encoding: "utf8",
    });
    if (result.status !== 0) throw Error(result.stderr);
  };
  return { path, skill, run };
}
import { guideSources } from "../scripts/catalog.mjs";
test("guide review tracks individual pages without overwriting translations", (t) => {
  const { path, run } = market(t);
  const page = "03-understand.md";
  const original = path("upstream/pstack/docs/guide/" + page);
  const translation = path("docs/guide/" + page);
  const dict = path("adapters/zh.json");
  const reviewed = json(dict);
  reviewed.guide = guideSources();
  write(translation, "# 人工校对的中文指南\n");
  write(original, read(original) + "\nNew example.\n");
  write(path("upstream/pstack/docs/guide/11-extra.md"), "# Extra\n");
  reviewed.guide["old.md"] = "removed";
  write(dict, reviewed);
  run("build");
  assert.deepEqual(
    read(path("docs/translation-queue.md")).match(/^- 指南 .+$/gm),
    [
      "- 指南 03-understand.md · 原文变动，复核译文",
      "- 指南 11-extra.md · 待翻译",
      "- 指南 old.md · 原文移除，复核链接",
    ],
  );
  assert.equal(read(translation), "# 人工校对的中文指南\n");
  assert.deepEqual(json(dict).guide, reviewed.guide);
});
test("new skills and playbooks ship to both hosts with traceable fallback and can be translated", (t) => {
  const { path, skill, run } = market(t);
  const count = readdirSync(path("upstream/pstack/skills")).length;
  const version = json(path("upstream.lock.json")).version;
  for (const name of ["README.md", "README.en.md"]) {
    const file = path(name);
    write(file, read(file).replace(version, "0.0.0"));
  }
  for (let i = 1; i <= 5; i++)
    skill("extra-" + i, i === 1 ? "Find slow code" : "");
  write(
    path("upstream/pstack/skills/poteto-mode/playbooks/extra.md"),
    "### Extra workflow\n",
  );
  run("build");
  const zh = read(path("README.md"));
  const en = read(path("README.en.md"));
  assert.ok(zh.includes(`**当前版本 ${version}**`));
  assert.ok(en.includes(`**Current version ${version}**`));
  assert.ok(zh.includes(`按需使用 ${count + 5} 个技能`));
  assert.ok(en.includes(`plugin with ${count + 5} skills`));
  for (const host of ["codex", "claude-code"]) {
    const root = path("plugins/" + host + "/pstack/skills");
    assert.equal(readdirSync(root).length, count + 5);
    assert.equal(
      read(join(root, "extra-5/SKILL.md")),
      read(path("upstream/pstack/skills/extra-5/SKILL.md")),
    );
    assert.match(
      read(join(root, "poteto-mode/playbooks/extra.md")),
      /Extra workflow/,
    );
  }
  assert.match(read(path("docs/skills.md")), /Find slow code/);
  assert.match(read(path("docs/playbooks.md")), /Extra workflow/);
  assert.match(read(path("docs/translation-queue.md")), /extra-1/);
  const f = path("adapters/zh.json"),
    dict = json(f);
  dict.skills["extra-1"] = { label: "查找慢代码" };
  write(f, dict);
  run("build");
  run("validate");
  assert.doesNotMatch(read(path("docs/translation-queue.md")), /extra-1/);
  assert.match(read(path("docs/skills.md")), /查找慢代码/);
});
test("unsafe capabilities, implicit triggers, broken references and missing protected adaptations stop the build", (t) => {
  const { path, skill, run } = market(t);
  skill("extra");
  const f = path("upstream/pstack/skills/extra/SKILL.md"),
    text = read(f);
  write(f, text.replace("true", "false"));
  assert.throws(() => run("build"), /extra.*invocation/);
  write(f, text + "\n[external](javascript:alert)\n");
  assert.throws(() => run("build"), /external|javascript/);
  write(f, text + "\n[broken](missing.md)\n");
  run("build");
  assert.throws(() => run("validate"), /missing.md/);
  write(f, text);
  const role = path("upstream/pstack/agents/example.md");
  write(role, "---\nname: example\ndescription: test\ntools: All\n---\n");
  assert.throws(() => run("build"), /example.*tools/);
  rmSync(role);
  const play = path(
    "upstream/pstack/skills/poteto-mode/playbooks/opening-a-pr.md",
  );
  write(play, "Changed authorization defaults");
  assert.throws(() => run("build"), /opening-a-pr/);
  rmSync(path("upstream/pstack/skills/poteto-help"), { recursive: true });
  assert.throws(() => run("build"), /poteto-help/);
});
test("an exact rename keeps the original Chinese credit after a later edit, and removes the old entry", (t) => {
  const { path, run, skill } = market(t);
  skill("test-old", "Example");
  const folder = path("upstream/pstack/skills/test-old");
  const doc = join(folder, "SKILL.md");
  write(doc, read(doc) + "[Guide](references/file.md)\n");
  write(join(folder, "references/file.md"), "unchanged example");
  const dict = json(path("adapters/zh.json"));
  dict.skills["test-old"] = { label: "示例" };
  write(path("adapters/zh.json"), dict);
  run("build");
  const from = "skills/test-old",
    to = "skills/new-tdd";
  const old = path("upstream/pstack/" + from);
  const target = path("upstream/pstack/" + to);
  cpSync(old, target, { recursive: true });
  rmSync(old, { recursive: true });
  const f = join(target, "SKILL.md"),
    changed = read(f).replace(/^name: test-old$/m, "name: new-tdd");
  const label = json(path("adapters/zh.json")).skills["test-old"].label;
  write(f, changed);
  run("build");
  assert.ok(read(path("docs/skills.md")).includes("| `new-tdd` | " + label));
  assert.ok(!read(path("docs/skills.md")).includes("| `test-old` |"));
  write(f, changed + "\nUpdate original.\n");
  run("build");
  assert.ok(read(path("docs/skills.md")).includes("| `new-tdd` | " + label));
  assert.match(read(path("docs/translation-queue.md")), /new-tdd.*复核/);
});
test("review direct dependencies once, without invalidating unrelated translations or outputs", (t) => {
  const { path, run, skill } = market(t);
  skill("dependent");
  skill("unrelated");
  skill("already-pending");
  const entry = path("upstream/pstack/skills/dependent/SKILL.md");
  const ref = join(entry, "../references/plan.md");
  write(entry, read(entry) + "\n[Plan](references/plan.md)\n");
  write(ref, "First plan");
  const labels = path("adapters/zh.json");
  const translations = json(labels);
  translations.skills.dependent = { label: "计划" };
  write(labels, translations);
  run("build");
  const dict = read(labels);
  const output = path("plugins/codex/pstack/skills/unrelated/SKILL.md");
  const { mtimeMs } = statSync(output);
  const queue = () =>
    read(path("docs/translation-queue.md"))
      .split("\n")
      .filter((line) => line.startsWith("- "));
  const initial = queue();
  assert.ok(initial.some((line) => line.includes("already-pending")));
  write(ref, "Revised plan");
  run("build");
  const pending = queue();
  assert.deepEqual(
    pending.filter((line) => !initial.includes(line)),
    ["- 技能 dependent · 原文变动，复核译文"],
  );
  assert.ok(initial.every((line) => pending.includes(line)));
  assert.equal(read(path("adapters/zh.json")), dict);
  assert.equal(statSync(output).mtimeMs, mtimeMs);
  run("validate");
});
test("a new skill can delegate the same read-only investigation as how", (t) => {
  const { path, run, skill } = market(t);
  skill("future");
  const entry = "skills/future/SKILL.md";
  const source = path("upstream/pstack/" + entry);
  const task =
    "Spawn one Task subagent with `subagent_type: generalPurpose` and `readonly: true` that explores and explains in one pass.\n";
  write(source, read(source) + task);
  run("build");
  for (const [host, delegate] of [
    ["codex", "`spawn_agent` delegate with a read-only brief"],
    ["claude-code", '`Agent` delegate with `subagent_type: "Explore"`'],
  ]) {
    assert.equal(
      read(path(`plugins/${host}/pstack/${entry}`)),
      read(source).replace(
        task,
        `Spawn one ${delegate} that explores and explains in one pass.\n`,
      ),
    );
  }
  assert.match(
    read(path("docs/skill-portability.md")),
    /`future` \| 转换 \| 转换 \| .*只读/,
  );
  assert.match(
    read(path("plugins/codex/pstack/skills/future/agents/openai.yaml")),
    /allow_implicit_invocation: false/,
  );
});

test("only explicit sibling commands in instructions are ported across skills and playbooks", (t) => {
  const { path, run, skill } = market(t);
  skill("future");
  skill("new-2");
  const files = [
    "future/SKILL.md",
    "new-2/references/demo.md",
    "poteto-mode/playbooks/example.md",
    "poteto-help/references/recipes.md",
  ];
  const examples =
    "```text\nRun `/why`\n```\n~~~\nRun `/missing`\n~~~\nAudit `/why` and `/tmp/log`.\nAudit `Task`.\nUse `/tmp` for logs.\n\n    Run `/missing`.\n";
  for (const file of files) {
    const source = path("upstream/pstack/skills/" + file);
    write(
      source,
      (file.endsWith("SKILL.md") ? read(source) : "### Demo\n") +
        "Run `/why`.\n- run `/new-2`\n" +
        examples,
    );
  }
  run("build");
  for (const [host, prefix] of [
    ["codex", "$pstack:"],
    ["claude-code", "/pstack:"],
  ]) {
    for (const file of files) {
      const output = read(path(`plugins/${host}/pstack/skills/${file}`));
      assert.ok(
        output.endsWith(
          "Run `" + prefix + "why`.\n- run `" + prefix + "new-2`\n" + examples,
        ),
        output,
      );
    }
  }
  const report = read(path("docs/skill-portability.md"));
  assert.match(report, /`future` \| 转换 \| 转换 \| .*同包/);
  assert.match(report, /`new-2` \| 原样 \| 原样 \| .*附属.*同包/);
});

test("removed command targets block the candidate and preserve both previous packages", (t) => {
  const { path, run, skill } = market(t);
  skill("future");
  skill("target");
  const ref = "skills/future/references/details.md";
  write(path("upstream/pstack/" + ref), "# Details\n\nRun `/target`.\n");
  run("build");
  const packages = () =>
    ["codex", "claude-code"].map((host) => digest(path(`plugins/${host}`)));
  const before = packages();
  rmSync(path("upstream/pstack/skills/target"), { recursive: true });
  assert.throws(
    () => run("build"),
    /future\/references\/details.md:3.*\/target/,
  );
  assert.deepEqual(packages(), before);
});

test("unmapped operations report the instruction line, not fenced examples", (t) => {
  const { path, run, skill } = market(t);
  skill("future");
  const ref = path("upstream/pstack/skills/future/references/details.md");
  const task =
    "Spawn one Task subagent with `subagent_type: generalPurpose` and `readonly: true`";
  for (const { instruction, error } of [
    {
      instruction: "Spawn `Task` with `subagent_type: generalPurpose`.",
      error: /details.md:4.*Task/,
    },
    {
      instruction: task + " and `model: custom`.",
      error: /details.md:4.*Task/,
    },
    {
      instruction: "Run `/why` with different permissions.",
      error: /details.md:4.*\/why/,
    },
    { instruction: "Invoke `/unknown`.", error: /details.md:4.*\/unknown/ },
    {
      instruction: "Run `/missing`; then stop.",
      error: /details.md:4.*\/missing/,
    },
    {
      instruction:
        task + " that explores and explains in one pass. Set `model: custom`.",
      error: /details.md:4.*Task/,
    },
  ]) {
    write(ref, `~~~text\n${task}.\n~~~\n${instruction}\n`);
    assert.throws(() => run("build"), error);
  }
  rmSync(ref);
  write(
    path("upstream/pstack/skills/poteto-help/references/recipes.md"),
    "Run `/why` with different permissions.\n",
  );
  assert.throws(() => run("build"), /recipes.md:1.*\/why/);
});

test("worker changes invalidate the referring mode without reprocessing every playbook", (t) => {
  const { path, run } = market(t);
  const target = path("upstream/pstack/skills/poteto-mode/worker.md");
  const labels = path("adapters/zh.json");
  const dict = json(labels);
  delete dict.skills["poteto-mode"].source;
  delete dict.playbooks.babysit.source;
  write(labels, dict);
  run("build");
  const before = read(path("docs/translation-queue.md"));
  assert.doesNotMatch(before, /技能 poteto-mode ·/);
  write(target, read(target) + "\nChanged brief\n");
  run("build");
  assert.match(
    read(path("docs/translation-queue.md")),
    /技能 poteto-mode · 原文变动/,
  );
  const first = read(path("docs/translation-queue.md"));
  assert.doesNotMatch(first, /工作流 babysit ·/);
  const ref = path(
    "upstream/pstack/skills/poteto-mode/references/bugbot-triage.md",
  );
  write(ref, read(ref) + "\nChanged review note\n");
  run("build");
  assert.match(
    read(path("docs/translation-queue.md")),
    /工作流 babysit · 原文变动/,
  );
});
