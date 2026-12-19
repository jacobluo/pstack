# 用原则名称调整代理的做法

pstack 把 24 条原则分别写成技能。每次开始多步任务时，`/pstack:poteto-mode` 都会读取原则索引。代理根据任务选用原则，并在回复中说明每条原则改变了哪个决定。

本章用 Claude Code 的命令。使用 Codex 时，把 `/pstack:` 换成 `$pstack:`。要调整代理的做法，直接说出原则名称即可，不必逐个调用技能。

## 在任务中指出该用哪条原则

已有三个适配器，代理还想再加一个。先让它检查哪些可以删：

```text
用「先减后加」（Subtract Before You Add）。先删掉过时的适配器，再设计剩下的部分。
```

代理只凭构建通过就宣布完成。要求它验证实际结果：

```text
用「证明它能用」（Prove It Works）。跑一遍真实的导入流程，给我看写入的记录。
```

两个并行方案准备写入同一分支。让它们各用一个工作树：

```text
用「先分离共享状态，再考虑串行化」（Separate Before Serializing Shared State）。每个方案用独立的工作树，不加锁。
```

检查回复时，找出代理因此改变的决定。例如，它原本打算加锁，后来改用独立工作树。如果回复只列出原则名称，就还看不出代理是否遵循了原则。

## 24 条原则速查

### 核心原则

这些原则决定要做多少工作，以及何时重新设计。

- [尽量少做（Laziness Protocol）](../../upstream/pstack/skills/principle-laziness-protocol/SKILL.md)。优先考虑删除。用能解决问题的最小改动。
- [先定基础结构（Foundational Thinking）](../../upstream/pstack/skills/principle-foundational-thinking/SKILL.md)。写逻辑前，先选定核心数据结构。
- [从头考虑设计（Redesign from First Principles）](../../upstream/pstack/skills/principle-redesign-from-first-principles/SKILL.md)。假设项目第一天就有这项新需求，按这个前提重新设计。
- [质疑前提（Attack the Premise）](../../upstream/pstack/skills/principle-attack-the-premise/SKILL.md)。如果两次或更多次修复都失败了，写下它们共同的前提。下次动手前，直接检验这个前提。
- [先减后加（Subtract Before You Add）](../../upstream/pstack/skills/principle-subtract-before-you-add/SKILL.md)。先移除不再需要的部分，再新增功能。
- [减轻阅读负担（Minimize Reader Load）](../../upstream/pstack/skills/principle-minimize-reader-load/SKILL.md)。减少读者需要同时记住的层次和隐含状态。
- [按目标设计重写（Outcome-Oriented Execution）](../../upstream/pstack/skills/principle-outcome-oriented-execution/SKILL.md)。重写时让实现接近目标设计，不保留只为过渡而设的兼容状态。
- [体验优先（Experience First）](../../upstream/pstack/skills/principle-experience-first/SKILL.md)。如果用户得到的结果和实现的便利性冲突，优先考虑用户。
- [比较设计方案（Exhaust the Design Space）](../../upstream/pstack/skills/principle-exhaust-the-design-space/SKILL.md)。没有先例时，做两三个不同的原型来比较。
- [把重复操作做成工具（Build the Lever）](../../upstream/pstack/skills/principle-build-the-lever/SKILL.md)。用脚本执行或验证任务，让评审者能重跑。代理反复手动做同一件事时，让它编写缺少的工具或技能。每次做法都一样的步骤交给脚本，需要判断的步骤留给代理。

### 架构原则

这些原则决定在哪里管理状态、校验数据和处理兼容性。

- [建立领域模型（Model the Domain）](../../upstream/pstack/skills/principle-model-the-domain/SKILL.md)。用一个结构表达重复出现的规则，避免到处写条件判断。
- [在边界校验（Boundary Discipline）](../../upstream/pstack/skills/principle-boundary-discipline/SKILL.md)。在系统边界校验输入，内部依赖已经校验过的类型。
- [用类型限制状态（Type System Discipline）](../../upstream/pstack/skills/principle-type-system-discipline/SKILL.md)。设计类型，让代码无法表示非法状态。
- [让操作幂等（Make Operations Idempotent）](../../upstream/pstack/skills/principle-make-operations-idempotent/SKILL.md)。重试同一操作，最终状态不变。
- [迁移调用方后删除旧 API（Migrate Callers Then Delete Legacy APIs）](../../upstream/pstack/skills/principle-migrate-callers-then-delete-legacy-apis/SKILL.md)。在同一批改动中完成迁移和删除。
- [先分离共享状态，再考虑串行化（Separate Before Serializing Shared State）](../../upstream/pstack/skills/principle-separate-before-serializing-shared-state/SKILL.md)。先尝试消除共享，再考虑增加协调机制。

### 验证原则

这些原则说明哪些结果可以作为证据。

- [证明它能用（Prove It Works）](../../upstream/pstack/skills/principle-prove-it-works/SKILL.md)。直接验证实际产物，不用间接指标代替。
- [修复根因（Fix Root Causes）](../../upstream/pstack/skills/principle-fix-root-causes/SKILL.md)。先复现问题并追查原因，再改代码。
- [分步验证（Sequence Work into Verifiable Units）](../../upstream/pstack/skills/principle-sequence-verifiable-units/SKILL.md)。把工作拆小。每完成一步，先检查结果，再开始下一步。
- [测试行为而非实现（Test Behavior, Not Implementation）](../../upstream/pstack/skills/principle-test-behavior-not-implementation/SKILL.md)。断言调用方能观察到的行为。行为出错时测试应失败，只改内部实现时测试应通过。
- [解释测量值（Explain the Number）](../../upstream/pstack/skills/principle-explain-the-number/SKILL.md)。采信或公布数字前，说明哪些因素限制了结果，排除测错对象的可能。[`/pstack:benchmark-checklist`](../../upstream/pstack/skills/benchmark-checklist/SKILL.md) 要求用实际运行结果回答七个问题。

### 委派原则

这两条原则适用于并行工作。

- [保留上下文空间（Guard the Context Window）](../../upstream/pstack/skills/principle-guard-the-context-window/SKILL.md)。把大批量阅读交给子代理，主对话只保留调查结果。
- [不因等待答复而停工（Never Block on the Human）](../../upstream/pstack/skills/principle-never-block-on-the-human/SKILL.md)。先做已获授权且可撤销的工作，再展示结果。推送、创建 PR 和合并仍须[逐项授权](../../SECURITY.md)。

### 让经验变成可执行的规则

- [把经验写进项目结构（Encode Lessons in Structure）](../../upstream/pstack/skills/principle-encode-lessons-in-structure/SKILL.md)。同一条建议说过两次，就把它写成静态检查规则、自动检查或脚本。[下一章](09-make-it-yours.md)介绍如何用 `/pstack:correct` 在整个仓库应用这条原则。

不用背下这份清单。下次发现代理做法不妥时，回来查找对应的原则名称。

[指南目录](README.md) · [下一章：定制工作方式](09-make-it-yours.md) · [上游原文](../../upstream/pstack/docs/guide/08-principles.md)
