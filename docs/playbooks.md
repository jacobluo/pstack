# 22 个工作流

通过 poteto-mode 使用，工作流不是独立命令。授权规则同样适用于自动化流程。

| 标识 | 用途 | 示例 | 所需能力或影响 |
|---|---|---|---|
| `investigation` | 只读调查 | 找到请求慢的原因 | 搜索源码 |
| `bug-fix` | 复现并修复 | 修复空列表崩溃 | 修改与测试 |
| `perf-issue` | 对比性能基线 | 降低查询耗时 | 基准与修改 |
| `hillclimb` | 多轮优化单个指标 | 逐步压缩包体 | 多轮测试和本地提交 |
| `runtime-forensics` | 查找运行时异常 | 定位内存增长 | 运行与采样 |
| `trace-forensics` | 分析已有采样 | 分析 CPU profile | 读取采样 |
| `feature` | 开发新能力 | 增加批量导出 | 修改与测试 |
| `refactoring` | 保持外部行为重构 | 拆分过长模块 | 修改与回归 |
| `prototype` | 用原型验证取舍 | 对比两种交互 | 临时文件 |
| `visual-parity` | 对齐界面 | 对照设计稿校准间距 | 截图与编辑 |
| `authoring-a-skill` | 编写技能 | 为项目创建验证技能 | 写技能 |
| `eval` | 比较代理行为 | 对提示词做盲测 | 多次模型调用 |
| `babysit` | 跟进评审与 CI | 跟踪当前 PR | 读 PR，可选 Bun 监控，推送另授权 |
| `shipping` | 独立验证后交付 | 验证可合并的 PR | 合并须授权 |
| `autonomous-run` | 连续推进长任务 | 执行迁移计划至本地验收 | 多阶段执行 |
| `autopilot-full` | 并行处理独立 PR | 分别验证三个修复 | 子代理，合并须授权 |
| `autopilot-stack` | 准备依赖 PR 供审核 | 拆分有依赖的变更 | 推送与建 PR 须授权 |
| `session-pickup` | 恢复任务 | 继续上次的测试 | 当前项目历史 |
| `pause-safely` | 暂停并记录现场 | 记录进度后暂停 | 本地记录 |
| `multi-phase-plan` | 规划多阶段工作 | 拆解数据库迁移 | 生成计划 |
| `worktree-cleanup` | 审核工作目录占用 | 列出可清理的目录 | Git，逐项确认删除 |
| `opening-a-pr` | 准备并提交评审 | 为当前变更开 PR | Git 和 gh，须明确授权 |
