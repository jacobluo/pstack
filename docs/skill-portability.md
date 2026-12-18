# 技能移植审计

按两端实际 SKILL.md 与锁定快照逐字比较，包括前置元数据。原样表示没有改写，运行仍需相应项目工具。附属工作流、角色与能力边界见[架构](architecture.md)。

| 技能 | Codex | Claude Code | 转换依据或运行限制 |
|---|---|---|---|
| `architect` | 原样 | 原样 | 无平台专用操作 |
| `arena` | 转换 | 转换 | 并行委派和模型表。无异厂商模型时不能交叉评判 |
| `automate-me` | 转换 | 转换 | 工作区会话、提问、技能写入路径和调用开关 |
| `benchmark-checklist` | 原样 | 原样 | 无平台专用操作 |
| `blast-radius` | 原样 | 原样 | 无平台专用操作 |
| `bro` | 原样 | 原样 | 无平台专用操作 |
| `correct` | 原样 | 原样 | 无平台专用操作 |
| `create-formal-verification-skill` | 转换 | 转换 | 状态图和维护命令 |
| `create-verification-skill` | 转换 | 转换 | 项目技能路径和维护命令 |
| `figure-it-out` | 原样 | 原样 | 涉及通用委派与工具调用 |
| `how` | 转换 | 转换 | 只读调查。Codex 的只读指令仍受沙箱权限约束 |
| `in-your-own-words` | 原样 | 原样 | 无平台专用操作 |
| `interrogate` | 转换 | 转换 | 通用子代理，通过 arena 选择评审组。受可用模型限制 |
| `ketchup` | 转换 | 转换 | 技能命令名，图表依赖可用工具 |
| `ketchup-video` | 转换 | 转换 | 技能命令名，视频取决于宿主能力 |
| `maintain-formal-verification-skill` | 转换 | 转换 | 创建命令 |
| `maintain-verification-skill` | 转换 | 转换 | 项目技能路径和创建命令 |
| `make-bot-ui` | 转换 | 转换 | 缺少 Cursor Automations，不能创建唤醒例程 |
| `no-comments` | 转换 | 转换 | 命名评审角色和同包技能。Codex 可传递角色文件 |
| `no-prose` | 原样 | 原样 | Cursor 目录是审计对象，保留原文 |
| `poteto-help` | 转换 | 转换 | 安装、命令和任务入口。没有 Cursor 常驻模式 |
| `poteto-mode` | 转换 | 转换 | 角色、模型表、清单、授权与配套工作流。宿主未提供的跨厂商评审、后台唤醒和云端执行不能保证 |
| `principle-attack-the-premise` | 原样 | 原样 | 无平台专用操作 |
| `principle-boundary-discipline` | 原样 | 原样 | 无平台专用操作 |
| `principle-build-the-lever` | 原样 | 原样 | 无平台专用操作 |
| `principle-encode-lessons-in-structure` | 原样 | 原样 | 无平台专用操作 |
| `principle-exhaust-the-design-space` | 原样 | 原样 | 无平台专用操作 |
| `principle-experience-first` | 原样 | 原样 | 无平台专用操作 |
| `principle-explain-the-number` | 原样 | 原样 | 无平台专用操作 |
| `principle-fix-root-causes` | 原样 | 原样 | 无平台专用操作 |
| `principle-foundational-thinking` | 原样 | 原样 | 无平台专用操作 |
| `principle-guard-the-context-window` | 原样 | 原样 | 无平台专用操作 |
| `principle-laziness-protocol` | 原样 | 原样 | 无平台专用操作 |
| `principle-make-operations-idempotent` | 原样 | 原样 | 无平台专用操作 |
| `principle-migrate-callers-then-delete-legacy-apis` | 原样 | 原样 | 无平台专用操作 |
| `principle-minimize-reader-load` | 原样 | 原样 | 无平台专用操作 |
| `principle-model-the-domain` | 原样 | 原样 | 无平台专用操作 |
| `principle-never-block-on-the-human` | 原样 | 原样 | 无平台专用操作 |
| `principle-outcome-oriented-execution` | 原样 | 原样 | 无平台专用操作 |
| `principle-prove-it-works` | 原样 | 原样 | 无平台专用操作 |
| `principle-redesign-from-first-principles` | 原样 | 原样 | 无平台专用操作 |
| `principle-separate-before-serializing-shared-state` | 原样 | 原样 | 无平台专用操作 |
| `principle-sequence-verifiable-units` | 原样 | 原样 | 无平台专用操作 |
| `principle-subtract-before-you-add` | 原样 | 原样 | 无平台专用操作 |
| `principle-test-behavior-not-implementation` | 原样 | 原样 | 无平台专用操作 |
| `principle-type-system-discipline` | 原样 | 原样 | 无平台专用操作 |
| `recall` | 转换 | 转换 | 本客户端工作区会话。缺失记录无法恢复 |
| `reflect` | 转换 | 转换 | 个人和项目技能副本路径 |
| `reframe` | 原样 | 原样 | 无平台专用操作 |
| `setup-pstack` | 转换 | 转换 | 模型表、预算、提问和可选验证。无法复现 Cursor 模型目录和旧规则迁移 |
| `sharpen` | 原样 | 原样 | 无平台专用操作 |
| `show-me-your-work` | 转换 | 转换 | 工作区证据。缺少会话或异厂商模型时无法完成独立复核 |
| `statechart` | 原样 | 原样 | 渲染需要相应工具 |
| `swarm` | 转换 | 转换 | 并行委派、起点和工作树。工作树不提供云主机隔离 |
| `tdd` | 原样 | 原样 | 无平台专用操作 |
| `teach` | 原样 | 原样 | 依赖 how 的子代理调查与 why 的解释 |
| `technical-writing` | 原样 | 原样 | 无平台专用操作 |
| `typescript-best-practices` | 原样 | 原样 | 无平台专用操作 |
| `unslop` | 原样 | 原样 | 无平台专用操作 |
| `why` | 原样 | 原样 | 无平台专用操作 |
