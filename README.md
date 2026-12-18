# PStack Plugins

把 [Cursor pstack](https://github.com/cursor/plugins/tree/main/pstack) 的工程工作流带到 Codex 和 Claude Code。安装一个插件，按需使用 60 个技能（含 24 条工程原则）、22 个工作流和 2 个角色。社区维护，原作者 Lauren Tan。 [English](README.en.md)

**当前版本 0.1.0** · 上游 0.15.51 · [验证记录](docs/compatibility.md) · [来源与贡献](NOTICE)

## 安装

有完整仓库的本地副本时，在仓库根目录执行对应的两条命令。用户安装无需 npm 构建。仓库包含发布代码后，可将第一条命令中的 `"$PWD"` 换为 `jacobluo/pstack`。

**Codex CLI**

```bash
codex plugin marketplace add "$PWD"
codex plugin add pstack@pstack-plugins
```

**Claude Code CLI**

```bash
claude plugin marketplace add "$PWD"
claude plugin install pstack@pstack-plugins
```

重开会话，选择 `poteto-help` 查看帮助。首次使用可以直接输入以下示例。

| | 只读调查示例 |
|---|---|
| Codex | `$pstack:poteto-mode 只读调查购物车数量为什么会变成负数，给出复现步骤。` |
| Claude Code | `/pstack:poteto-mode 只读调查购物车数量为什么会变成负数，给出复现步骤。` |

插件默认沿用客户端模型。除 setup-pstack 外，其余技能都需显式选择，已启动的工作流会按需读取配套技能。推送、创建 PR 和合并分别需要明确授权。启用前请阅读[操作边界](SECURITY.md)，尤其是历史检索和工作目录清理。

## 选择入口

- [第一次使用](docs/getting-started.md) · [全部技能及示例](docs/skills.md) · [工作流索引](docs/playbooks.md)
- [Codex](docs/codex.md) · [Claude Code](docs/claude-code.md) · [角色与预算](docs/configuration.md) · [故障排查](docs/troubleshooting.md)
- [架构](docs/architecture.md) · [上游同步](docs/upstream-sync.md) · [变更记录](CHANGELOG.md) · [参与开发](CONTRIBUTING.md)

MIT 许可见 [LICENSE](LICENSE)。本项目由社区独立维护，未获 Cursor、OpenAI 或 Anthropic 官方背书。
