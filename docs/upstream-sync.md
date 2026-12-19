# 维护上游同步和发布

[工作流](https://github.com/jacobluo/pstack/actions/workflows/sync.yml) · [同步 PR](https://github.com/jacobluo/pstack/pulls?q=is%3Apr+is%3Aopen+label%3Aupstream-sync) · [故障](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aupstream-failure) · [规格](upstream-sync-spec.md) · [验收清单](https://github.com/jacobluo/pstack/issues/2)

每天北京时间 09:00（UTC 01:00）从 main 运行 sync，GitHub 排队可能延迟。无需开电脑。前提为公开仓库和标准 Ubuntu 托管运行器，候选补丁仅保留一天。工作流只用内置令牌，无翻译服务、模型请求或个人令牌。改用私有仓库、大型运行器或额外存储前重新核对[计费](https://docs.github.com/en/billing/concepts/product-billing/github-actions)。

## 日常操作

1. 在 Actions 打开 **Sync Cursor PStack**，点 **Run workflow**，分支选 main。
2. 按下表选模式。留空的参数不用填。
3. 点开运行摘要核对 main、快照树、同步分支 HEAD 和动作。没有 PR 时筛选列表为空。绿灯可能是 clean 无变化、current 已有候选、skip 已拒绝、pause 人工接管。只有 write 成功且有对应 PR 才表示已经提议。risk 需检查独立的已发布版本风险工单。

| 模式 | 输入和结果 |
|---|---|
| check | 比较上游，不生成或改动远端。复制快照树 SHA 和分支 HEAD 供后续操作 |
| dry-run | 在临时目录生成候选，逐项检查来源、生成、清单、链接、权限、类型、测试和两个客户端的安装生命周期。无远端写入 |
| sync | 新内容验证后创建或刷新 sync/cursor-pstack 上的一条 PR。没有变化时跳过推送 |
| retry | snapshot 填 check 给出的完整快照树 SHA。可重试当前快照，包括曾被人工关闭的更新。旧快照填 `快照树SHA@上游提交SHA`，两项均使用完整 40 位值。必须能证明该提交属于官方 main 历史。历史候选会固定提交，resume 沿用同一快照。常规候选若在批准前漂移，先不填版本号恢复并复审。暂停与验收仍有效 |
| resume | 先核对差异，expected 填当前同步分支的完整提交 SHA。确认删除、改名或回滚的兼容性时，version 填本次候选的上游版本，如 0.15.51。须重新验收 |

## 审核、补译和恢复

- 查看机器人评论中的来源、版本、候选树、检查和权限风险。审阅实际差异，特别是自动触发、角色工具、脚本、隐私、远程写入和许可证。关键词只提供线索。缺译允许进入审核，未知工具和不兼容结构需要先移植。只有 setup-pstack 可以隐式触发。
- 构建从锁定原文生成双端文件，不对已移植版本再次替换。查看[逐项审计](skill-portability.md)和同步 PR 中的 references 差异。未映射的 Cursor 操作需先修正构建规则并补回归测试。
- 翻译指纹包含去掉名称行的入口原文、直接链接的本地文件及行内标注的相对资源路径，如 `<path>/worker.md`、`../references/bugbot-triage.md`。依赖按相对入口的位置记录，纯目录改名可复用。目录示例按整个目录计算。每个工作流单独跟踪，未显式引用的口头依赖需在审查时核对。引用内容变化只将使用者送入复核，不覆盖已有标签。唯一且同指纹的改名可沿用旧译文。
- [待翻译清单](translation-queue.md) 由构建生成。在同步分支上编辑 `adapters/zh.json` 的 skills 或 playbooks 项，填写 label、example、impact。缺失条目可先只填 label。原文变动后核对内容，再用下方命令取得 source，表示已复核。可用本机已授权的 Codex 辅助，禁止提交会话或凭据。
- 在本地运行 `npm ci --ignore-scripts`、`npm run build` 和 `npm run validate`，检查译文、注册模板及索引。人工接管流程只提交翻译源和 CHANGELOG 自动区之外的说明，交给 resume 重建产物。单独补译的普通开发 PR 则应提交全部生成结果。
- 人工提交或加 sync-paused 会暂停机器人，移除标签不能替代 resume。对比评论中的机器人提交与当前 HEAD。仅在确认内容后恢复。其他人工改动、两边同时修改、未知分支来源或记录缺失时，保留分支，先人工协调并通过普通 PR 保存需要的改动。不要强推。重新检查基线后再决定是否关闭原候选。人工关闭的快照不会每天重提。
- 每批候选直接使用锁定的上游版本。即使版本相同也会检查快照，按批次保留记录。兼容性待确认时仅供隔离验收，禁止合并。检查 PR 当前提交的 Verify PStack，若 GitHub 提示则批准运行检查，或对确切分支手动运行 Verify 并核对 HEAD。跳过、取消、待批准和旧提交均不算通过。需要人工合并，合并后默认市场即可获取更新。

```bash
node --input-type=module -e 'import { inventory } from "./scripts/catalog.mjs"; console.log(inventory().skills["poteto-help"].source)'
```

## 复核中文指南

构建按文件比较 `upstream/pstack/docs/guide/` 中的 Markdown 原文和 `adapters/zh.json` 的 `guide` 记录。新增、变动和移除的页面会出现在[待翻译清单](translation-queue.md)。改名按移除旧页和新增页面处理。图片直接引用快照，图片内容不计入章节指纹。

1. 在普通开发分支中对照原文，更新 `docs/guide/` 下的同名页面。保留两端的命令前缀和权限限制。调整章节时，同步检查目录、上下章、插图和[场景实战](scenarios/README.md)中的链接。
2. 只对已复核的页面更新 `adapters/zh.json` 中 `guide` 下的对应值。以下命令读取第 3 章的当前指纹。若上游已移除原文，先处理旧页面和链接，再删除对应记录。

   ```bash
   node --input-type=module -e 'import { guideSources } from "./scripts/catalog.mjs"; console.log(guideSources()["03-understand.md"])'
   ```

3. 运行 `npm run build` 和 `npm run validate`。确认清单中只移除了已复核的条目。通过普通 PR 提交中文正文、复核记录和生成结果。同步机器人不修改中文指南或场景实战。

## 同版更新

上游未升版时仍可通过同步 PR 更新 main。已发布标签只指向原提交，后续同版修复随下一个上游新版本发布。核对内容时同时查看提交和 `upstream.lock.json` 的 tree。

若客户端保留了同版缓存，先刷新市场。使用本地目录作为市场时，先把仓库更新到目标提交。以下为隔离配置下的实测方法。

- Codex CLI 0.144.5 在本地市场重新运行 `codex plugin add pstack@pstack-plugins` 即可刷新内容。Git 市场可先运行 `codex plugin marketplace upgrade pstack-plugins`。
- Claude Code 2.1.199 在本地市场执行 update 后仍有旧文件。确认已保存自定义改动后，依次运行 `claude plugin uninstall pstack@pstack-plugins` 和 `claude plugin install pstack@pstack-plugins`，然后重开会话。

## 故障处理

检查运行摘要和日志。临时网络错误最多再试 3 次，测试或权限错误直接处理。查看 upstream-failure 工单，修复后运行 sync。暂停、跳过和只读预演不关闭故障。若无法写入工单，检查 issues: write。若分支已推送但 PR 创建失败，核实机器人提交记录，再运行 sync。提交来源不明时先人工核对。上游回撤到历史快照时，未合并的纯机器人候选可缩减或关闭，已合并内容需人工审查回滚。已发布内容的风险工单需人工处理，保留所有原标签。

管理员在 Settings → Actions → General 保持默认只读，开启允许 Actions 创建和批准 PR 的选项。开关影响全仓库，工作流不批准也不合并。Verify 和同步检查只读。同步写入任务仅获内容和 PR 写权限，核对证据、补丁哈希、允许路径、文件类型和分支预期提交，只对 Git 索引应用补丁。故障任务独立获得 Issue 写权限。变更生成器、脚本或授权规则时，先单独评审适配代码，再更新快照。详细范围见[权限说明](../SECURITY.md)。

## 手动发布与回退

1. 确认变更记录首条标题为当前版本，兼容性问题已处理。等待 main 精确提交的 Verify PStack 成功。
2. 打开 [Release PStack](https://github.com/jacobluo/pstack/actions/workflows/release.yml)，点 **Run workflow**，选 main，填带 v 的完整标签。只读阶段重新从远程安装两个市场并核对实际提交、版本和缓存内容。
3. 发布阶段复查验证记录和 main，创建标签与正式发布，逐文件核对 GitHub 归档，再由只读任务复测双端。核对摘要、发布链接与归档 SHA-256。若已发布后检查失败，先确认实际状态，保留标签。相同提交重跑会复验，缺 Release 时补齐。同名异提交会停止。
4. 需回退时，检出历史标签到独立目录，按 README 添加本地市场并重新安装。面向用户的修复应走新 PR 和新版本。不要移动既有标签。

## 本地复验

从干净克隆安装依赖和两个 CLI。运行 `node scripts/verify.mjs`。再运行 `node tests/rehearse.mjs`，在临时 Git 远端和受控 API 中演练连续刷新和接管。运行 `node tests/rehearse.mjs --rollback` 复验撤回、合并和跨版本回滚。运行 `node tests/rehearse.mjs --pin` 核对历史快照批准。演练使用已提交的 HEAD，不连生产仓库。真实模型、桌面界面及正式发版单列验收。
