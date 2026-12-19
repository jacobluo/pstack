import test from "node:test";
import assert from "node:assert/strict";
import {
  readFileSync,
  existsSync,
  readdirSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { files, read } from "../scripts/files.mjs";
import { join } from "node:path";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
function exportPackage(t, target) {
  const dir = mkdtempSync(join(tmpdir(), "pstack-export-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const out = join(dir, "result");
  const build = () =>
    execFileSync(process.execPath, ["scripts/build.mjs", out, target], {
      stdio: "pipe",
    });
  build();
  return { out, build };
}

test("CodeBuddy exports one local market with isolated settings and honest fallback", (t) => {
  const { out, build } = exportPackage(t, "codebuddy");
  const market = json(join(out, ".claude-plugin/marketplace.json"));
  assert.deepEqual(readdirSync(join(out, "plugins")), ["codebuddy"]);
  assert.equal(market.name, "pstack-codebuddy");
  assert.throws(build, /already exists|EEXIST/);
  const root = join(out, market.plugins[0].source);
  assert.equal(
    json(join(root, ".claude-plugin/plugin.json")).version,
    json("upstream.lock.json").version,
  );
  for (const dir of ["skills", "agents", "skills/poteto-mode/playbooks"]) {
    assert.deepEqual(
      readdirSync(join(root, dir)).sort(),
      readdirSync(join("upstream/pstack", dir)).sort(),
    );
  }
  const skill = (id) => read(join(root, "skills", id, "SKILL.md"));
  for (const file of files(root)) {
    assert.ok(!file.endsWith("sessions.mjs"));
    if (/^(skills|agents)\/.*\.md$/.test(file))
      assert.doesNotMatch(
        read(join(root, file)),
        /CLAUDE_CONFIG_DIR|\.claude\/|\.codex\/|CODEX_HOME|sessions\.mjs|plugins\/codebuddy\/pstack/,
        file,
      );
  }
  assert.match(skill("setup-pstack"), /\.codebuddy\/pstack-models\.md/);
  assert.match(skill("reflect"), /\.codebuddy\/skills\//);
  assert.match(skill("recall"), /Do not read other clients/);
  assert.match(skill("poteto-mode"), /separate explicit authorization/);
  assert.match(skill("how"), /read-only.*DEGRADED/);
  for (const id of [
    "poteto-mode",
    "arena",
    "no-comments",
    "swarm",
    "interrogate",
  ]) {
    assert.match(skill(id), /BLOCKED.*independent review/, id);
  }
  assert.equal(skill("tdd"), read("upstream/pstack/skills/tdd/SKILL.md"));
});

test("Skills CLI export offers only standalone explicit skills with one source per name", (t) => {
  const { out, build } = exportPackage(t, "skills");
  const ids = readdirSync(join(out, "skills"));
  assert.throws(build, /already exists|EEXIST/);
  assert.ok(
    ids.includes("tdd") && ids.includes("why") && ids.includes("sharpen"),
  );
  for (const id of [
    "setup-pstack",
    "poteto-mode",
    "no-comments",
    "recall",
    "teach",
  ])
    assert.ok(!ids.includes(id));
  assert.equal(
    files(out).filter((p) => p.endsWith("/SKILL.md")).length,
    ids.length,
  );
  for (const id of ids) {
    const path = `skills/${id}/SKILL.md`;
    assert.equal(read(join(out, path)), read("upstream/pstack/" + path));
    assert.equal(
      read(join(out, "skills", id, "LICENSE")),
      read("upstream/pstack/LICENSE"),
    );
    assert.equal(read(join(out, "skills", id, "NOTICE")), read("NOTICE"));
    assert.equal(
      parse(read(join(out, path)).split("---")[1])["disable-model-invocation"],
      true,
    );
    assert.equal(
      parse(read(join(out, "skills", id, "agents/openai.yaml"))).policy
        .allow_implicit_invocation,
      false,
    );
  }
});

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
