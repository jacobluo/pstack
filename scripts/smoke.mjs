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
import { digest, json, write, read } from "./files.mjs";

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
function cachePath(item, version) {
  return (
    item.installedPath ||
    item.installPath ||
    join(env.CODEX_HOME, "plugins/cache/pstack-plugins/pstack", version)
  );
}
function installed(host) {
  const data = JSON.parse(cli(host, "list", "--json"));
  return host === "codex"
    ? data.installed.find((p) => p.pluginId === id)
    : data.find((p) => p.id === id);
}
try {
  for (const dir of [env.CODEX_HOME, env.CLAUDE_CONFIG_DIR]) mkdirSync(dir);
  const remote = process.argv[2] === "remote";
  if (!remote)
    for (const item of [".agents", ".claude-plugin", "plugins"])
      cpSync(resolve(item), join(root, item), { recursive: true });
  const version = json("package.json").version;
  for (const host of !remote && process.argv[2] && process.argv[2] !== "runtime"
    ? [process.argv[2]]
    : ["codex", "claude"]) {
    const codex = host === "codex";
    const tree = codex ? "codex" : "claude-code";
    const source = join(root, "plugins", tree, "pstack");
    if (remote) {
      const url =
        "https://github.com/" + process.env.GITHUB_REPOSITORY + ".git";
      cli(host, "marketplace", "add", url, ...(codex ? ["--ref", "main"] : []));
      const checkout = codex
        ? join(env.CODEX_HOME, ".tmp/marketplaces/pstack-plugins")
        : join(env.CLAUDE_CONFIG_DIR, "plugins/marketplaces/pstack-plugins");
      const revision = execFileSync(
        "git",
        ["-C", checkout, "rev-parse", "HEAD"],
        { encoding: "utf8", env },
      ).trim();
      assert.equal(revision, process.env.GITHUB_SHA);
      cli(host, codex ? "add" : "install", id);
      const item = installed(host);
      assert.equal(item.version, version);
      assert.equal(item.enabled, true);
      const cache = cachePath(item, version);
      for (const key of ["poteto-mode", "poteto-help"])
        assert.ok(existsSync(join(cache, "skills", key, "SKILL.md")));
      const sum = digest(cache, !codex);
      assert.equal(sum, digest(join("plugins", tree, "pstack")));
      console.log(host, "remote install", revision, version, sum);
      continue;
    }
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
    const cache = cachePath(updated, version);
    renameSync(source, source + ".offline");
    for (const dir of ["skills", "skills/poteto-mode/playbooks"])
      assert.deepEqual(
        readdirSync(join(cache, dir)).sort(),
        readdirSync(join("upstream/pstack", dir)).sort(),
      );
    assert.match(
      read(join(cache, "skills/poteto-help/SKILL.md")),
      /name: poteto-help/,
    );
    assert.equal(digest(cache, !codex), digest(source + ".offline"));
    assert.match(
      read(join(cache, "skills/poteto-mode/SKILL.md")),
      /name: poteto-mode/,
    );
    assert.ok(existsSync(join(cache, "docs/harness", tree, "sessions.mjs")));
    renameSync(source + ".offline", source);
    if (process.argv[2] === "runtime") {
      const { probe } = await import("./probe.mjs");
      for (const name of ["tdd", "poteto-mode"])
        await probe(host, env, cache, name);
      if (codex) {
        const register = join(cache, "docs/harness/codex/register-agents.mjs");
        const agents = join(env.CODEX_HOME, "agents");
        execFileSync(process.execPath, [register, "install", "--dir", agents], {
          env,
        });
        await probe(host, env, cache, "registered agents", true);
        execFileSync(process.execPath, [register, "remove", "--dir", agents], {
          env,
        });
      } else {
        for (const name of ["poteto-agent", "comment-sicko"])
          await probe(host, env, cache, name, true);
      }
    }
    if (!codex) {
      cli(host, "disable", id);
      assert.equal(installed(host).enabled, false);
      cli(host, "enable", id);
      assert.equal(installed(host).enabled, true);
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
