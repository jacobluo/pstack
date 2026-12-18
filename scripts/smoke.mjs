import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  cpSync,
  existsSync,
  renameSync,
  readdirSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { json, write, read } from "./files.mjs";

const home = mkdtempSync(join(tmpdir(), "pstack-smoke-"));
const root = join(home, "market");
const env = {
  HOME: home,
  PATH: process.env.PATH,
  LANG: "en_US.UTF-8",
  CODEX_HOME: join(home, ".codex"),
  CLAUDE_CONFIG_DIR: join(home, ".claude"),
  CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
};
const id = "pstack@pstack-plugins";
function cli(host, ...args) {
  return execFileSync(host, ["plugin", ...args], {
    env,
    cwd: home,
    encoding: "utf8",
    timeout: 90000,
  });
}
function installed(host) {
  const data = JSON.parse(cli(host, "list", "--json"));
  return host === "codex"
    ? data.installed.find((p) => p.pluginId === id)
    : data.find((p) => p.id === id);
}
try {
  for (const dir of [env.CODEX_HOME, env.CLAUDE_CONFIG_DIR]) mkdirSync(dir);
  for (const item of [".agents", ".claude-plugin", "plugins"])
    cpSync(resolve(item), join(root, item), { recursive: true });
  const version = json("package.json").version;
  for (const host of ["codex", "claude"]) {
    const codex = host === "codex";
    const tree = codex ? "codex" : "claude-code";
    const source = join(root, "plugins", tree, "pstack");
    function setVersion(v) {
      for (const rel of ["plugin.json", "." + host + "-plugin/plugin.json"]) {
        const file = join(source, rel);
        write(file, { ...json(file), version: v });
      }
    }
    if (!codex)
      for (const path of [root, source])
        cli(host, "validate", "--strict", path);
    setVersion("0.0.9");
    cli(host, "marketplace", "add", root);
    const install = () => cli(host, codex ? "add" : "install", id);
    install();
    assert.equal(installed(host)?.version, "0.0.9");
    setVersion(version);
    if (codex) install();
    else cli(host, "update", id);
    const updated = installed(host);
    assert.equal(updated?.version, version);
    assert.equal(updated.enabled, true);
    const cache =
      updated.installedPath ||
      updated.installPath ||
      join(env.CODEX_HOME, "plugins/cache/pstack-plugins/pstack", version);
    renameSync(source, source + ".offline");
    assert.equal(readdirSync(join(cache, "skills")).length, 60);
    assert.match(
      read(join(cache, "skills/poteto-mode/SKILL.md")),
      /host mappings/,
    );
    assert.ok(existsSync(join(cache, "docs/harness", tree + ".md")));
    renameSync(source + ".offline", source);
    if (!codex) {
      cli(host, "disable", id);
      assert.equal(installed(host).enabled, false);
      cli(host, "enable", id);
    }
    const remove = () => cli(host, codex ? "remove" : "uninstall", id);
    remove();
    assert.equal(installed(host), undefined);
    install();
    assert.equal(installed(host)?.version, version);
    remove();
    cli(host, "marketplace", "remove", "pstack-plugins");
    console.log(
      host,
      version,
      "install, update, cache, uninstall and reinstall passed",
    );
  }
} finally {
  rmSync(home, { recursive: true, force: true });
}
