import { files, read, write } from "./files.mjs";
import { join } from "node:path";
import { mapInstructions, skillCall } from "./port.mjs";

// Classify platform operations, not every mention of another product.
const reasons = {
  "poteto-mode":
    "角色、模型表、清单、授权与配套工作流。宿主未提供的跨厂商评审、后台唤醒和云端执行不能保证",
  "poteto-help": "安装、命令和任务入口。没有 Cursor 常驻模式",
  "setup-pstack":
    "模型表、预算、提问和可选验证。无法复现 Cursor 模型目录和旧规则迁移",
  arena: "并行委派和模型表。无异厂商模型时不能交叉评判",
  interrogate: "通用子代理，通过 arena 选择评审组。受可用模型限制",
  swarm: "并行委派、起点和工作树。工作树不提供云主机隔离",
  "no-comments": "命名评审角色和同包技能。Codex 可传递角色文件",
  "automate-me": "工作区会话、提问、技能写入路径和调用开关",
  reflect: "个人和项目技能副本路径",
  recall: "本客户端工作区会话。缺失记录无法恢复",
  "show-me-your-work": "工作区证据。缺少会话或异厂商模型时无法完成独立复核",
  "make-bot-ui": "缺少 Cursor Automations，不能创建唤醒例程",
  ketchup: "技能命令名，图表依赖可用工具",
  "ketchup-video": "技能命令名，视频取决于宿主能力",
  "create-verification-skill": "项目技能路径和维护命令",
  "maintain-verification-skill": "项目技能路径和创建命令",
  "create-formal-verification-skill": "状态图和维护命令",
  "maintain-formal-verification-skill": "创建命令",
  "no-prose": "Cursor 目录是审计对象，保留原文",
  teach: "依赖 how 的子代理调查与 why 的解释",
  "figure-it-out": "涉及通用委派与工具调用",
  statechart: "渲染需要相应工具",
};
export function audit(out, index, operations) {
  const rows = Object.keys(index.skills).map((id) => {
    const path = join("skills", id, "SKILL.md");
    const source = read(join("upstream/pstack", path));
    const status = ["codex", "claude-code"].map((host) =>
      read(join(out, "plugins", host, "pstack", path)) === source
        ? "原样"
        : "转换",
    );
    return (
      "| `" +
      id +
      "` | " +
      status.join(" | ") +
      " | " +
      ([reasons[id], ...(operations.get(id) ?? [])]
        .filter(Boolean)
        .join("、") ||
        (status.includes("转换") ? "检查构建差异" : "无平台专用操作")) +
      " |"
    );
  });
  write(
    join(out, "docs/skill-portability.md"),
    "# 技能移植审计\n\n按两端实际 SKILL.md 与锁定快照逐字比较，包括前置元数据。原样表示没有改写，运行仍需相应项目工具。附属工作流、角色与能力边界见[架构](architecture.md)。\n\n| 技能 | Codex | Claude Code | 转换依据或运行限制 |\n|---|---|---|---|\n" +
      rows.join("\n") +
      "\n",
  );
}
export function checkOperations(root, host) {
  for (const file of files(root).filter((p) =>
    /^(skills|agents)\/.*\.md$/.test(p),
  )) {
    let text = read(join(root, file));
    if (
      host === "codebuddy" &&
      /CLAUDE_CONFIG_DIR|CODEX_HOME|\.(?:claude|codex)\/|sessions\.mjs/.test(
        text,
      )
    )
      throw Error("Foreign client configuration or history in " + file);
    if (file === "skills/no-prose/SKILL.md")
      text = text.replace("`.cursor/rules/**`, `.cursor/skills/**`", "");
    mapInstructions(text, (line, number) => {
      const unmapped = line.match(
        /\.cursor\/|agent-transcripts\/|`Task`|\bTask subagent|generalPurpose|AskQuestion|cloud_base_branch|run_in_background:|environment: "cloud"|cursor-team-kit|`\/loop`|Custom Mode|root agent's store|described in the adapter|docs\/harness\/[\w-]+\.md|claude-opus-5-|gemini-4-/,
      );
      const call = file.startsWith("skills/") ? skillCall(line) : undefined;
      if (call)
        throw Error(
          `${file}:${number}: ${call.standalone ? "Unknown skill" : "Ambiguous skill invocation"} /${call.name}`,
        );
      if (unmapped)
        throw Error(
          `Unmapped platform instruction in ${file}:${number}: ${unmapped[0]}. Check target and arguments.`,
        );
      return line;
    });
  }
}
