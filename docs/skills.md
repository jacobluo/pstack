# 技能索引

Codex 选择 `$pstack:名称`，Claude Code 输入 `/pstack:名称`，再附上表中的示例。仅 setup-pstack 支持自然语言自动匹配。其余 59 项由用户点名或由已启动的工作流读取。操作列列出可能的能力与影响，任何远程写入均受授权约束。

| 名称 | 用途 | 示例 | 所需能力或影响 |
|---|---|---|---|
| `poteto-mode` | 选择并执行适合当前任务的工程流程 | 先复现购物车扣减异常，再修复 | 取决于工作流 |
| `poteto-help` | 从当前任务推荐技能和使用方法 | 怎样定位慢查询 | 读取说明 |
| `setup-pstack` | 设置各角色模型和推理预算 | 预览低预算设置 | 确认后写专属配置 |
| `in-your-own-words` | 复述目标并对齐理解 | 先说说你理解的交付范围 | 对话 |
| `sharpen` | 把模糊提示改成可验证的任务 | 改写“优化首页” | 生成提示词 |
| `reframe` | 从现有证据重新界定问题 | 我想做的工具属于哪类 | 可查资料 |
| `how` | 追踪实现的运行过程 | 登录态如何续期 | 读代码 |
| `why` | 从历史记录还原设计原因 | 为什么去掉重试 | Git 与 PR 记录 |
| `recall` | 从当前项目历史找回工作上下文 | 上周对账做到哪了 | 本机历史，Node |
| `ketchup` | 汇总本次对话的进展与待定项 | 离开期间有什么变化 | 当前对话 |
| `ketchup-video` | 将阶段进展制作成带字幕的短片 | 给评审录一段摘要 | 媒体工具，写文件 |
| `blast-radius` | 用运行证据检查变更影响范围 | 改状态枚举会影响哪些消费者 | 检索与测试 |
| `architect` | 在编码前明确接口和边界 | 设计购物车扣减接口 | 读取约束 |
| `arena` | 比较多份独立方案并整合优点 | 对比两种缓存实现 | 子代理和隔离工作区 |
| `swarm` | 并行分派独立子任务并汇总结果 | 分别检查 API 和测试 | 子代理，可能改文件 |
| `interrogate` | 独立复核差异并复现问题 | 检查本次改动的边界错误 | 子代理和测试 |
| `automate-me` | 从工作习惯提炼个人技能 | 总结常用排障步骤 | 历史，确认后写技能 |
| `make-bot-ui` | 规划带交互控件的机器人界面 | 列出构建状态页需要的事件 | Cursor 专用步骤受限 |
| `reflect` | 把经验转为可复用的改进 | 提取这次发布的教训 | 确认后改指令 |
| `correct` | 找到重复错误的结构性原因 | 防止再次漏写权限条件 | 可能修改代码与测试 |
| `no-prose` | 用自动检查替代冗余说明 | 精简重复的开发约束 | 对照测试，可能改文档 |
| `teach` | 结合实现与历史讲解一个子系统 | 教我理解调度器 | 代码与历史 |
| `tdd` | 先复现失败再交付修复 | 为零库存添加回归测试 | 编辑和测试 |
| `benchmark-checklist` | 审核性能数据和实验口径 | 检查延迟降低三成的结论 | 数据与基准测试 |
| `no-comments` | 检查注释价值并清理多余内容 | 审查新加的注释 | 评审代理和编辑 |
| `typescript-best-practices` | 检查 TypeScript 类型边界 | 消除接口中的隐式 any | 代码与类型检查 |
| `figure-it-out` | 为新任务设计可审计的工作流 | 为数据回填设计验收流程 | 读需求 |
| `show-me-your-work` | 记录可复核的决策依据 | 记录方案和取舍 | 写 TSV |
| `create-verification-skill` | 创建应用行为验证技能 | 自动验证结账路径 | 写技能和运行测试 |
| `maintain-verification-skill` | 校正过时的验证技能 | 更新新版登录验证 | 写技能和运行测试 |
| `create-formal-verification-skill` | 为关键性质创建形式化验证 | 证明状态不会倒退 | 视任务需要 TLC 或 Lean |
| `maintain-formal-verification-skill` | 随实现更新形式化验证 | 适配新状态 | 证明工具与编辑 |
| `statechart` | 绘制事件与状态迁移图 | 画订单状态图 | 输出 Mermaid |
| `unslop` | 精简重复和空泛表达 | 精简发布说明 | 文本编辑 |
| `bro` | 用通俗语言复述上一个回答 | 简单解释刚才的结论 | 对话 |
| `technical-writing` | 按读者任务组织技术文档 | 写部署操作手册 | 文档编辑 |

