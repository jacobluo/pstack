# PStack Plugins

[![Verify PStack](https://github.com/jacobluo/pstack/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/jacobluo/pstack/actions/workflows/check.yml)
[![Sync Cursor PStack](https://github.com/jacobluo/pstack/actions/workflows/sync.yml/badge.svg?branch=main)](https://github.com/jacobluo/pstack/actions/workflows/sync.yml)
[![Latest release](docs/release.svg)](https://github.com/jacobluo/pstack/releases/latest)
[![MIT](docs/license.svg)](LICENSE)

[Sync PRs](https://github.com/jacobluo/pstack/pulls?q=is%3Apr+is%3Aopen+label%3Aupstream-sync) · [Failures](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aupstream-failure) · [Release risks](https://github.com/jacobluo/pstack/issues?q=is%3Aissue+is%3Aopen+label%3Aupstream-risk)

An independent community adaptation of [Lauren Tan’s pstack](https://github.com/cursor/plugins/tree/main/pstack) for Codex and Claude Code. Both catalogs offer the same plugin with 60 skills, including 24 principles, 22 playbooks and 2 agent roles. [中文](README.md)

From a checkout containing the generated packages, choose one CLI. For remote installation replace the local path with `jacobluo/pstack`.

```bash
codex plugin marketplace add "$PWD"
codex plugin add pstack@pstack-plugins
```

```bash
claude plugin marketplace add "$PWD"
claude plugin install pstack@pstack-plugins
```

Open a fresh session. Choose `$pstack:poteto-help` in Codex or `/pstack:poteto-help` in Claude Code. Try a read-only investigation with poteto-mode. Only setup-pstack permits implicit invocation. Native model preferences apply until you explicitly configure roles.

Push, PR creation and merge require separate authorization. History lookup defaults to the current client and project. Cursor Automations are excluded. Optional integrations may require Node.js, GitHub CLI or proof tools. See [compatibility](docs/compatibility.md), [privacy](SECURITY.md), [credits](NOTICE) and the [MIT license](LICENSE).

## Updates

Refresh the marketplace and update the plugin in your client. The default source follows main. Both plugins use the pinned Cursor pstack version. If a same-version update leaves stale files, refresh the marketplace and reinstall the plugin. Existing release tags stay fixed. A successful sync can mean no changes or a paused proposal. See the [run summary](https://github.com/jacobluo/pstack/actions/workflows/sync.yml) and review the PR before merging. Releases require a separate manual action.
