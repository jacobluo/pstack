import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
test("one marketplace exposes both standalone packages at the candidate version", () => {
  for (const [host, index] of [
    ["codex", ".agents/plugins"],
    ["claude-code", ".claude-plugin"],
  ]) {
    const catalog = json(index + "/marketplace.json");
    assert.equal(catalog.name, "pstack-plugins");
    const entry = catalog.plugins.find((p) => p.name === "pstack");
    const root = entry.source.path ?? entry.source;
    assert.equal(root, "./plugins/" + host + "/pstack");
    const manifest = json(
      join(
        root,
        host === "codex" ? ".codex-plugin" : ".claude-plugin",
        "plugin.json",
      ),
    );
    assert.equal(manifest.version, json("package.json").version);
    assert.equal(manifest.name, "pstack");
    for (const dir of ["skills", "skills/poteto-mode/playbooks"]) {
      assert.deepEqual(
        readdirSync(join(root, dir)).sort(),
        readdirSync(join("upstream/pstack", dir)).sort(),
      );
    }
    for (const file of [
      "LICENSE",
      "NOTICE",
      "skills/poteto-mode/SKILL.md",
      "docs/harness/" + host + "/sessions.mjs",
      "agents/poteto-agent.md",
    ])
      assert.ok(existsSync(join(root, file)), file);
  }
});
import { parse } from "yaml";
test("only setup matches implicitly, installed skills load native policy and roles inherit models", () => {
  for (const host of ["codex", "claude-code"]) {
    const root = "plugins/" + host + "/pstack";
    const skills = readdirSync(root + "/skills");
    const implicit = [];
    for (const name of skills) {
      const dir = root + "/skills/" + name;
      const text = readFileSync(dir + "/SKILL.md", "utf8");
      assert.equal(parse(text.split("---")[1]).name, name);
      const enabled =
        host === "codex"
          ? parse(readFileSync(dir + "/agents/openai.yaml", "utf8")).policy
              .allow_implicit_invocation
          : !parse(text.split("---")[1])["disable-model-invocation"];
      if (enabled) implicit.push(name);
    }
    assert.deepEqual(implicit, ["setup-pstack"]);
    for (const role of readdirSync("upstream/pstack/agents").map((file) =>
      file.slice(0, -3),
    )) {
      const md = readFileSync(root + "/agents/" + role + ".md", "utf8");
      assert.doesNotMatch(md, /^model:|^is_background:/m);
      if (host === "codex")
        assert.ok(
          readFileSync(root + "/agents/" + role + ".toml", "utf8").includes(
            "developer_instructions",
          ),
        );
    }
    assert.ok(
      !readFileSync(root + "/skills/setup-pstack/SKILL.md", "utf8").includes(
        "~/.cursor",
      ),
    );
    assert.ok(
      !readFileSync(
        root + "/skills/poteto-mode/scripts/worktree-audit.sh",
        "utf8",
      ).includes(".cursor/projects"),
    );
  }
});
test("Chinese index covers every entry and appears in the Codex selector", () => {
  const root = "plugins/codex/pstack/skills";
  for (const [target, items] of /** @type {[string,string[]][]} */ ([
    ["skills", readdirSync(root)],
    [
      "playbooks",
      readdirSync(root + "/poteto-mode/playbooks").map((file) =>
        file.slice(0, -3),
      ),
    ],
  ])) {
    const text = readFileSync("docs/" + target + ".md", "utf8");
    const rows = text
      .split("\n")
      .filter((line) => line.startsWith("| `"))
      .map((line) => line.split("|").map((x) => x.trim()));
    assert.deepEqual(
      rows.map((row) => row[1].slice(1, -1)).sort(),
      items.sort(),
    );
    if (target === "skills")
      for (const [, id, description] of rows) {
        const meta = parse(
          readFileSync(
            join(root, id.slice(1, -1), "agents/openai.yaml"),
            "utf8",
          ),
        );
        assert.equal(meta.interface.short_description, description);
      }
  }
});
test("cached README and worker route to the installed market instead of upstream installation", () => {
  for (const host of ["claude-code", "codex"]) {
    const root = "plugins/" + host + "/pstack";
    const md = readFileSync(root + "/README.md", "utf8");
    assert.ok(md.includes("pstack@pstack-plugins"));
    assert.ok(!md.includes("install pstack@cursor-plugins"));
    const worker = readFileSync(root + "/skills/poteto-mode/worker.md", "utf8");
    assert.equal(
      worker,
      readFileSync("upstream/pstack/skills/poteto-mode/worker.md", "utf8"),
    );
    assert.doesNotMatch(
      readFileSync(
        root + "/skills/poteto-mode/scripts/worktree-audit.sh",
        "utf8",
      ),
      /git fetch/,
    );
  }
});
test("native workflows inherit model choices and never bootstrap optional software", () => {
  for (const host of ["codex", "claude-code"]) {
    const skills = "plugins/" + host + "/pstack/skills/";
    assert.doesNotMatch(
      readFileSync(skills + "poteto-mode/SKILL.md", "utf8"),
      /# defaults: 3|defaults to Opus/,
    );
    assert.doesNotMatch(
      readFileSync(skills + "make-bot-ui/SKILL.md", "utf8"),
      /sudo |tailscale up/,
    );
    assert.doesNotMatch(
      readFileSync(skills + "poteto-mode/scripts/bootstrap.ts", "utf8"),
      /spawnSync/,
    );
  }
});
test("upstream snapshot, root lock and every installed manifest agree on one version", () => {
  const version = json("upstream/pstack/plugin.json").version;
  for (const file of [
    "upstream.lock.json",
    "package.json",
    "package-lock.json",
    "plugins/claude-code/pstack/plugin.json",
    "plugins/codex/pstack/plugin.json",
    "plugins/claude-code/pstack/.claude-plugin/plugin.json",
    "plugins/codex/pstack/.codex-plugin/plugin.json",
  ])
    assert.equal(json(file).version, version, file);
  assert.equal(json("package-lock.json").packages[""].version, version);
});
