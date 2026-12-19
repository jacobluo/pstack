import { port } from "./port.mjs";
import { read, write, files } from "./files.mjs";
import { join } from "node:path";
import { parse } from "yaml";

export function adapt(root, host, skills, operations) {
  const codex = host === "codex";
  const get = (file) => read(join(root, file));
  const put = (file, value) => write(join(root, file), value);
  for (const file of files(join(root, "agents")).filter((f) =>
    f.endsWith(".md"),
  )) {
    const path = "agents/" + file;
    const text = port(path, get(path), host, skills).replace(
      /^---\n[\s\S]*?\n---\n/,
      (h) => h.replace(/^(is_background|model):.*\n/gm, ""),
    );
    const header = text.match(/^---\n([\s\S]*?)\n---\n/);
    if (!header) throw new Error("Invalid agent " + file);
    const { name, description } = parse(header[1]);
    const instructions = text.slice(header[0].length);
    put(path, header[0] + instructions);
    if (codex)
      put(
        path.replace(/md$/, "toml"),
        Object.entries({
          name,
          description,
          developer_instructions: instructions,
        })
          .map(([k, v]) => k + " = " + JSON.stringify(v))
          .join("\n") + "\n",
      );
  }
  const guide =
    host === "codebuddy"
      ? "# PStack · CodeBuddy\n\n从本地导出目录添加市场，安装 `pstack@pstack-codebuddy`。用 `/pstack:tdd` 开始任务。不要同时启用其他同名插件。\n\n仅使用当前对话和用户提供的项目材料；缺少独立评审时报告未完成。推送、创建 PR 和合并分别授权。\n"
      : read("adapters/README.md");
  put("README.md", guide);
  put("docs/guide/01-setup.md", guide);
  for (const path of files(root).filter(
    (p) => p.startsWith("skills/") && p.endsWith(".md"),
  )) {
    const before = get(path);
    const id = path.split("/")[1];
    const applied = operations.get(id) ?? new Set();
    const after = port(path, before, host, skills, applied);
    if (applied.size) operations.set(id, applied);
    if (before !== after) put(path, after);
  }
  const mode = "skills/poteto-mode/";
  put(mode + "scripts/bootstrap.ts", read("adapters/bootstrap.ts"));
  const audit = mode + "scripts/worktree-audit.sh";
  put(
    audit,
    get(audit)
      .replace(
        /# The base drives[\s\S]*?\nesac\n/,
        'echo "Local refs only. Verify freshness separately before cleanup." >&2\n',
      )
      .replace(/# Transcripts dir:[\s\S]*?now=\$\(date/, "now=$(date")
      .replace(
        /\t# Most recent chat[\s\S]*?(?=\tprintf "%s\\t)/,
        '\tlast="-"\n\tcase "$dirty" in clean) case "$pr" in */open|*/draft) bucket=hold-open-pr ;; *) bucket=review ;; esac ;; *) bucket=hold-wip ;; esac\n\n',
      )
      .replaceAll("print $2", "print substr($0,10)")
      .replace(
        'porcelain=$(git -C "$wt" status --porcelain 2>/dev/null)',
        'porcelain=$(git --no-optional-locks -C "$wt" status --porcelain --ignored 2>/dev/null) || porcelain=UNKNOWN',
      )
      .replace(
        'if [ -z "$porcelain" ]',
        'if [ "$porcelain" = UNKNOWN ]; then dirty=unknown\n\telif [ -z "$porcelain" ]',
      ),
  );
}
