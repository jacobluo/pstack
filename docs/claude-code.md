# Claude Code

本地安装见[快速开始](../README.md)。远端发布后可在 Claude Code 交互窗口使用以下命令。

```text
/plugin marketplace add jacobluo/pstack
/plugin install pstack@pstack-plugins
```

新会话输入 `/pstack:poteto-help`，或 `/pstack:poteto-mode 只读梳理结账路径`。使用 `/pstack:setup-pstack` 配置模型。角色入口是插件内的 pstack:poteto-agent 和 pstack:comment-sicko。主工作流直接读取插件内其他技能文件。

在终端按需选择以下操作。

| 操作 | 命令 |
|---|---|
| 查看 | `claude plugin list --json` |
| 刷新市场 | `claude plugin marketplace update pstack-plugins` |
| 更新 | `claude plugin update pstack@pstack-plugins` |
| 停用或启用 | `claude plugin disable pstack@pstack-plugins` 或 `claude plugin enable pstack@pstack-plugins` |
| 卸载 | `claude plugin uninstall pstack@pstack-plugins` |
| 移除市场 | `claude plugin marketplace remove pstack-plugins` |

卸载不会代为删除用户规则。按[配置指南](configuration.md)检查是否需要保留角色设置。同名的其他市场插件可能使用相同的斜杠命令，排查时先检查启用来源。
