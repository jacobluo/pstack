# ![PStack 插件：Codex、Claude Code、CodeBuddy。OpenCode、Gemini CLI、GitHub Copilot、Antigravity、Cline 和 Pi 可通过 Skills CLI 安装独立技能。](docs/pstack.svg)

[![Verify PStack](https://github.com/jacobluo/pstack/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/jacobluo/pstack/actions/workflows/check.yml)
[![Sync Cursor PStack](https://github.com/jacobluo/pstack/actions/workflows/sync.yml/badge.svg?branch=main)](https://github.com/jacobluo/pstack/actions/workflows/sync.yml)
[![Latest release](docs/release.svg)](https://github.com/jacobluo/pstack/releases/latest)
[![MIT](docs/license.svg)](LICENSE)

本项目将 Lauren Tan 为 Cursor 编写的 [pstack](https://github.com/cursor/plugins/tree/main/pstack) 移植到其他编程助手。安装 Codex 或 Claude Code 插件后，可以按需使用 60 个技能（含 24 条工程原则）、22 个工作流和 2 个角色。

**告诉编程助手你要改什么，怎样才算改对。**

PStack 把功能开发、缺陷修复和性能优化等研发任务整理成工作流。给 `poteto-mode` 一条请求，它会选择合适的流程，按需调用技能，最后报告实际验证结果。

比如，订单导出偶尔会多出几行。你可以这样问：

> 导出中途重试后，CSV 里偶尔会出现重复行。先在本地复现，能复现再修。用同一批订单重跑，列出重复和缺失的 ID。不要提交代码。

为什么要核对 ID？因为少一笔订单、重复另一笔，**总行数仍然正确**。[查看完整排查过程](docs/scenarios/bugfix.md)

[安装](#安装) · [第一次使用](#第一次使用只读调查) · [按场景选技能](#按场景选技能) · [中文指南](docs/guide/README.md) · [English](README.en.md)

## 安装

**Codex 和 Claude Code** 可以直接从插件市场安装，无需克隆仓库或运行 npm 构建。使用 CodeBuddy 或只想选装几个技能？跳到[从源码导出](#从源码导出)。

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

在列表中确认 `pstack@pstack-plugins` 已启用，然后在目标项目里打开新会话。插件默认沿用客户端模型，无需先配置角色。

如果使用包含生成包的本地仓库，在仓库根目录运行对应命令。将第一条命令中的 `jacobluo/pstack` 换成 `"$PWD"`。

## 第一次使用：只读调查

先试一个不需要特定业务代码的任务。在项目会话中发送对应的提示词。若必须保证只读，请先在客户端限制写入权限，提示词不能代替沙箱。

**Codex**

```text
$pstack:poteto-mode 只读调查这个项目如何运行测试。不要运行测试或修改文件。
根据项目配置和 CI 文件，列出测试入口、运行命令和依据。无法确认的部分单独列出。
```

**Claude Code**

```text
/pstack:poteto-mode 只读调查这个项目如何运行测试。不要运行测试或修改文件。
根据项目配置和 CI 文件，列出测试入口、运行命令和依据。无法确认的部分单独列出。
```

打开回复引用的文件，核对命令是否存在。例如，在本仓库里，代理应能从 [`package.json`](package.json) 找到 `npm test`。这次只查配置，不能据此声称测试通过。

找不到技能？查看 [Codex 安装指南](docs/codex.md)、[Claude Code 安装指南](docs/claude-code.md)或[故障排查](docs/troubleshooting.md)。

## 按场景选技能

不知道从哪里开始时，用 `poteto-help` 获取建议。准备动手时，用 `poteto-mode` 描述任务。想单独做设计或评审，也可以直接点名技能。

| 你遇到的问题 | 建议入口 | 打开实战示例 |
| --- | --- | --- |
| 用户说「每周都要重新导出」，到底想解决什么？ | `reframe` | [用两种原型验证新想法](docs/scenarios/new-idea.md) |
| 订单列表要加导出，怎样复用现有权限？ | `architect` | [设计并实现新功能](docs/scenarios/new-feature.md) |
| 任务重试后，文件里多了几行 | `poteto-mode` | [复现问题并补回归测试](docs/scenarios/bugfix.md) |
| 接口返回更快了，用户却还在等文件 | `poteto-mode` | [测量端到端耗时](docs/scenarios/performance.md) |
| 想拆开导出模块，又怕改变文件格式 | `blast-radius` | [重构前后对比文件](docs/scenarios/refactoring.md) |
| 分支准备送审，想找人独立复核 | `interrogate` | [验证评审发现](docs/scenarios/code-review.md) |
| 要改成后台任务，旧客户端还在用同步下载 | `poteto-mode` | [拆分迁移和回退步骤](docs/scenarios/large-scale-change.md) |

技能可以直接调用。Codex 用 `$pstack:技能名`，Claude Code 用 `/pstack:技能名`。只有 `setup-pstack` 允许隐式调用。`feature`、`bug-fix` 等是工作流名，不是独立命令。

[快速开始](docs/getting-started.md) · [全部场景](docs/scenarios/README.md) · [技能索引](docs/skills.md) · [工作流索引](docs/playbooks.md) · [角色与预算](docs/configuration.md)

## 从源码导出

CodeBuddy 使用本地插件市场。OpenCode、Gemini CLI、GitHub Copilot、Antigravity、Cline 和 Pi 可通过 Skills CLI 选装独立技能。**独立技能不含 `poteto-mode`、角色和历史脚本。**

两种方式都需要完整仓库和 Node.js 24.x，最低版本为 24.22。先在仓库根目录执行 `npm ci --ignore-scripts`。导出目录必须尚不存在。更新时另选新目录，避免同时启用同名插件或重复安装技能。

<details>
<summary><strong>CodeBuddy：导出并安装本地插件市场</strong></summary>

```bash
node scripts/build.mjs "$HOME/pstack-codebuddy" codebuddy
codebuddy plugin marketplace add "$HOME/pstack-codebuddy"
codebuddy plugin install pstack@pstack-codebuddy
codebuddy plugin list --json
```

安装后保留导出目录。模型配置写入 `~/.codebuddy/pstack-models.md` 前需要确认。历史查询只使用当前对话和你提供的项目材料。

如果没有可用的子代理，只读调查可标记为 `DEGRADED` 后继续。需要独立评审的步骤必须标记为 `BLOCKED`，不能用自查代替。安装成功不代表所有角色都能在实际会话中运行。

</details>

<details>
<summary><strong>Skills CLI：只安装 tdd、why 和 sharpen</strong></summary>

在 PStack 仓库根目录导出技能：

```bash
node scripts/build.mjs "$HOME/pstack-standalone" skills
```

切换到目标项目根目录。让安装器只扫描导出目录，不要扫描整个 PStack 仓库：

```bash
npx skills@1.10.1 add "$HOME/pstack-standalone" -s tdd why sharpen
```

</details>

## 权限与兼容性

推送、创建 PR 和合并需要分别授权。历史查询默认限于当前客户端和项目。清理工作目录前，逐项核对路径和状态。详见[权限与隐私](SECURITY.md)。

两个插件基于同一份[上游快照](upstream.lock.json)，版本号与上游一致。构建时保留通用指令，适配技能调用、角色委派和历史查询。遇到未识别的 Cursor 操作，需要人工审核并补充适配规则和回归测试。

插件不包含 Cursor Automations。部分集成需要 Node.js、GitHub CLI 或证明工具。安装和指令加载测试不覆盖所有模型、子代理或图形界面。查看[移植审计](docs/skill-portability.md)、[验证记录](docs/compatibility.md)和[架构说明](docs/architecture.md)。

## 更新与维护

**当前版本 0.15.51** · [变更记录](CHANGELOG.md) · [参与开发](CONTRIBUTING.md)

默认安装跟随 `main`。本地市场先更新仓库，再刷新市场、更新插件并重开会话。上游内容变化但版本号不变时，客户端可能继续使用旧缓存。按[同版更新](docs/upstream-sync.md#同版更新)刷新或重装。已发布的标签保持不变。

<details>
<summary>维护者：检查上游同步与发布状态</summary>

每天检测上游变化。只有符合[自动合并规则](docs/upstream-sync.md)的候选才会在验证后合并。`main` 复验通过后自动发布新版本。同版本不移动已有标签。需要人工处理时，查看[维护工单](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aauto-managed)和[运行摘要](https://github.com/jacobluo/pstack/actions/workflows/sync.yml)。

[同步 PR](https://github.com/jacobluo/pstack/pulls?q=is%3Apr+is%3Aopen+label%3Aupstream-sync) · [同步故障](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aupstream-failure) · [回滚风险](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aupstream-risk)

</details>

本项目由社区独立维护，未获 Cursor、OpenAI 或 Anthropic 官方背书。详见[来源与贡献](NOTICE)及 [MIT 许可证](LICENSE)。
