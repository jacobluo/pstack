# 验证结果并创建 PR

编译通过只能说明代码能编译。按[证明改动有效](../../plugins/claude-code/pstack/skills/principle-prove-it-works/SKILL.md)的原则，代理要先检查实际产物，再报告成功。把验收条件写成代理能执行的检查，才能减少等待人工验证的时间。否则，代理越多，积压的待验改动就越多。

示例使用 Claude Code。使用 Codex 时，将 `/pstack:` 换为 `$pstack:`。

![原型机飞过测试航线，工程师计时，机器人录像并逐项检查。终端显示验证通过，证据已保存。](../../upstream/pstack/docs/guide/images/verification.jpg)

## 在第一条提示里写明完成条件

```text
/pstack:poteto-mode 给这个命令添加 JSON 输出。文本输出逐字节保持不变，JSON 能解析，两种格式都要在示例项目上运行。展示验证证据。
```

代理现在有三项可执行的检查。查看回复里的完整命令和输出。如果某项检查无法运行，结论应写「无法判定」。没有证据时，不要接受「已通过」的结论。

按改动选择检查方式：

- 命令行工具：运行真实命令。
- 界面：启动应用，走一遍改过的操作流程。需要逐像素匹配时，用[视觉一致性工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/visual-parity.md)比对截图和固定的基准图。
- 解析器或迁移程序：重放保存的输入。
- 性能：对比改动前后的性能分析记录。
- 存储：读回刚写入的值。

要求代理留下能直接检查的证据，例如同一测试先失败再通过的记录、改动前后的录像、跟踪记录或截图。如果修复已合并，在 `main` 上重做同一检查。这样即使不重跑整个流程，也能复核结论。

如果改动虽小，却可能影响别处，用 [`/pstack:blast-radius`](../../plugins/claude-code/pstack/skills/blast-radius/SKILL.md) 找出改动安全所依赖的关键条件，再运行代码验证这个条件。

## 核实基准测试结果

缓存已预热、只有一侧用了调试构建，或实际工作发生在计时区间之外，都会造成提速的假象。引用数据或据此决策前，输入：

```text
/pstack:benchmark-checklist 在把导出提速的数据写进 PR 前，先核实测量结果。
```

[`/pstack:benchmark-checklist`](../../plugins/claude-code/pstack/skills/benchmark-checklist/SKILL.md) 要求用运行证据回答七个问题：

1. 什么因素限制了性能？为什么性能不能再翻一倍？
2. 各组都按生产环境的方式调优了吗？
3. 结果是否超出磁盘带宽、CPU 核心数等物理限制？
4. 有没有报错或输出错误的情况？
5. 交替运行各组能否复现结果？中位数和范围是多少？
6. 用户实际等待的端到端流程有变化吗？
7. 要测的工作确实发生在计时区间内吗？

结论分为更快、更慢、没有可测差异、无法判定。报告还会列出运行次数、数值范围和限制因素。如果说不清瓶颈，或有一组未调优，结论就是「无法判定」。

`/pstack:poteto-mode` 的 Perf issue 和 Hillclimb 工作流已包含这些检查。自行测量或对他人的结果存疑时，再手动运行。这些检查落实了[解释测量值](../../plugins/claude-code/pstack/skills/principle-explain-the-number/SKILL.md)的原则。

## 为项目创建验证技能

验证界面需要能用脚本操作应用。如果项目还没有这类工具，运行：

```text
/pstack:create-verification-skill
```

[`/pstack:create-verification-skill`](../../plugins/claude-code/pstack/skills/create-verification-skill/SKILL.md) 先检查仓库，找出用户操作入口、本地启动方式、验证证据和多实例并行条件。它优先复用已有测试工具，否则考虑浏览器和 Chrome DevTools 协议（CDP）、伪终端（PTY）或 HTTP。只有代码回答不了的问题才会交给你。

Claude Code 将项目技能写入 `.claude/skills/verify-<app>/`，Codex 写入 `.agents/skills/verify-<app>/`。技能按 `Launch`、`Doctor`、`Drive`、`Evidence` 和 `Cleanup` 说明如何启动、检查环境、操作应用、取证和清理。如果附带脚本，`Helpers` 会说明用法。

