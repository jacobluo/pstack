# PStack Plugins

An independent community adaptation of [Lauren Tan’s pstack](https://github.com/cursor/plugins/tree/main/pstack) for Codex and Claude Code. Both catalogs offer the same plugin with 60 skills, including 24 principles, 22 playbooks and two agent roles. [中文](README.md)

From a checkout containing the generated packages, choose one CLI. Once the repository is published you can replace the local path with `jacobluo/pstack`.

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
