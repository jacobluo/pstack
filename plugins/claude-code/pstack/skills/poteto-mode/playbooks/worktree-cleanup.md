Follow the [host rules](../../../docs/harness/claude-code.md) throughout. Require explicit scope for push, PR creation and merge.

### Worktree and simulator cleanup

1. Record free space. Run the platform audit described by the adapter. For Claude Code use the shared shell audit and verify activity separately for each authorized workspace. Verify base, branch, untracked and ignored files, pinned chats and active users. An absent chat timestamp cannot prove inactivity.
2. List exact paths with evidence, changes and doubts. Keep any unknown, active, unmerged or dirty worktree. Ask which eligible paths may be removed unless the exact set was already confirmed.
3. Recheck each approved worktree immediately before removal. Use normal git worktree remove without force. On refusal stop and report. Never recursively delete leftover files. Do not prune other worktrees.
4. Keep simulator and cache cleanup separate. Only perform explicitly requested, individually confirmed data deletion. Report retained paths and measured space saved.
