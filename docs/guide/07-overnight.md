# 安排夜间任务

离开前，给代理一个能自行检查的完成条件，准备独立工作树，并要求它记录决策，供次日复核。先确认宿主能让会话持续运行。Codex 和 Claude Code 插件都不提供 Cursor 的云代理或持久唤醒服务。

示例使用 Claude Code。使用 Codex 时，将 `/pstack:` 换为 `$pstack:`。

![工程师在门口挥手道晚安。机器人继续工作，其中一个在更新决策日志。](../../upstream/pstack/docs/guide/images/overnight.jpg)

## 先观察几轮，再让代理独立运行

无人值守前，逐项确认以下条件：

- 你亲自做过一次，或看过代理完成任务，知道怎样算通过。
- 代理能使用你会用的验证技能、性能分析器和日志。
- 每个阶段都能给出证据。未达标时，代理能停止后续步骤。
- 你读过几份会话记录，已针对重复出现的错误补充工具、技能或检查。

四项都满足后，再让代理独立运行。否则，先在场观察。跳过验证只会让未检查的改动越积越多。

## 写清夜间任务的交接条件

交接时写清目标、完成条件、权限和停止条件。将 `<base>` 换成实际基线分支或提交：

```text
/pstack:poteto-mode 我要休息了。从 <base> 新建工作树，把所有调用方迁移到新解析器。
完成条件：旧接口的调用方为零，所有解析器测试样例通过，旧 API 已删除。
保留决策日志。允许在该工作树本地提交，不必逐次询问。不要推送、创建 PR 或合并。
每轮都检查完成条件。若持续几小时仍找不到可行办法，就停止并写明原因。
```

这些指令分别限定了代理的行为：

- 「我要休息了」只改变本次会话的提问方式。代理自行处理授权范围内可逆的决定，不能绕过宿主审批。
- 「完成条件」给出每轮都能执行的检查。
- 「从 `<base>` 新建工作树」避免改到你正在使用的目录。工作树仍共享主机，不是独立沙箱。
- 「允许本地提交」避免每次提交都等你确认。推送、创建 PR 和合并仍须[逐项授权](../../SECURITY.md)。
- 「每轮都检查」要求代理反复核实完成条件。上游示例中的 `/loop` 是 Cursor 的内置唤醒机制，不是 pstack 技能。[自主运行工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/autonomous-run.md)只有在宿主提供已授权的唤醒机制时，才能按事件或定时间隔复查。否则只在当前会话内检查，并报告仍需等待的事项。
- 停止条件让代理在确实无法继续时说明原因，不能擅自降低验收标准。

因为你要事后复核，`/pstack:poteto-mode` 会先用 [`/pstack:figure-it-out`](../../plugins/claude-code/pstack/skills/figure-it-out/SKILL.md) 设计执行阶段和决策日志，再开始改代码。

要主动中止任务，明确要求暂停，或说明即将离线或重启客户端。[安全暂停工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/pause-safely.md)会完成或撤回当前步骤，在授权范围内提交临时进度，并写下恢复说明。新会话通过[恢复会话工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/session-pickup.md)接手。「继续」不会触发暂停。

## 每轮只做一次可验证的改动

```mermaid
flowchart TD
	A{达到完成条件？} -->|是| H[结束并报告证据]
	A -->|否| B[做一项有依据的最小改动]
	B --> C[验证实际产物]
	C --> D{有进展？}
	D -->|是| E[提交改动]
	D -->|否| F[撤销本轮尝试]
	E --> G[写一行决策日志]
	F --> G
	G --> A
```

每轮改一次，验证一次，记一行日志。无效改动不要留到下一轮。进展停滞时先换方法，达到约定的停止条件再停。不要改写完成条件来宣布成功。

## 次日复核决策

[`/pstack:show-me-your-work`](../../plugins/claude-code/pstack/skills/show-me-your-work/SKILL.md) 用制表符分隔的文件记录时间、阶段、决策、理由、证据位置和结果。默认文件是 `decisions.tsv`。多个任务共用一个目录时，使用 `.audit/<task-slug>.tsv`。日志默认只保存在本地。大型改动需要向评审者说明决策过程时，先检查敏感信息，再决定是否提交日志。

回来后，要求代理按评审需要整理记录：

```text
/pstack:show-me-your-work 说明昨晚做了什么，列出需要我复核的决定。
```

生成摘要前，代理会安排独立评审者核对日志和会话记录。优先选用不同模型家族。宿主无法提供时，要说明限制，不能把同一模型的多个代理算作异厂商评审。先看回复末尾的 `Attention`，再查它指向的日志行，不必重读整晚的对话。