## 工程原则

原则同样是可直接选择的技能。下面给出只读审查示例。

| 名称 | 用途 | 示例 | 所需能力或影响 |
|---|---|---|---|
| `principle-attack-the-premise` | 检验任务的前提 | 真的需要队列吗 | 读需求 |
| `principle-boundary-discipline` | 核对边界和输入约束 | 谁校验外部输入 | 读代码 |
| `principle-build-the-lever` | 把重复步骤做成可复用工具 | 哪些检查应脚本化 | 读流程 |
| `principle-encode-lessons-in-structure` | 用结构约束防止重复失误 | 能否用类型约束状态 | 读代码 |
| `principle-exhaust-the-design-space` | 系统比较可行设计 | 还有哪些缓存策略 | 读需求 |
| `principle-experience-first` | 从用户体验检查设计 | 失败时用户看到什么 | 读流程 |
| `principle-explain-the-number` | 追溯指标的计算依据 | 这个百分比如何得到 | 读数据 |
| `principle-fix-root-causes` | 定位根因和复发条件 | 重试掩盖了什么 | 读日志 |
| `principle-foundational-thinking` | 从核心数据结构推导方案 | 队列应保存哪些状态 | 读需求 |
| `principle-guard-the-context-window` | 控制输入规模并保留关键上下文 | 哪些日志可以筛选 | 读上下文 |
| `principle-laziness-protocol` | 优先复用或移除多余工作 | 哪些逻辑可以删 | 读代码 |
| `principle-make-operations-idempotent` | 检查重复执行是否安全 | 重试会重复扣款吗 | 读代码 |
| `principle-migrate-callers-then-delete-legacy-apis` | 先迁移调用方再移除旧接口 | 还有谁调用旧入口 | 搜索代码 |
| `principle-minimize-reader-load` | 降低阅读和理解成本 | 哪段描述最难理解 | 读文档 |
| `principle-model-the-domain` | 统一领域概念及表达 | 订单和支付是什么关系 | 读模型 |
| `principle-never-block-on-the-human` | 找出等待确认时可独立完成的工作 | 审核期间能先验证什么 | 读计划 |
| `principle-outcome-oriented-execution` | 按实际结果检查交付 | 用户怎样确认已修复 | 读验收项 |
| `principle-prove-it-works` | 检查运行证据是否充分 | 哪些结论仍是假设 | 读证据 |
| `principle-redesign-from-first-principles` | 从基本约束重建设计 | 从零设计需要哪些接口 | 读需求 |
| `principle-separate-before-serializing-shared-state` | 先隔离共享状态再考虑串行 | 哪些锁可以用隔离替代 | 读并发代码 |
| `principle-sequence-verifiable-units` | 将任务拆成可验证阶段 | 怎样逐步替换存储 | 读计划 |
| `principle-subtract-before-you-add` | 在扩展前检查可删减项 | 新配置能否省掉 | 读设计 |
| `principle-test-behavior-not-implementation` | 从外部行为审查测试 | 测试能经受重构吗 | 读测试 |
| `principle-type-system-discipline` | 用类型约束非法状态 | 这个空值分支合理吗 | 读类型 |
