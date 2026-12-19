# 维护上游同步和发布

[工作流](https://github.com/jacobluo/pstack/actions/workflows/sync.yml) · [同步 PR](https://github.com/jacobluo/pstack/pulls?q=is%3Apr+is%3Aopen+label%3Aupstream-sync) · [故障](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aupstream-failure) · [规格](upstream-sync-spec.md) · [验收清单](https://github.com/jacobluo/pstack/issues/2)

每天北京时间 09:00（UTC 01:00）从 main 运行 sync，GitHub 排队可能延迟。无需开电脑。前提为公开仓库和标准 Ubuntu 托管运行器，候选补丁仅保留一天。工作流只用内置令牌，无翻译服务、模型请求或个人令牌。改用私有仓库、大型运行器或额外存储前重新核对[计费](https://docs.github.com/en/billing/concepts/product-billing/github-actions)。

## 自动合并与发布

默认启用。若要暂停自动合并和自动发布，在 **Settings → Secrets and variables → Actions → Variables** 设置仓库变量 `PSTACK_AUTOMATION=off`。删除该变量即可恢复。暂停期间仍可创建候选 PR、报告问题和手动发布。已启动的任务需要单独取消。

1. 定时或手动 `sync` 更新 `sync/cursor-pstack` 的 PR。只有来源、补丁、权限和九项检查都通过，且改动全部在允许范围内，才会合并。允许范围为上游 README、指南 Markdown 与 PNG 或 JPEG 插图的新增和修改、两个插件清单的纯版本更新，以及已有技能入口和工作流的换行格式调整。权限提示、删除、回退、人工提交和历史快照都转人工审核。
2. 写入任务核对机器人 PR 的来源、标签、基线、提交和候选树。通过 GitHub 合并接口指定提交，不绕过分支保护。不需要开启仓库的原生自动合并选项。若仓库要求人工批准，请按规则审核。
3. 合并后显式调度 **Verify PStack**。人工合并也会触发主分支验证。**PStack Maintenance** 只认当前 `main` 的九项验证，不接受 PR 验证或旧提交。它用 `tag=auto` 和完整 `revision` 调度 **Release PStack**。
4. 新版本提供 `pstack-{codex,claude-code,codebuddy,skills}-vX.Y.Z.zip` 四个独立附件。发布前核对构建摘要，发布后检查附件、源码归档及 Codex 和 Claude Code 的实际安装。CodeBuddy 和独立技能仅验证导出包。已经发布的 `v0.15.51` 不补传附件，完整发布不会重复创建。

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
- 每批候选直接使用锁定的上游版本。即使版本相同也会检查快照，按批次保留记录。兼容性待确认时仅供隔离验收，禁止合并。检查 PR 当前提交的 Verify PStack，若 GitHub 提示则批准运行检查，或对确切分支手动运行 Verify 并核对 HEAD。跳过、取消、待批准和旧提交均不算通过。超出自动合并范围时，由维护者审核后合并。默认市场跟随 `main`。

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

管理员在 **Settings → Actions → General** 保持默认只读，开启允许 Actions 创建和批准 PR 的选项。机器人不代替人工批准。写入任务核对补丁摘要、允许路径、分支和验证证据，仅对 Git 索引应用补丁。合并后调度和巡检任务需要 `actions: write`，工单需要 `issues: write`。维护流程只运行默认分支代码，不检出触发事件中的 PR 代码。详见[权限说明](../SECURITY.md)。

北京时间 15:23 运行独立巡检。也可在 `main` 手动运行 **PStack Maintenance**。超过 48 小时没有定时同步时，巡检创建提醒。若仓库所有 Actions 都被禁用，巡检本身也无法通知。

| 工单 | 恢复方法 |
| --- | --- |
| `needs-human` 同步候选 | 核对 PR 和检查结果。人工接管后先 `resume`，再由维护者审核合并。已有候选不会因为关闭工单而自动合并 |
| `needs-translation` | 按待翻译清单复核。下次同步确认清单为空后关闭，不阻塞功能更新 |
| 主分支验证失败 | 修复后重跑 **Verify PStack**。如果根本没有验证记录，巡检会补发 |
| `release-failure` | 核对确切提交与附件。发布中断可在同一提交续传。若 `verify-published` 失败，自动发布暂停，请在原运行中重跑失败任务并确认通过 |

同类故障更新原工单。关闭 Issue 不是授权，未解决的问题会再次报告。若工作流自身未能创建 Issue，查看 Actions 失败记录。

## 手动发布与回退

1. 确认变更记录首条标题为当前版本，兼容性问题已处理。等待 main 精确提交的 Verify PStack 成功。
2. 打开 [Release PStack](https://github.com/jacobluo/pstack/actions/workflows/release.yml)，点 **Run workflow**，选 main，填带 v 的完整标签。只读阶段重新从远程安装两个市场并核对实际提交、版本和缓存内容。
3. 发布阶段复查验证记录和 main，创建标签与正式发布，逐文件核对 GitHub 归档，再由只读任务复测双端。核对摘要、发布链接与归档 SHA-256。若已发布后检查失败，先确认实际状态，保留标签。同一提交缺 Release 或附件时可续传。已有完整 Release 时重新发起会跳过发布，不代替重跑失败的验证任务。标签冲突、版本回退或同名附件内容不一致时停止。
4. 需回退时，检出历史标签到独立目录，按 README 添加本地市场并重新安装。面向用户的修复应走新 PR 和新版本。不要移动既有标签。

## 本地复验

从干净克隆安装依赖和两个 CLI。运行 `node scripts/verify.mjs`。再运行 `node tests/rehearse.mjs`，在临时 Git 远端和受控 API 中演练连续刷新和接管。运行 `node tests/rehearse.mjs --rollback` 复验撤回、合并和跨版本回滚。运行 `node tests/rehearse.mjs --pin` 核对历史快照批准。演练使用已提交的 HEAD，不连生产仓库。真实模型、桌面界面及正式发版单列验收。