`features/` 下的功能清单记录每项功能及其通过标准。[功能清单示例](../../plugins/claude-code/pstack/skills/create-verification-skill/references/feature-map-example/)包含 README 索引。每项功能各用一个文件，包含四个规定的二级标题。

交付前，生成器会启动应用、检查环境、操作一项功能、收集证据并清理环境。最后还要确认清理后证据仍在。任何一步失败，都不要使用生成的技能。

验证通过后，项目里的代理就能按同一套步骤操作应用。把示例中的 `<app>` 换成实际应用名。项目技能不带 `pstack:` 前缀。Codex 用 `$verify-<app>`，Claude Code 用 `/verify-<app>`。

```text
/pstack:poteto-mode 实现批量归档。用 /verify-<app> 验证改动，提供录像和截图。
```

```text
/pstack:poteto-mode 用 /verify-<app> 复现这个问题。如果在 main 上也能复现，就修复它，并提供录像。
```

用 [`/pstack:swarm`](../../plugins/claude-code/pstack/skills/swarm/SKILL.md) 按功能清单分配全量验证，再汇总结果。多个验证代理也可以扩大性能测试的样本量，或在合并 PR 前对应用做模糊测试，查找回归。

把验证技能提交到项目仓库，供团队复用。如果代理总在写临时脚本操作应用，按[构建可复用工具](../../plugins/claude-code/pstack/skills/principle-build-the-lever/SKILL.md)的原则，做一个供验证技能调用的小型命令行工具。这样能减少重复生成脚本的开销，也便于复现。设计时注意以下几点：

- 提供少量可组合的命令，每个命令完成一项实际任务。
- 为破坏性操作提供 `--dry-run`。
- 按子命令逐层展示功能。
- 在错误信息里说明下一步该怎么做。
- 提供详尽的 `--help`。
- 支持 JSON 等机器可读的输出格式。

准备固定的初始数据和测试用户。用一条命令启动开发环境，让每次运行的初始条件一致。

## 检查验证技能是否仍符合应用行为

应用更新后，功能清单可能过时。至少每天检查一次。如果宿主提供已授权的定时任务，可以安排定期执行。插件不提供 Cursor Automations。

```text
/pstack:maintain-verification-skill
```

[`/pstack:maintain-verification-skill`](../../plugins/claude-code/pstack/skills/maintain-verification-skill/SKILL.md) 为每项功能分配一个只读代理，并行核对源码。随后在真实应用里逐项操作。最终只报告一种结果：

- `clean`：已覆盖全部功能，无需修改。
- `changed`：已验证修正内容。改动仅限验证技能目录，取得推送和创建 PR 的授权后集中提交一个 PR。
- `blocked`：列出阻塞原因。

维护技能不改产品代码。如果实测发现产品回归，代理会报告回归，不会改文档来掩盖问题。

## 用形式化验证检查一项性质

实际操作只能验证走过的路径。两次重试重叠、写入中途锁过期、状态变更乱序到达，都很难靠普通测试覆盖。如果出错代价高，运行：

```text
/pstack:create-formal-verification-skill
```

[`/pstack:create-formal-verification-skill`](../../plugins/claude-code/pstack/skills/create-formal-verification-skill/SKILL.md) 从代码中寻找必须成立的性质。它优先选择一旦违反就会损害用户、常规测试又难以覆盖的性质。也可以指定范围或缺陷：

```text
/pstack:create-formal-verification-skill 检查任务租约和重试逻辑。同一个任务绝不能同时运行两次。
```

代理按问题选择工具，并解释理由：

- 事件能否以错误顺序发生？用模型检查器检查简化的设计模型。无论实现语言是什么，默认使用 TLA+。
- 对所有输入，代码行为是否正确？优先使用能直接检查该语言源码的验证器。没有合适的验证器时，代理会说明限制，生成输入测试真实代码，不另写函数模型代替实现。
- 性质是否必须在任意规模下都成立？这可能需要数学证明。

每次验证一项性质。代理会在临时副本里故意破坏这项性质，确认检查能发现错误。如果当前代码已经违反性质，代理会用代码中的名称列出一段简短的反例步骤。它不会放宽性质来换取通过，也不会擅自修改产品代码。

