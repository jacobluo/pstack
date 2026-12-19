# 从 Cursor 快照构建两个插件

上游负责技能、工作流和角色语义。本仓库只维护客户端差异与中文展示文案。两端的插件都从同一份锁定的英文原文生成。查看[逐项移植审计](skill-portability.md)可核对每个入口是否改写。

## 构建边界

1. 同步器读取官方主分支的 Git 树和上游生成器标识，只导出 pstack 普通文件。`upstream.lock.json` 锁定提交、目录树、版本、摘要和来源。构建前验证摘要，验收时另核对 Git 树。
2. `scripts/catalog.mjs` 从原始文件读取 frontmatter、调用策略和翻译指纹。`scripts/build.mjs` 在临时目录复制快照内容，生成两份原生市场清单和插件。`scripts/adapt.mjs` 处理角色、辅助脚本和安装说明。`scripts/port.mjs` 只在相关文件中替换宿主操作。两端均保留技能原始 frontmatter，命令前缀只转换正文中的调用示例。
3. `scripts/audit.mjs` 扫描两端技能、参考文件、工作流和角色中的已知 Cursor 操作，遇到未映射指令停止构建。`no-prose` 枚举的 Cursor 文件属于审计对象。出现新工具、改名、模板覆盖区变化时仍须对照上游差异人工检查。审计表比较完整入口字节，附属文件独立检查。
4. 两端成功生成后，构建器只回写内容或可执行位有变化的文件，清理两个插件树中消失的产物。`scripts/validate.mjs` 另起空目录全量重建，比对文件集合、内容、执行位、链接、触发开关和审计表。这样可以发现陈旧文件和手改的产物。
5. `.agents/plugins` 和 `.claude-plugin` 继续发布同一标识 `pstack@pstack-plugins`，分别安装 `plugins/codex/pstack` 和 `plugins/claude-code/pstack`。以快照中的 `plugin.json` 版本为准。同步按锁定版本生成候选，构建和发布校验根包与上游是否同版。上游未升版时用快照树区分内容，发布标签保持不变。

### 新增技能的自动适配范围

构建器按正文识别两类操作，适用于 `SKILL.md`、参考文档和 Playbook。第一类是与 `how` 格式一致的只读委派。Codex 使用 `spawn_agent` 并在任务说明中要求只读，Claude Code 使用 `Agent` 的 `Explore` 角色。第二类是独立指令 `` Run `/why` ``。目标必须存在于本次快照的技能清单中，生成的命令分别为 `$pstack:why` 和 `/pstack:why`。已有工作流中直接读取相邻技能文件的步骤保持不变。

这两类规则跳过围栏代码块、缩进代码和明确列举的审计对象。遇到已识别但无法转换的操作，例如委派附带额外模型参数或调用目标已删除，构建会报告文件和行号，并在写回插件前停止。审计表的「原样」只表示入口文件未变，附属文档命中的规则另列在同一行。未识别的新语法仍需人工审查。

## 构建期与运行期分工

| 范围 | 构建时已确定 | 使用时才知道 |
|---|---|---|
| 入口 | Codex 使用 `$pstack:名称` 和 `agents/openai.yaml`，Claude Code 使用 `/pstack:名称` 和上游调用开关。只有 setup-pstack 允许隐式调用 | 当前客户端是否暴露所需工具 |
| 角色 | 保留两个 Markdown 角色，去掉 Cursor 专有模型和后台字段。Codex 另生成含角色正文的 TOML，Claude Code 直接使用插件内命名代理 | Codex 可选注册，未注册时向代理提供角色文件绝对路径。只读要求依赖宿主权限 |
| 模型 | setup-pstack、poteto-mode、arena 和 swarm 直接使用[宿主专属配置](configuration.md)。保留角色、预算、评审人数和两项可选验证流程 | 可用模型、强度和供应商。无法确保异厂商时须披露，不能将同模型多代理计为异厂商评审 |
| 会话与清理 | 仅相关入口、eval、session-pickup、worktree-cleanup 引用包内脚本。`docs/harness/` 仅存辅助程序，无通用前置阅读 | 按客户端和工作区筛选会话。活动状态无法确认时保留工作树 |
| 外部能力 | swarm 指定独立工作树，帮助和工作流区分安装命令、工具和可用性 | 工作树共享主机。没有持久唤醒、云代理或 Cursor Automations 时，说明相应限制。make-bot-ui 不能配置原生唤醒或收集密钥 |

主入口保留上游的工作流路由和 worker 启动约定。推送、建 PR、合并按[权限约定](../SECURITY.md)分别授权。保留的上游指南用于说明设计背景，客户端操作以构建后的技能为准。

## 插件之外的技能

上游 0.15.51 的 `skills/` 有 60 个插件入口。[Benny](../upstream/pstack/automations/benny/) 目录还包含下列自动化内部技能。根据[范围约定](../SPEC.md)，只在原始快照保留它们，两端都不注册。

| 内部技能 | 无法直接移植的前提 |
|---|---|
| `setup-benny` | 需要 Cursor 项目配置与两个已启用的自动化例程 |
| `triage-issue-reports` | 需要 Benny 的 Slack 线程事件、项目路由及工单查重和创建权限 |
| `reproduce-and-fix-issues` | 依赖上一步的工单上下文、应用控制配置和自动化执行环境 |

## 同步与验证

技能和工作流的中文索引按原文及显式引用的摘要复核。[中文指南](guide/README.md)按上游 Markdown 文件逐章复核。[场景实战](scenarios/README.md)由本项目独立维护。构建会列出待复核项，不覆盖中文正文。详见[增量同步](upstream-sync.md)。

运行 `node scripts/verify.mjs` 检查来源、双端产物和安装。运行 `node scripts/smoke.mjs runtime` 可在隔离配置中复测真实客户端传给本地模拟模型的内容。该测试检查技能展开、参数传递、Codex 角色发现和 Claude Code 角色指令加载，无法评价模型是否遵循工作流。
