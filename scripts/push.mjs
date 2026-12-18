import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { network } from "./network.mjs";
import { branch } from "./control.mjs";
export async function pushCandidate(commit, expected) {
  const hooks = mkdtempSync(join(tmpdir(), "pstack-lease-"));
  const ref = "refs/heads/" + branch;
  try {
    const prior = expected || "0".repeat(40);
    if (![prior, commit].every((v) => /^[a-f0-9]{40}$/.test(v)))
      throw Error("Invalid remote revision");
    // Check the server's advertised old object, including branch creation/deletion.
    // git push also atomically checks it at receive time. Never force.
    writeFileSync(
      join(hooks, "pre-push"),
      '#!/bin/sh\nread -r src new dst old || exit 1\ntest "$dst" = "' +
        ref +
        '" && test "$old" = "' +
        prior +
        '" && test "$new" = "' +
        commit +
        '"\n',
      { mode: 0o700 },
    );
    await network(
      "git",
      ["-c", "core.hooksPath=" + hooks, "push", "origin", commit + ":" + ref],
      async () => {
        const actual = (
          await network("git", ["ls-remote", "origin", ref])
        ).split("\t")[0];
        if (actual === commit) return true;
        if (actual !== expected) throw Error("Concurrent branch change");
        return false;
      },
    );
  } finally {
    rmSync(hooks, { recursive: true, force: true });
  }
}
