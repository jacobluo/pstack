# 安装并试用 PStack

在 Codex 或 Claude Code 中安装插件，然后给一个命令添加 `--json` 选项。PStack 默认沿用客户端模型。要先试用，可以跳过配置，直接[运行第一个任务](#运行第一个任务)。

本章的会话示例使用 Claude Code 语法。在 Codex 中，把 `/pstack:` 换成 `$pstack:`。终端命令不需要替换。

## 安装插件

选择一个客户端，在终端依次执行对应的命令。无需运行 npm 构建。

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

检查最后一条命令的输出。确认 `pstack@pstack-plugins` 已启用，然后在目标项目中打开新会话。如果找不到插件，参见[故障排查](../troubleshooting.md)。

## 选择角色模型和推理预算

如果要为开发、架构设计或评审指定不同的模型，在会话中运行：

```text
/pstack:setup-pstack
```

1. 检查现有配置和客户端可用的模型。如果无法可靠列出模型，PStack 只提供继承选项。
2. 选择推理预算。对显式指定的模型，`small`、`medium` 和 `large` 的目标强度分别是 `medium`、`high` 和 `xhigh`。如果客户端不支持目标强度，选择不高于目标的可用档位，或暂不设置。
3. 核对各角色的模型和子代理数量。只调整需要更改的角色。
4. 检查目标路径和完整变更。明确确认后，PStack 才会写入并回读专属文件。预览或取消都不会写入。

两个客户端的配置文件和显式模型写法不同：

| 客户端 | 默认路径 | 指定模型和推理强度 |
| --- | --- | --- |
| Codex | `~/.codex/pstack-models.md` | `model@effort` |
| Claude Code | `~/.claude/rules/pstack-models.md` | `model effort` |

如果设置了 `CODEX_HOME` 或 `CLAUDE_CONFIG_DIR`，以对应配置目录为准。再次运行 `setup-pstack` 时，PStack 会保留现有选择，并列出不可用的选项。要恢复某个角色的默认行为，将它设为 `inherit-parent`。详见[模型与角色](../configuration.md)。

`auto` 和 `inherit-parent` 都表示不指定子代理模型。缺少配置的角色也沿用客户端设置。调整预算不会改变继承项。

`arena runners` 和 `interrogate reviewers` 每项对应一个子代理。重复填写继承项可以让多个代理独立工作，但它们用的仍是同一个模型。`arena cross-judge pool` 是候选列表，最多选一名交叉评委。`swarm workers` 指定并行任务的默认模型，竞赛时可以为每个方案单独指定模型。

## 决定是否生成验证技能

配置结束时，PStack 会检查项目已有的验证方式。缺少哪种，就询问一次是否生成。两种技能都可以拒绝，以后再单独运行。

### 验证真实操作

如果项目既没有 `verify-*` 技能，也没有能操作真实应用的验证工具，可以选择生成项目级验证技能：

```text
/pstack:create-verification-skill
```

这会在项目内写入文件。Codex 使用 `.agents/skills/verify-<app>/`，Claude Code 使用 `.claude/skills/verify-<app>/`。技能记录如何启动应用、按用户的操作步骤执行任务并收集证据。交付前，代理会实际跑一次验证流程。

如果你经常要手动检查同一条操作路径，优先配置这个技能。代理就能在修改后自行复查结果。

### 验证代码性质

如果项目涉及并发、重试、状态机或解析器，且出错的代价高，可以再生成形式化验证技能：

```text
/pstack:create-formal-verification-skill
```

测试只检查写出的用例。形式化验证可以借助证明工具检查限定范围内的所有情况。例如，同一个任务能否同时运行两次？先核对验证范围和假设，再判断结论是否适用。详见[验证与交付](06-verify-and-ship.md)。

配置完成后，打开新会话，检查角色设置是否生效。

## 控制用量

子代理和评审会额外消耗令牌。可以按任务调整用量：

- 重新运行 `/pstack:setup-pstack`，降低显式模型的推理预算，或为开发角色选择成本较低的模型。
- 如果主会话模型已满足需求，把角色设为 `auto` 或 `inherit-parent`。
- 减少并行方案或独立评审的数量。
- 改动很小且做法明确时，直接描述修改，无需启动 `poteto-mode`。

## 运行第一个任务

如果只想看看插件如何工作，先试[只读调查](../../README.md#第一次使用只读调查)。以下示例会修改代码。选一个可以在本地修改的命令，把命令名或源码路径告诉代理，再发送：

```text
/pstack:poteto-mode 给这个命令增加 --json 选项。默认文本输出必须逐字节保持不变。
验证两种输出，展示实际结果。不要提交或推送。
```

检查任务清单。代理应选择 `feature` 工作流，并列出开发步骤。验收时，对比修改前后的默认输出，再检查带 `--json` 的输出能否解析为 JSON。

可以在同一会话里继续追问。切换任务或需要重新选择工作流时，显式调用 `/pstack:poteto-mode`。不要假定客户端会在每一轮自动加载技能。

[指南目录](README.md) · [下一章：用 poteto-mode 选择工作流](02-poteto-mode.md) · [上游原文](../../upstream/pstack/docs/guide/01-setup.md)
