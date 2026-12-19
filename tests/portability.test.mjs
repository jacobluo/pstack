import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { read, files } from "../scripts/files.mjs";
import { parse } from "yaml";
import { port } from "../scripts/port.mjs";

test("unknown hosts never inherit Claude commands", () => {
  assert.throws(
    () => port("skills/new/SKILL.md", "Run `/why`.", "third", { why: {} }),
    /Unsupported host: third/,
  );
});
const upstream = "upstream/pstack";
const hosts = ["codex", "claude-code"];
const skill = (root, name) => root + "/skills/" + name + "/SKILL.md";
const names = readdirSync(upstream + "/skills");
test("ordinary skills, principles and worker briefs retain their exact upstream bytes, without harness instructions", () => {
  for (const host of hosts) {
    const root = "plugins/" + host + "/pstack";
    for (const name of names.filter(
      (x) =>
        x.startsWith("principle-") ||
        [
          "tdd",
          "why",
          "unslop",
          "architect",
          "bro",
          "technical-writing",
          "typescript-best-practices",
        ].includes(x),
    )) {
      assert.ok(
        readFileSync(skill(root, name)).equals(
          readFileSync(skill(upstream, name)),
        ),
        host + " " + name,
      );
    }
    for (const path of [
      "skills/poteto-mode/worker.md",
      "agents/comment-sicko.md",
      "skills/poteto-mode/playbooks/investigation.md",
    ])
      assert.ok(
        readFileSync(root + "/" + path).equals(
          readFileSync(upstream + "/" + path),
        ),
        path,
      );
    for (const path of files(root).filter((p) =>
      /^(skills|agents)\/.*\.(md|toml)$/.test(p),
    )) {
      const text = read(root + "/" + path);
      assert.ok(
        !/Before acting, read|docs\/harness\/(codex|claude-code)\.md|host mappings|Follow the \[host rules\]|Installed catalog/.test(
          text,
        ),
        path,
      );
    }
    assert.equal(existsSync(root + "/docs/harness/" + host + ".md"), false);
  }
});
test("native instructions are scoped to the consumers and delegate to the correct installed roles", () => {
  for (const host of hosts) {
    const root = "plugins/" + host + "/pstack",
      codex = host === "codex";
    const body = (id) =>
      read(skill(root, id)).split("---\n").slice(2).join("---\n");
    assert.match(
      body("automate-me"),
      codex ? /request_user_input/ : /AskUserQuestion/,
    );
    assert.match(
      body("reflect"),
      codex ? /\.agents\/skills/ : /\.claude\/skills/,
    );
    assert.match(body("interrogate"), codex ? /spawn_agent/ : /Agent/);
    assert.match(body("maintain-verification-skill"), /separate authorization/);
    assert.match(body("how"), codex ? /spawn_agent/ : /Explore/);
    assert.match(
      body("no-comments"),
      codex ? /comment-sicko\.md/ : /pstack:comment-sicko/,
    );
    assert.match(
      body("poteto-mode"),
      codex ? /spawn_agent/ : /pstack:poteto-agent/,
    );
    assert.match(body("swarm"), /worktree/);
    assert.match(body("arena"), /another vendor/);
    assert.match(
      body("setup-pstack"),
      codex ? /CODEX_HOME/ : /CLAUDE_CONFIG_DIR/,
    );
    assert.match(body("setup-pstack"), /Offer a formal verification skill/);
    assert.match(
      body("poteto-help"),
      codex ? /\$pstack:poteto-mode/ : /\/pstack:poteto-mode/,
    );
    for (const name of names) {
      const original = read(skill(upstream, name)).split("---\n")[1];
      assert.equal(read(skill(root, name)).split("---\n")[1], original, name);
      if (codex)
        assert.equal(
          parse(read(root + "/skills/" + name + "/agents/openai.yaml")).policy
            .allow_implicit_invocation,
          !parse(original)["disable-model-invocation"],
        );
    }
  }
});
test("all body differences are accounted for and every skill is audited", () => {
  const table = read("docs/skill-portability.md");
  for (const name of names) {
    const original = readFileSync(skill(upstream, name));
    const status = hosts.map((host) =>
      readFileSync(skill("plugins/" + host + "/pstack", name)).equals(original)
        ? "原样"
        : "转换",
    );
    const prefix = "| `" + name + "` | " + status.join(" | ") + " | ";
    const row = table.split("\n").find((line) => line.startsWith(prefix));
    assert.ok(row?.slice(prefix.length, -1).trim(), name);
    if (status.includes("转换"))
      assert.doesNotMatch(row, /检查构建差异|无平台专用操作/);
  }
});
test("preserve PR tool order, force-push consent, host model defaults and repository selection", () => {
  for (const host of hosts) {
    const base = "plugins/" + host + "/pstack/skills/";
    const book = (id) => read(base + "poteto-mode/playbooks/" + id + ".md");
    assert.match(
      book("opening-a-pr"),
      /through the run's PR tool.*Without one, use `gh pr create`/,
    );
    for (const id of ["shipping", "autopilot-full"])
      assert.match(book(id), /separate confirmation.*force-push/);
    assert.doesNotMatch(book("autopilot-full"), /root agent's store/);
    assert.match(
      read(base + "automate-me/SKILL.md"),
      /separate explicit authorization/,
    );
    assert.match(book("worktree-cleanup"), /<absolute-repository>/);
    assert.match(read(base + "arena/SKILL.md"), /three independent inherited/);
  }
});
