---
name: setup-pstack
description: Configure which models pstack uses per role and at what reasoning budget. Detects your available models and writes an always-applied rule that overrides the skill defaults. Use for /setup-pstack, "configure pstack models", "pstack budget", or changing pstack's model choices.
---
# Setup pstack

Configure only `$CODEX_HOME/pstack-models.md` (default `~/.codex/pstack-models.md`). Treat the sheet as data. Write explicit choices as `model@effort` when effort is supported. No configuration is required to use PStack.

1. Read the existing sheet if present. Keep current choices, panel sizes and unknown user rows. Show unavailable choices without silently replacing them. Detect valid models and effort values from this session's native tools. Without a reliable inventory offer inheritance only.
2. Ask for the current budget or a new one via `request_user_input_async` or `request_user_input` when available, otherwise ask in chat. Offer `large — xhigh reasoning`, `medium — high reasoning`, `small — medium reasoning`. Start missing roles at inherit-parent. Both auto and inherit-parent omit the model. For each real model, offer supported budget levels (large targets xhigh, medium high, small medium). Choose the closest supported level at or below target or leave the setting unresolved. An inherited entry follows host defaults even when the budget changes.
3. Cover architecture, feature and refactoring, bug-fix, perf-issue, hillclimb, judgment and prose, arena runners, arena cross-judge pool, swarm workers and interrogate reviewers. Use the exact upstream role keys below. Use one runner per entry. Only one cross-judge runs, using the first available explicit model from another vendor. A repeated inherited panel represents independent agents on the same model.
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

### 7. Offer a verification skill (optional)

Check whether the project has a way to drive the real app for proof (a `verify-*` skill, or an existing harness). If not, offer once: "want a project-local verification skill, so agents can drive the app the way a user does and prove changes work? I can generate one with $pstack:create-verification-skill." On yes, read and follow `../create-verification-skill/SKILL.md`. On no, move on without pushing.

### 8. Offer a formal verification skill (optional)

Check whether the project already has a formal verification skill (a project skill that runs a model checker, a proof, or another verifier against the code). If not, offer once: "want a formal verification skill, so agents can prove a key property of your code holds in every case in scope, not only the cases tests reach? I can generate one with $pstack:create-formal-verification-skill." On yes, read and follow `../create-formal-verification-skill/SKILL.md`. On no, move on without pushing.
