# 按研发场景选择 PStack 技能

先选最接近手头问题的一行。每篇都以订单导出为例，换成你的模块、输入和验收条件即可。各篇可以独立使用，不必按顺序执行。

| 现在的问题 | 从哪里开始 | 检查什么 |
| --- | --- | --- |
| [只有一个新想法](new-idea.md) | `reframe` 区分用户需求，`sharpen` 改写任务 | 哪个假设值得做原型 |
| [需求明确，要加功能](new-feature.md) | 小改动用 `poteto-mode`。接口未定时先用 `architect` | 导出的内容与可见数据是否一致 |
| [重试后数据重复](bugfix.md) | 原因不明时只读调查。能稳定复现时用 `tdd` | 同一输入在修复前失败、修复后通过 |
| [导出变慢](performance.md) | `poteto-mode` 定位瓶颈，`benchmark-checklist` 复核收益 | 工作量相同，差异超过测量波动 |
| [模块难以维护](refactoring.md) | `blast-radius` 找调用方，`poteto-mode` 重构 | 对外行为保持不变 |
| [分支准备送审](code-review.md) | `interrogate` 独立复核 | 哪些问题可以复现 |
| [多个模块要迁移](large-scale-change.md) | `poteto-mode` 先做分阶段计划 | 每个阶段能否独立验收和回退 |

## 发送示例

选择客户端对应的前缀。下列两条请求等价，只发送其中一条。

```text
/pstack:poteto-mode 只读调查订单导出变慢的原因。列出证据和缺少的采样，不修改文件。
```

```text
$pstack:poteto-mode 只读调查订单导出变慢的原因。列出证据和缺少的采样，不修改文件。
```

分轮示例中的后续请求沿用当前对话。先核对上一轮结果，再决定是否继续。文中的 `feature`、`bug-fix` 等是工作流名，不能直接当作斜杠命令。

示例默认使用测试数据和本地工作区。需要严格只读时，先配置客户端权限。推送、创建 PR 和合并需要分别授权。

[中文使用指南](../guide/README.md) · [技能索引](../skills.md) · [工作流索引](../playbooks.md) · [权限与隐私](../../SECURITY.md)
