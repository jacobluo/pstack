# 实现改动，清理差异

在提示词里写清观察到的现象。`/pstack:poteto-mode` 会选择对应的工作流，按步骤收集证据。提交前，再分别检查代码、文字和注释。

示例使用 Claude Code。使用 Codex 时，将 `/pstack:` 换为 `$pstack:`。

## 按任务写出已知事实

[修复缺陷](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/bug-fix.md)时，描述症状，要求先复现：

```text
/pstack:poteto-mode 这个命令重试后会输出两条记录。先复现，再修复并验证。
```

[添加功能](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/feature.md)时，说明新行为和不能改变的行为。工作流会先明确数据结构，再动手实现：

```text
/pstack:poteto-mode 添加 --json 选项。文本输出要逐字节保持不变。验证两种输出格式。
```

[重构](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/refactoring.md)前，先记录现有行为，留作对照：

```text
/pstack:poteto-mode 把解析逻辑移到同一个模块，不改变任何行为。先记录当前输出，改完后证明输出没变。
```

[排查性能问题](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/perf-issue.md)时，给出实测值。让代理先做性能分析，再优化：

```text
/pstack:poteto-mode 使用这组测试数据时，启动耗时 1.8 秒。跟踪启动过程，解决测出的瓶颈，展示改动前后的结果。
```

要持续优化一个指标，使用 [Hillclimb 工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/hillclimb.md)。指定指标、目标值和最少尝试次数。代理固定测量环境和方法，每轮只验证一个假设。只保留有收益的改动，撤销其余尝试。

这两个性能工作流都会调用 `/pstack:benchmark-checklist`。Perf issue 检查基线和之后的每个测量值。Hillclimb 在固定测量方案前先检查方案。手动检查的时机见[核实基准测试结果](06-verify-and-ship.md#核实基准测试结果)。

如果只想知道原因，按手头的证据选择工作流。内存泄漏、空闲时 CPU 空转或界面显示异常仍在发生时，用[运行时诊断](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/runtime-forensics.md)给正在运行的进程加上观测点。已有性能记录时，用[跟踪记录诊断](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/trace-forensics.md)把耗时高的栈帧定位到源码。两者都只诊断，不修复：

```text
/pstack:poteto-mode 这是启动缓慢时采集的 cpuprofile。找出时间花在哪里，定位到具体源码行。先别修复。
```

## 用 `/pstack:tdd` 先写会失败的测试

如果当前对话已说明缺陷，且本地测试成本低，输入：

```text
/pstack:tdd implement
```

[`/pstack:tdd`](../../plugins/claude-code/pstack/skills/tdd/SKILL.md) 先写最小测试，确认测试因预期原因失败。然后修复缺陷，重新运行测试。如果测试需要搭建大套环境，或依赖容易失效的模拟对象，代理会说明原因，改用最接近实际行为的可执行检查。能直接运行真实命令时，不必为了写测试而模拟命令。

## 显式加载 TypeScript 规则

任务涉及 `.ts` 或 `.tsx` 文件时，输入 `/pstack:typescript-best-practices`。[这项技能](../../plugins/claude-code/pstack/skills/typescript-best-practices/SKILL.md)不会自动加载。它要求使用可辨识联合类型，在数据边界使用 `unknown`，穷尽所有变体，并从数据模式推导类型。

## 提交前清理改动

[创建 PR 工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/opening-a-pr.md)在每次提交前检查代码差异。上游的 `/deslop` 来自 `cursor-team-kit`，不随 pstack 安装。没有这项工具时，直接描述要清理的内容：

```text
提交前检查这次改动。删除复述代码的注释、没有依据的防御性检查、已失效的兼容分支和无关改动。
```

`/pstack:poteto-mode` 会用 [`/pstack:unslop`](../../plugins/claude-code/pstack/skills/unslop/SKILL.md) 编辑 PR 描述和提交说明正文。单独使用时，指定要改的文字和额外要求：

```text
/pstack:unslop 精简本次 README 改动，不用破折号。
```

如果上下文已明确要改哪段文字，也可以写 `/pstack:unslop 再精简一下`。

## 用 `/pstack:no-comments` 单独审查注释

提交评审前，让没写过这段代码的代理检查注释：

```text
/pstack:no-comments 检查本次改动中的注释。
```

[`/pstack:no-comments`](../../plugins/claude-code/pstack/skills/no-comments/SKILL.md) 将审查交给只读角色 [Comment Sicko](../../plugins/claude-code/pstack/agents/comment-sicko.md)。审查者只建议保留下列注释：

- 许可证头。
- 公共 API 的文档注释。
- 补充代码无法表达的信息的链接。
- 解释外部依赖强制要求、项目无法改变的行为的注释。

如果自己的代码出人意料，审查者会标出需要重构的位置。主代理对接受的建议直接修正代码。如果注释写着「不要删除」，代理会建议用类型、测试或 lint 规则表达这项约束，再移除注释。

代码清理、文字精简和注释审查各有分工。提交前就去掉冗余逻辑。多余的防御分支既增加评审负担，也可能藏着缺陷。

[指南目录](README.md) · [下一章：验证结果并创建 PR](06-verify-and-ship.md) · [上游原文](../../upstream/pstack/docs/guide/05-build-and-clean.md)
