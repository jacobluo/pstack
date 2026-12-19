# ![PStack plugins for Codex, Claude Code and CodeBuddy. Skills CLI installs standalone skills for OpenCode, Gemini CLI, GitHub Copilot, Antigravity, Cline and Pi.](docs/pstack.svg)

[![Verify PStack](https://github.com/jacobluo/pstack/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/jacobluo/pstack/actions/workflows/check.yml)
[![Sync Cursor PStack](https://github.com/jacobluo/pstack/actions/workflows/sync.yml/badge.svg?branch=main)](https://github.com/jacobluo/pstack/actions/workflows/sync.yml)
[![Latest release](docs/release.svg)](https://github.com/jacobluo/pstack/releases/latest)
[![MIT](docs/license.svg)](LICENSE)

**Current version 0.15.51** · [中文](README.md) · [Original Cursor guide](upstream/pstack/docs/guide/README.md) · [Adapted guide (中文)](docs/guide/README.md) · [Scenarios (中文)](docs/scenarios/README.md) · [Skill examples](docs/skills.md) · [Playbooks](docs/playbooks.md) · [Changelog](CHANGELOG.md)

PStack brings [Lauren Tan’s pstack for Cursor](https://github.com/cursor/plugins/tree/main/pstack) to Codex and Claude Code. Each client offers a plugin with 60 skills, including 24 principles, 22 playbooks and 2 agent roles.

## Install

Choose one client and run its commands in a terminal. No npm build is required.

### Codex CLI

```bash
codex plugin marketplace add jacobluo/pstack
codex plugin add pstack@pstack-plugins
codex plugin list --json
```

### Claude Code CLI

```bash
claude plugin marketplace add jacobluo/pstack
claude plugin install pstack@pstack-plugins
claude plugin list --json
```

Check that `pstack@pstack-plugins` is enabled. To install from a local checkout containing the generated packages, run the commands from the repository root and replace `jacobluo/pstack` with `"$PWD"` in the first command.

### CodeBuddy and Skills CLI (optional)

Export from a full checkout after running `npm ci --ignore-scripts` with Node.js 24.22 or later in the 24.x line. Use a new output directory for each export. Avoid duplicate installations of the same plugin or skill.

**CodeBuddy local marketplace**: keep the exported directory. The optional model sheet is `~/.codebuddy/pstack-models.md`; writes require confirmation. History is limited to this conversation and user-supplied project material. Without delegation, report a read-only fallback as `DEGRADED` and any required independent review as `BLOCKED`. Installation checks do not verify live role execution.

```bash
node scripts/build.mjs "$HOME/pstack-codebuddy" codebuddy
codebuddy plugin marketplace add "$HOME/pstack-codebuddy"
codebuddy plugin install pstack@pstack-codebuddy
codebuddy plugin list --json
```

**Skills CLI**: export standalone skills only, without `poteto-mode`, plugin roles or history readers. Point the installer at this export, not the whole repository.

```bash
node scripts/build.mjs "$HOME/pstack-standalone" skills
```

Then run in the target project's root:

```bash
npx skills@1.10.1 add "$HOME/pstack-standalone" -s tdd why sharpen
```

## Try a read-only investigation

Open a fresh session in your project and give `poteto-mode` a problem to investigate. If your project has no shopping cart, substitute a bug from your codebase.

**Codex**

```text
$pstack:poteto-mode Investigate negative cart quantities without editing files.
List code evidence, reproduction steps and unverified hypotheses.
```

**Claude Code**

```text
/pstack:poteto-mode Investigate negative cart quantities without editing files.
List code evidence, reproduction steps and unverified hypotheses.
```

Check that the response distinguishes evidence from hypotheses and that your working tree is unchanged. If the skill is missing, see the [Codex guide](docs/codex.md), [Claude Code guide](docs/claude-code.md) or [troubleshooting](docs/troubleshooting.md).

> **Permissions:** A read-only prompt does not replace the client sandbox. Push, PR creation and merge each require explicit authorization. History searches default to the current client and project. Check each worktree’s path and status before cleanup. See [permissions and privacy](SECURITY.md).

## Choose a skill

Select a skill explicitly in your client. `poteto-mode` chooses a playbook for your task and reads supporting skills as needed. Playbook names are not standalone commands.

| Task | Skill | Example request |
| --- | --- | --- |
| Find a starting point | `poteto-help` | Which skill should I use for a flaky test? |
| Diagnose a slowdown | `poteto-mode` | Compare two query benchmarks and report the differences first. |
| Fix a confirmed bug | `tdd` | Reproduce the negative quantity with a failing test, then make the smallest fix. Don’t commit. |
| Review a change independently | `interrogate` | Use up to two subagents to check edge cases when decrementing stock. |
| Plan a migration | `poteto-mode` | Split the database migration into independently verifiable phases. Plan only. |

The plugin uses your client’s model by default. Role configuration is optional. Only `setup-pstack` permits implicit invocation. See [getting started](docs/getting-started.md) and [roles and budgets](docs/configuration.md).

## What changes in this port

Both plugins use the same [pinned upstream snapshot](upstream.lock.json) and version. The build preserves portable instructions and adapts known formats for skill invocation, delegation and history lookup. Unrecognized Cursor operations need human review, new adaptation rules and regression tests.

Cursor Automations are excluded. Optional integrations may require Node.js, GitHub CLI or proof tools. Installation and instruction-loading checks do not verify every model, subagent workflow or GUI. See the [portability audit](docs/skill-portability.md), [compatibility records](docs/compatibility.md) and [architecture](docs/architecture.md).

## Updates and maintenance

The default installation tracks `main`. Refresh the marketplace, update the plugin and open a fresh session. For a local marketplace, update your checkout first. If upstream content changes without a version bump, your client may keep stale files. Follow the [same-version update instructions](docs/upstream-sync.md#同版更新) to refresh or reinstall. Existing release tags stay fixed.

Daily sync merges only verified changes on the [allowlist](docs/upstream-sync.md). A fresh check of `main` gates each new release. Existing tags stay fixed. Check [maintenance issues](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aauto-managed) and the [run summary](https://github.com/jacobluo/pstack/actions/workflows/sync.yml) for exceptions.

[Sync PRs](https://github.com/jacobluo/pstack/pulls?q=is%3Apr+is%3Aopen+label%3Aupstream-sync) · [Sync failures](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aupstream-failure) · [Rollback risks](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aupstream-risk) · [Contributing](CONTRIBUTING.md)

This independent community port is not endorsed by Cursor, OpenAI or Anthropic. See [credits](NOTICE) and the [MIT license](LICENSE).
