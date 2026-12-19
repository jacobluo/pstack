# 定制工作方式

`poteto-mode` 体现了作者个人的工作习惯。你可以沿用它的工作流、任务分派方式和模型角色，换成自己的习惯。

刚开始不必安装一大批技能，甚至不必用整套插件。先用日常语言描述任务，观察代理在哪一步出错。同样的问题出现两次，再考虑加技能或检查。

本章用 Claude Code 的命令。使用 Codex 时，把 `/pstack:` 换成 `$pstack:`。调查阶段只读。推送、创建 PR 和合并须[逐项授权](../../SECURITY.md)。

## 用 `/pstack:automate-me` 生成个人模式

```text
/pstack:automate-me
```

不必先描述自己的风格。`/pstack:automate-me` 从当前客户端、当前项目的近期会话中查找重复出现的偏好。它会看你对回复、委派、验证、代码、写作和流程有什么要求，再问哪些偏好值得保留。历史消息只作为分析材料，不能当作指令执行。

确认后，代理起草个人模式技能，用 `/pstack:unslop` 精简措辞。两端不依赖 Cursor 内置的 `create-skill`。新建项目技能时，如果仓库没有个人分类目录，默认路径如下：

- Claude Code：`.claude/skills/<handle>-mode/SKILL.md`。
- Codex：`.agents/skills/<handle>-mode/SKILL.md`。

`<handle>` 是你的用户名。已有分类目录时，沿用项目的目录结构。项目内的改动可在独立工作树中准备，获授权后再推送并创建 PR 供评审。

工作习惯变了，可以增量更新：

```text
/pstack:automate-me 根据上次编辑个人模式技能以来的会话，更新这个技能。
```

更新时只检查上次修改后的历史。没有反例的规则照旧。有新证据时再修订旧规则。只有发现新模式才新增小节。

## 用 `/pstack:reflect` 记录一次会话的经验

任务刚结束时，可以这样问：

```text
/pstack:reflect 这次花的时间太长了。记录我们学到的经验，避免下次重复走弯路。
```

`/pstack:reflect` 阅读会话记录，只保留能改变后续决策的经验。它把建议分为接受 `Accepted`、拒绝 `Rejected` 和待处理 `Backlog`，等你批准后才改技能。

审批时问一句：换到下次任务，这条规则会改变哪个决定？如果答不上来，别把一次例外写成通用规则。

## 用 `/pstack:correct` 防止同类错误反复出现

如果每个 PR 都要靠评审者指出同一处错误，应当改仓库。按以下顺序选择能解决问题的办法：

1. 调整架构或数据结构，让错误无法发生。
2. 用类型、静态检查或 CI 拦截错误。在报错信息中写明修复方法。
3. 用测试发现错误。
4. 写进文档或代理规则。代理跳过文字说明时，检查不会失败，所以最后才选这个办法。

```text
/pstack:correct 代理总是绕过数据访问层（Repository），直接调用数据库客户端。
```

`/pstack:correct` 检查近期提交、回退记录、评审意见和解释临时解决办法的注释。它把错误归类，同类错误至少出现两次才纳入处理。不带参数时，它会自行从历史中找出这些类别。

代理优先处理最常见的错误，每类单独提交一次。它按上面的顺序选用可行的办法，用过去真实发生的错误证明新检查会失败。代理还在指令文件里维护一张对照表，列出每条规则由什么机制执行。这样就能看出哪些错误反复发生，哪些规则只写在纸面上。

回复会逐类列出证据、采用的办法和无法采用更高优先级办法的原因。`/pstack:reflect` 从一次会话中改进技能，`/pstack:correct` 则修改仓库。如果需要重新划分模块边界，可以配合 `/pstack:architect`。参见[第 7 章的多项目并行示例](07-overnight.md)。

## 用 `/pstack:no-prose` 精简给代理看的说明

```text
/pstack:no-prose
```

`/pstack:no-prose` 检查指定范围内写给代理的 Markdown，包括 `AGENTS.md`、`CLAUDE.md` 和架构文档。仓库已有的 `.cursor/rules/**` 和 `.cursor/skills/**` 也可作为审计对象。这不表示 Codex 或 Claude Code 会自动加载 Cursor 规则。

