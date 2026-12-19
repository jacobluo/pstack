# ![PStack 插件：Codex、Claude Code、CodeBuddy。OpenCode、Gemini CLI、GitHub Copilot、Antigravity、Cline 和 Pi 可通过 Skills CLI 安装独立技能。](docs/pstack.svg)

[![Verify PStack](https://github.com/jacobluo/pstack/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/jacobluo/pstack/actions/workflows/check.yml)
[![Sync Cursor PStack](https://github.com/jacobluo/pstack/actions/workflows/sync.yml/badge.svg?branch=main)](https://github.com/jacobluo/pstack/actions/workflows/sync.yml)
[![Latest release](docs/release.svg)](https://github.com/jacobluo/pstack/releases/latest)
[![MIT](docs/license.svg)](LICENSE)

**当前版本 0.15.51** · [English](README.en.md) · [快速开始](docs/getting-started.md) · [完整使用指南](docs/guide/README.md) · [场景实战](docs/scenarios/README.md) · [技能索引](docs/skills.md) · [工作流索引](docs/playbooks.md) · [变更记录](CHANGELOG.md)

PStack 将 Lauren Tan 为 Cursor 编写的 [pstack](https://github.com/cursor/plugins/tree/main/pstack) 移植到 Codex 和 Claude Code。在任一客户端安装插件，即可按需使用 60 个技能（含 24 条工程原则）、22 个工作流和 2 个角色。

## 安装

选择一个客户端，在终端执行对应的命令。安装无需运行 npm 构建。

### Codex CLI

```bash
codex plugin marketplace add jacobluo/pstack
codex plugin add pstack@pstack-plugins
codex plugin list --json
```

### Claude Code CLI

```bash
claude plugin marketplace add jacobluo/pstack
claude plugin install pstack@pstack-plugins
claude plugin list --json
```

确认列表中的 `pstack@pstack-plugins` 已启用。若从包含生成包的完整本地副本安装，请在仓库根目录执行命令，并将第一条命令中的 `jacobluo/pstack` 换为 `"$PWD"`。

### CodeBuddy 和通用 Skills CLI（可选）

这两个入口从完整仓库按需导出。使用 Node.js 24.22 以上的 24.x 版本，在仓库根目录运行 `npm ci --ignore-scripts`。导出目录必须不存在；更新时请另选新目录。不要同时启用同名插件或重复安装同名技能。

**CodeBuddy 本地市场**：保留导出目录。模型表使用 `~/.codebuddy/pstack-models.md`，确认后才写入。历史仅使用当前对话和用户提供的项目材料。没有可用的子代理时，只读调查可标记 `DEGRADED` 后继续；需要独立评审的步骤必须标记 `BLOCKED`，不能以自查代替。安装验证不代表所有角色在真实会话中均可用。

```bash
node scripts/build.mjs "$HOME/pstack-codebuddy" codebuddy
codebuddy plugin marketplace add "$HOME/pstack-codebuddy"
codebuddy plugin install pstack@pstack-codebuddy
codebuddy plugin list --json
```

**Skills CLI**：只导出独立技能，不含 `poteto-mode`、角色和历史脚本。请从导出目录选择技能，不要让安装器扫描整个仓库。以下示例从仓库导出，再在目标项目中安装。

```bash
node scripts/build.mjs "$HOME/pstack-standalone" skills
```

在目标项目根目录执行：

```bash
npx skills@1.10.1 add "$HOME/pstack-standalone" -s tdd why sharpen
```

## 第一次使用：只读调查

在项目中打开新会话，让 `poteto-mode` 调查一个问题。以下示例假设项目包含购物车逻辑，可换成项目中的实际问题。

**Codex**

```text
$pstack:poteto-mode 只读调查购物车数量为什么会变成负数，不修改文件。
列出代码证据、复现步骤和待验证的假设。
```

**Claude Code**

```text
/pstack:poteto-mode 只读调查购物车数量为什么会变成负数，不修改文件。
列出代码证据、复现步骤和待验证的假设。
```

检查回答是否区分了证据和假设，并确认工作区没有变化。找不到入口时，查看 [Codex 指南](docs/codex.md)、[Claude Code 指南](docs/claude-code.md)或[故障排查](docs/troubleshooting.md)。

> **权限边界**：只读要求不能替代客户端沙箱。推送、创建 PR 和合并需要分别明确授权。历史查询默认限于当前客户端和项目。清理工作目录前，逐项核对路径和状态。详见[权限与隐私](SECURITY.md)。

## 按任务选择技能

在客户端显式选择技能。`poteto-mode` 会根据任务选择工作流，并按需读取配套技能。工作流名称不是独立命令。

| 任务 | 选择技能 | 示例请求 |
| --- | --- | --- |
| 不确定从哪里开始 | `poteto-help` | 测试偶尔失败，该用哪个技能？ |
| 定位性能问题 | `poteto-mode` | 对比两次查询的性能基线，先报告差异。 |
| 修复已确认的问题 | `tdd` | 先写回归测试复现负数问题，再做最小修复，不提交。 |
| 独立复核改动 | `interrogate` | 最多使用两个子代理，检查库存扣减的边界条件。 |
| 拆解迁移计划 | `poteto-mode` | 把数据库迁移拆成可独立验收的阶段，只写计划。 |

插件默认沿用客户端模型，无需预先配置角色。只有 `setup-pstack` 允许隐式调用。详见[首次使用指南](docs/getting-started.md)和[角色与预算](docs/configuration.md)。

## 移植范围

两个插件使用同一份[锁定的上游快照](upstream.lock.json)，版本号与上游一致。构建时保留通用指令，按已知格式适配技能调用、角色委派和历史查询等操作。未知的 Cursor 操作需要人工审核、补充适配规则和回归测试。

不包含 Cursor Automations。部分集成需要 Node.js、GitHub CLI 或证明工具。安装和指令加载通过验证，不代表所有模型、子代理或图形界面都已实测。参见[移植审计](docs/skill-portability.md)、[验证记录](docs/compatibility.md)和[架构](docs/architecture.md)。

## 更新与维护

默认安装跟随 `main`。刷新市场，更新插件，然后重开会话。本地市场需先将仓库更新到目标提交。如果上游只改内容而未升版，客户端可能仍使用旧缓存。请按[同版更新](docs/upstream-sync.md#同版更新)刷新或重装插件。已发布的标签保持不变。

同步检查通过也可能表示没有变化或提案已暂停。请查看[运行摘要](https://github.com/jacobluo/pstack/actions/workflows/sync.yml)，合并前人工审阅差异。正式版本需单独[手动发布](docs/upstream-sync.md)。

[同步 PR](https://github.com/jacobluo/pstack/pulls?q=is%3Apr+is%3Aopen+label%3Aupstream-sync) · [同步故障](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aupstream-failure) · [回滚风险](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aupstream-risk) · [参与开发](CONTRIBUTING.md)

本项目由社区独立维护，未获 Cursor、OpenAI 或 Anthropic 官方背书。详见[来源与贡献](NOTICE)及 [MIT 许可证](LICENSE)。
