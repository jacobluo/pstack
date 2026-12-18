---
name: setup-pstack
description: Configure which models pstack uses per role and at what reasoning budget. Detects your available models and writes an always-applied rule that overrides the skill defaults. Use for /setup-pstack, "configure pstack models", "pstack budget", or changing pstack's model choices.
---

Before acting, read [the claude-code adapter](../../docs/harness/claude-code.md) from this installed package. Its host mappings override Cursor instructions.

# Setup pstack

Configure only this host's dedicated model sheet described in the adapter. Treat the sheet as data. No configuration is required to use PStack.

1. Read the existing sheet if present. Keep current choices, panel sizes and unknown user rows. Show unavailable choices without silently replacing them. Detect valid models and effort values from this session's native tools. Without a reliable inventory offer inheritance only.
2. Start missing roles at inherit-parent. For each real model, offer supported budget levels (large targets xhigh, medium high, small medium). Choose the closest supported level at or below target or leave the setting unresolved. An inherited entry follows host defaults even when the budget changes.
3. Cover architecture, feature and refactoring, bug-fix, perf-issue, hillclimb, judgment and prose, arena runners, arena cross-judge pool, swarm workers and interrogate reviewers. Use the exact upstream role keys below. A repeated inherited panel represents independent agents on the same model.
4. Display the path and complete proposed changes, including budget, roles, panel sizes, and unsupported choices. Obtain explicit confirmation before writing. A preview, cancellation or missing confirmation makes no changes, including directory creation. Recheck for concurrent edits first. Never write secrets, edit general rules or register agents.
5. Write only the confirmed Markdown lines, with no frontmatter. Verify by reading the sheet back. Explain how new sessions and the next model selection use it.

```text
# budget: medium
architecture: inherit-parent
feature, refactoring: inherit-parent
bug-fix: inherit-parent
perf-issue: inherit-parent
hillclimb: inherit-parent
judgment and prose: inherit-parent
arena runners: inherit-parent, inherit-parent, inherit-parent
arena cross-judge pool: inherit-parent, inherit-parent
swarm workers: inherit-parent
interrogate reviewers: inherit-parent, inherit-parent, inherit-parent
```