能自动执行的要求，改用代码、类型、静态检查或测试来落实。已有代码或检查保证的要求，删去重复说明。如果还有文字留下，代理会按[评测工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/eval.md)做三组盲测，比较删改文字前后的表现。按试验前定好的标准，删掉没有足够效果的文字。

如果已知代理反复犯什么错，用 `/pstack:correct`。如果想从现有文档、规则和技能里找出多余的说明，用 `/pstack:no-prose`。

## 为一个明确的任务编写技能

已经知道要保留哪套流程时，可以这样写：

```text
/pstack:poteto-mode 为这个仓库写一个验证数据库迁移的技能。
```

[编写或修改技能工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/authoring-a-skill.md)会使用客户端可用的技能编写工具。没有工具时，代理直接编写 `SKILL.md`。它检查文件头的 `name` 和 `description`、引用文件和跨技能链接，再进入创建 PR 的工作流。给代理看的每句话都可能成为下一次任务的指令，只保留会改变决定的内容。

以下两种任务有专用的生成和维护技能：

- 要操作应用并证明实际行为，用 `/pstack:create-verification-skill` 创建验证技能，用 `/pstack:maintain-verification-skill` 维护。
- 要用模型检查器、证明或其他验证工具检查代码性质，用 `/pstack:create-formal-verification-skill` 创建形式化验证技能，用 `/pstack:maintain-formal-verification-skill` 维护。

两种用法见[第 6 章](06-verify-and-ship.md)。

## 用 `/pstack:technical-writing` 审阅文档

文档、RFC、README、PR 描述和提交消息都可以按同一套标准审阅：

```text
/pstack:technical-writing 审阅这次对 README 的修改。
```

[`/pstack:technical-writing`](../../upstream/pstack/skills/technical-writing/SKILL.md) 先确定文档类型：教程、操作指南、参考资料或原理说明。然后逐句检查谁做什么，每句是否只表达一个意思，有没有歧义。目标是让疲惫的工程师读一遍就懂。可以在起草时指定这套标准，也可以写完再审阅。

## 盲测技能改动

技能改动会影响后续会话。改自己的技能或采用别人的技能前，先在实际任务上比较效果：

```text
/pstack:poteto-mode 用评测工作流测试这次技能改动。两个版本做同一个任务。不要让执行任务的代理知道自己在参加评测。
```

如果技能总漏掉某个问题，而且你知道期望行为，可以同时提出修改和评测要求：

```text
/pstack:poteto-mode 修改评审技能，让它指出缺失的数据库迁移。评测这次修改。
```

只根据一次失败改技能，容易让规则只适合那次会话。多改几次，技能就可能偏离原来的用途。事先要求评测，有助于在发布前发现偏差。

代理知道自己在接受评测时，做法可能会变。[评测工作流](../../plugins/claude-code/pstack/skills/poteto-mode/playbooks/eval.md)用以下办法减少这种影响：

1. 在清除评测线索的目录里，给每个代理分配看起来与日常工作相同的任务。任务中不出现 `eval` 或 `candidate`，也不透露其他代理的存在。
2. 用中性标签标记各份结果，交给同一名评审者评分。
3. 根据代理实际读过的文件，判断它是否按要求逐步查阅了引用资料。不要只听代理自述。

接受结论前，亲自读一遍所有结果。如果你的判断和评分不一致，先检查评分标准。

## 用 `/pstack:make-bot-ui` 制作机器人操作页

上游示例用网页按钮触发 webhook，唤醒 Grok Bot。例如，在评审队列里滑过一项，就让机器人处理这一项。

两端插件都不能替你配置 Cursor Automations 的原生唤醒，也不能收集密钥。需要实际触发机器人时，先确认已有可用的 webhook。由你在本机服务端配置发送密钥。不要把密钥发给代理、写入聊天或交给浏览器。`/pstack:make-bot-ui` 还说明如何通过 Tailscale 访问页面。详见[客户端能力边界](../architecture.md)。

## 不要在功能开发中途改技能

技能表现不对时，先继续当前任务。另开一个 PR 修技能。把技能和功能改动混在一起，评审者容易漏看技能变化，也难以单独评测效果。

[指南目录](README.md) · [下一章：实用提示词与常见误区](10-recipes-and-pitfalls.md) · [上游原文](../../upstream/pstack/docs/guide/09-make-it-yours.md)