生成的项目技能说明哪些改动需要重新验证、如何用一条命令运行检查，以及如何区分产品缺陷和建模错误。交付前，代理要按技能步骤检出临时改动引入的错误。交付报告列出性质、工具、验证边界、发现和未覆盖范围。通过只对所检查的模型或边界有效，不代表整个系统正确。

技能还会记录每项检查覆盖的代码及最后核对过的提交。合并或重构后，旧模型可能仍能通过，却已不符合代码。此时运行 [`/pstack:maintain-formal-verification-skill`](../../plugins/claude-code/pstack/skills/maintain-formal-verification-skill/SKILL.md)。代理根据代码更新验证内容，重新运行检查，逐项确认检查仍能发现错误，并区分验证内容过时和实际代码缺陷。

## 用状态图说明用户看到的行为

给产品经理或设计师看反例时，用他们熟悉的操作和界面状态描述问题：

```text
/pstack:statechart 用户离线编辑笔记时会看到什么？
```

[`/pstack:statechart`](../../plugins/claude-code/pstack/skills/statechart/SKILL.md) 从受检的 TLA+ 模型生成 Mermaid 状态图。像「离线时绝不能显示已同步」这样的规则会成为不变量。图中标出违反规则的状态，报告用用户能理解的语言给出到达这些状态的最短路径。交付前，代理会在真实代码中逐条复现，避免把建模错误当作产品缺陷。

如果输入是 Lean 4 证明，技能还能生成引理依赖流程图和证明树，标出未证明的部分、失败步骤、原生代码和自定义公理。

## 创建 PR

按[权限约定](../../SECURITY.md)，推送、创建 PR 和合并需要逐项授权。同一范围内已授权的操作无需反复确认。强推、生产部署和删除数据要单独核实。

```text
/pstack:poteto-mode 把本次改动拆成有序的小提交。允许推送当前分支并创建 PR。把验证证据写进描述，不要合并。
```

[创建 PR 工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/opening-a-pr.md)在独立工作树里通过变基整理提交，清理差异，写一份一分钟内能读完的说明，再创建可供评审的 PR。后续改动如果依赖当前 PR，就另开一个以它为基础的 PR，避免分支持续膨胀。

## 用 Babysit 跟进 PR，直到可以合并

检查失败、评审意见和主干更新都可能阻塞 PR。用 [Babysit 工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/babysit.md) 持续跟进：

```text
/pstack:poteto-mode 持续跟进这个 PR，解决阻塞问题，直到检查通过。不要合并。
```

Babysit 使用随附的 GitHub 监视器，或在可用时使用 Origin CLI。它先检查冲突，再处理评审讨论，最后检查持续集成（CI）。它不会变基或强推。遇到冲突或基线过旧时，会指出哪个分支需要变基。

无论意见来自人还是机器人，代理都会核实。属实就修复，误报就在讨论串里给出反证。如果只想查状态，输入下面的提示。代理只查一次，不启动持续监视：

```text
/pstack:poteto-mode 看一下 PR 123。还有哪些问题没解决？
```

即使所有检查都通过，Babysit 也只跟进到可合并状态，不执行合并。

## 用 Shipping 依次合并有依赖关系的 PR

检查通过不代表改动可以安全合并。确认要合并的范围后，再明确授权：

```text
/pstack:poteto-mode 允许合并当前这组有依赖关系的 PR。从底层开始，只合并连续通过独立验证的 PR。
```

[Shipping 工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/shipping.md)在启动任何合并操作前，为每个 PR 分配一个没写过这次改动的新代理，独立实测行为。随后默认通过 GitHub 逐个合并，也可以在 Origin CLI 可用时使用它。

遇到第一个未通过验证的 PR，工作流会停止合并并报告该 PR。即使上层 PR 已通过验证，也要等待。否则合并上层 PR 时，会把未验证的改动一起带入主干。

[指南目录](README.md) · [下一章：安排夜间任务](07-overnight.md) · [上游原文](../../upstream/pstack/docs/guide/06-verify-and-ship.md)
