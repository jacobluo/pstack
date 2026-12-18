# Codex

从[仓库根目录](../README.md)安装。远端发布后使用以下命令。

```bash
codex plugin marketplace add jacobluo/pstack
codex plugin add pstack@pstack-plugins
codex plugin list --json
```

在 CLI 输入 `$` 搜索 pstack，在 Desktop 或 IDE 使用技能选择器。选择 `$pstack:poteto-mode` 后输入任务，例如“只读解释这个仓库的授权流程”。主流程按需打开同一安装包中的技能，新任务请重新选择。模型配置入口为 `$pstack:setup-pstack`。

更新 Git 市场后再次安装目标插件，新会话核查版本。本地路径市场直接在原目录更新生成包并重新安装。

```bash
codex plugin marketplace upgrade pstack-plugins
codex plugin add pstack@pstack-plugins
```

卸载插件后如无其他依赖，再移除市场。手动注册的代理与模型文件单独管理，先按[配置指南](configuration.md)处理。

```bash
codex plugin remove pstack@pstack-plugins
codex plugin marketplace remove pstack-plugins
```

历史工具按工作目录精确筛选。归档和活动会话都参与检索，压缩历史要求 Node 24.22 以上的 24.x 或 26.10 以上版本。检索时跳过元数据异常或无法解压的会话并提示，正文遇到损坏或跨项目记录时停止输出，工作目录清理也必须保留未确认目录。
