# PStack · 社区适配

插件标识为 `pstack@pstack-plugins`。配置可选，默认继承当前客户端的原生模型设置。

| 客户端 | 添加远程市场并安装 | 调查示例 |
|---|---|---|
| Codex CLI | `codex plugin marketplace add jacobluo/pstack`，然后 `codex plugin add pstack@pstack-plugins` | `$pstack:poteto-mode 只读调查这个测试失败的原因` |
| Claude Code | `/plugin marketplace add jacobluo/pstack`，然后 `/plugin install pstack@pstack-plugins` | `/pstack:poteto-mode 只读调查这个测试失败的原因` |

使用本地副本时将仓库标识换成完整市场根目录。每次新任务显式选择入口。需要帮助时选择 poteto-help，调整角色时选择 setup-pstack。

上游指南中的 Cursor 专用指令、模型和权限以本包的平台适配表为准。授权推送、开 PR 和合并时分别指定操作和目标。

[中文技能索引](https://github.com/jacobluo/pstack/blob/main/docs/skills.md) · [上游来源](https://github.com/cursor/plugins/tree/main/pstack)
