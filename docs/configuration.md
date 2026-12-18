# 模型与角色

默认不写入配置。选中 setup-pstack 后先核对客户端、目录、现有角色和建议变更。取消时不得写入。确认后检查新会话是否读到相同设置。

| 端 | 专属文件 | 显式模型格式 |
|---|---|---|
| Codex | `$CODEX_HOME/pstack-models.md`，默认 `~/.codex/pstack-models.md` | 模型名后可跟 `@强度` |
| Claude Code | `~/.claude/rules/pstack-models.md`，支持隔离配置目录 | 模型别名与强度用空格分隔 |

架构、开发和重构、缺陷、性能、迭代优化、写作判断、方案竞争、交叉评审、并行工作、代码评审可分别配置。small、medium、large 对显式模型分别以 medium、high、xhigh 为目标，只提供客户端支持的组合。inherit-parent 和 auto 沿用宿主设置。一个模型的三份独立评审仍只有一种模型。缺少独立评审时保留待验证状态。

本项目不写通用客户端配置。卸载后专属文件会保留，尤其注意 Claude Code 用户规则仍可能加载。需要恢复默认时先审阅并备份个人修改，再手动移走相应专属文件。

## 可选的 Codex 命名角色

默认直接分派角色说明。仅当宿主支持按名称选择并且确实需要时注册。以下命令从本仓库根目录运行，安装到个人代理目录。也可在已安装插件目录下将命令的脚本前缀换为 `docs/harness/codex/`。

```bash
node plugins/codex/pstack/docs/harness/codex/register-agents.mjs install --dir "${CODEX_HOME:-$HOME/.codex}/agents"
```

项目级注册把目标改为目标项目的 `.codex/agents` 绝对路径。注册前会检查两个文件，遇到同名文件则停止。重开客户端验证可用角色。移除时使用安装时的版本和同一目录，避免覆盖人工修改。

```bash
node plugins/codex/pstack/docs/harness/codex/register-agents.mjs remove --dir "${CODEX_HOME:-$HOME/.codex}/agents"
```

卸载程序遇到缺失或被编辑的文件会退出。升级前先移除旧版本或人工核对差异。角色说明不能扩大沙箱权限。
