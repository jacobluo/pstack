// Only the checked-out base script runs in the publishing job. Read the index as data.
import { execFileSync } from "node:child_process";
const diff = (...args) =>
  execFileSync("git", ["diff", "--cached", ...args, "--", "upstream/pstack"], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
const paths = diff("--name-status", "-M", "-z").split("\0");
const changes = new Set();
const label = (path) =>
  path
    .replace(/^upstream\/pstack\/(skills\/)?/, "")
    .replace(/\/SKILL\.md$/, "")
    .replace(/[^a-zA-Z0-9_.\/-]/g, "?");
for (let i = 0; i < paths.length - 1;) {
  const status = paths[i++][0],
    path = paths[i++];
  const target = status === "R" ? paths[i++] : path;
  if (
    [path, target].some((p) =>
      /SKILL\.md$|\/references\/|\/playbooks\/|\/agents\/|\/harness\/|\/scripts\//.test(
        p,
      ),
    )
  )
    changes.add(
      status +
        " " +
        label(path) +
        (status === "R" ? " -> " + label(target) : ""),
    );
}
console.log("A added / D deleted / R renamed / M changed");
console.log(
  [...changes].join("\n") ||
    "No changes to skill entries, agents, adapters, scripts or playbooks.",
);
console.log(diff("--shortstat").trim());
console.log("Review added or removed instructions by behavior:");
for (const [group, pattern] of Object.entries({
  "invocation and model selection":
    "disable-model-invocation|model|budget|agent_type",
  "remote writes and cleanup":
    "git push|gh pr|merge|worktree remove|rm -|deploy",
  "privacy and tool access":
    "transcript|session|credential|sandbox|permission|webhook",
})) {
  const matching = diff("-G", pattern, "--name-only").trim();
  console.log(
    group + ": " + (matching ? matching.split("\n").length : 0) + " files",
  );
}
