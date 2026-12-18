import { adapt } from "./adapt.mjs";
import { cpSync, rmSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { parse } from "yaml";
import { read, write, json, files, digest } from "./files.mjs";

import { guard, inventory, generateDocs } from "./catalog.mjs";
const source = "upstream/pstack";
const lock = json("upstream.lock.json");
if (digest(source) !== lock.sha256)
  throw new Error("Source mismatch: verify upstream.lock.json");
const { version } = json("package.json");
const name = "pstack";
const description =
  "在 Codex 与 Claude Code 中使用 pstack 的工程工作流，完成架构设计、缺陷复现、测试驱动开发和独立评审。";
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
const market = { name: "pstack-plugins" };
const out = process.argv[2] || ".";
const index = inventory();
guard(index);
const { labels, help } = generateDocs(out, index, version, lock.version);
function build(host) {
  const codex = host === "codex";
  const path = "./plugins/" + host + "/pstack";
  const root = join(out, path);
  const put = (file, value) => write(join(root, file), value);
  const copy = (src, dest = src) =>
    cpSync(join(source, src), join(root, dest), { recursive: true });
  rmSync(root, { recursive: true, force: true });
  for (const dir of ["skills", "agents", "docs/guide", "LICENSE", "README.md"])
    copy(dir);
  put("NOTICE", read("NOTICE"));
  const adapter = "docs/harness/" + host + ".md";
  if (codex) {
    put(adapter, read("adapters/codex/adapter.md"));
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
    copy(adapter);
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
  for (const skill of readdirSync(join(root, "skills"))) {
    const file = "skills/" + skill + "/SKILL.md";
    const text = read(join(root, file));
    const header = text.match(/^---\n([\s\S]*?)\n---\n/);
    if (!header || parse(header[1]).name !== skill)
      throw new Error("Invalid skill: " + file);
    put(
      file,
      header[0] +
        "\nBefore acting, read [the " +
        host +
        " adapter](../../" +
        adapter +
        ") from this installed package. Its host mappings override Cursor instructions.\n" +
        text.slice(header[0].length),
    );

    if (codex)
      put(
        "skills/" + skill + "/agents/openai.yaml",
        "interface:\n  display_name: " +
          JSON.stringify(skill) +
          "\n  short_description: " +
          JSON.stringify(labels.get(skill)) +
          "\npolicy:\n  allow_implicit_invocation: " +
          !parse(header[1])["disable-model-invocation"] +
          "\n",
      );
  }
  adapt(root, host);
  const helpPath = "skills/poteto-help/SKILL.md";
  put(helpPath, read(join(root, helpPath)) + help);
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
        if (existsSync(join(root, target)) || !existsSync(join(source, target)))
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
build("codex");
build("claude-code");