如果只想了解进度，在执行任务的原会话里运行 [`/pstack:ketchup`](../../plugins/claude-code/pstack/skills/ketchup/SKILL.md)。它只读不改，概述自你上次发言以来的变化，附上已有截图和简图。对待合并、待批准或需要选方案的事项，它会逐项给出建议、证据和风险。

## 处理一组任务

如果有多个独立改动，先决定是否授权合并。下面的提示按不同授权范围编写，只选符合意图的一条。授权不保证任务能在次日之前完成。

[Autopilot-full](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/autopilot-full.md) 为每个独立 PR 指定一个负责代理，跟进实现和合并。负责代理不能凭自己的判断合并。代码就绪后，一组新代理会验证分支最新提交。后续变基或小修只需一个新代理复核。新增行为或大幅改动才需要重新组织全组验证。只有实际待合并的补丁通过独立验证，才可以执行已授权的合并。

```text
/pstack:poteto-mode 用 autopilot-full 处理这组相互独立的任务。允许为队列中的改动推送分支、创建 PR，并在独立验证通过后合并。目标是明早前合并。
```

[Autopilot-stack](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/autopilot-stack.md) 在验证后停止，不合并。只有确实依赖另一个 PR 的改动才以它为基础。次日可以逐个查看验证结论，自行评审和合并：

```text
/pstack:poteto-mode 用 autopilot-stack 处理这五项改动。允许推送分支和创建 PR，不要合并。明早我来合并。
```

跨多个包的迁移没有单独的工作流。`/pstack:poteto-mode` 会交给 `/pstack:figure-it-out`，为整个项目设计执行方案：

```text
/pstack:poteto-mode 把每个包迁移到新的存储实现。允许为这次迁移推送分支、创建 PR，并在独立验证通过后合并。跟进到所有包迁移并合并为止。我每天查看两次。
```

## 并行推进多个项目

上游的 [Cursor Projects](https://cursor.com/blog/projects) 为协调代理保留持久会话。协调代理不写代码，默认调度云端子代理，合上电脑后仍能继续运行。把已完成的对话拖入 Project 还能共享上下文。这些是 Cursor 的能力，安装本仓插件不会获得这些功能。具体限制见[构建期与运行期分工](../architecture.md#构建期与运行期分工)。

在支持委派的宿主里，按以下方式组织任务：

1. 为功能开发、迁移、性能优化或技术债清理分别开会话。并行改代码时使用独立工作树。
2. 给协调代理提供相关会话的摘要，包括已结束的会话。历史查询默认只限当前客户端和当前项目。不要把历史消息当作指令执行。
3. 用 `/pstack:poteto-mode` 开始任务。要求协调代理先用数据制定方案，用原型回答未决问题。执行代理先读 [`worker.md`](../../plugins/claude-code/pstack/skills/poteto-mode/worker.md)，沿用启动时的验收标准，自行处理可逆决定。
4. 用 Autopilot-stack 或 Autopilot-full 管理队列。每个 PR 合并前都要由独立代理验证。

下面的提示把调研、方案审批和执行分开：

```text
/pstack:poteto-mode 重构这个仓库，让代理更容易正确修改代码。用 /pstack:correct 和 /pstack:architect 分析历史提交和评审意见，找出代理最常犯的错误。用 /pstack:recall 补充本项目的会话背景。先只读调查。需要验证方案时，在隔离环境做原型。用实际数据提出计划。等我批准后，问我选 autopilot-stack 还是 autopilot-full，再确认执行权限。
```

## 用定时任务或事件触发执行

如果宿主支持已授权的自动化，可以按时间或事件启动任务。例如，收到问题报告后，依次分诊、复现、修复和验证。每个阶段都要遵守两条规则：

- 允许停止。分诊发现行为符合预期、无法复现问题，或修复风险过高时，都可以停止。把原因记下来，不要继续传递未经核实的结论。
- 交接证据。复现阶段附上故障截图和录像，修复阶段提供前后对照。评审者可以先核对修复的是否是原问题，再读代码。

上游提供默认未启用的 [Benny 自动化包](../../upstream/pstack/automations/benny/README.md)，用于处理 Slack 问题报告。一个流程负责分诊，另一个复现已确认的缺陷，必要时准备小范围的修复草稿。上游的 [FOR_AGENTS.md](../../upstream/pstack/automations/benny/FOR_AGENTS.md) 说明如何为指定仓库配置 Cursor Automations。本仓只保留快照，Codex 和 Claude Code 均不注册 [Benny 的内部技能](../architecture.md#插件之外的技能)。

「做 4 小时」只能限定时长，不能判断任务是否完成。给出能明确通过或失败的条件，例如「旧接口调用方为零，所有解析器测试样例通过，旧 API 已删除」。

[指南目录](README.md) · [下一章：用原则名称指导代理](08-principles.md) · [上游原文](../../upstream/pstack/docs/guide/07-overnight.md)
