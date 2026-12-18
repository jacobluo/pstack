# 上游更新

每天北京时间 09:00（UTC 01:00）或在 Actions 手动执行 Check Cursor pstack。GitHub 排队会影响实际启动时间。只从 main 运行，串行处理并复用 sync/cursor-pstack 分支和同一个开放 PR。

本地复核在干净、独立的工作区进行。

```bash
npm ci --ignore-scripts
node scripts/sync-upstream.mjs
npm run build
npm run validate
npm run typecheck
npm test
git diff --stat
```

同步忽略无关目录的变化。生成器标识变更时先人工比较上游生成器，移植适配和测试后更新锁文件。新增技能或工作流需要补齐中文索引，复核数量、触发条件、权限和引用。PR 摘要列出增删、重命名、修改及权限、模型、历史相关差异的文件数。行为统计采用关键词筛选，仍需人工读差异。校验失败时保留已有分支并尝试在现有 PR 标记失败，不发布失败的补丁。

检查任务无仓库写权限。通过后另一个任务只向索引应用受限路径的补丁，不运行补丁内的代码。该任务需要内容写入及创建 PR 权限。如果仓库禁止 Actions 创建 PR，由管理员决定是否开启该选项，或为专用自动化身份配置限本仓库的 PSTACK_SYNC_TOKEN。未获授权时保持失败并人工检查分支。不要在检查任务中使用该凭据。

合并前复核提交来源、角色及动作权限、许可证、包内容差异，更新 package.json 和锁文件的本地版本、重新生成并记录 CHANGELOG。默认工作流令牌创建的 PR 可能不会触发额外 CI，合并前核实具体提交的验证结果。禁止自动合并或自动发版。
