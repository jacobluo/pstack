import { appendFileSync } from "node:fs";
import { github, redact } from "./github.mjs";
import { applyEvidence, git, sourceChanges } from "./transfer.mjs";
import {
  automaticReview,
  decide,
  unchanged,
  proof,
  readOnly,
} from "./control.mjs";
import { state, upstream } from "./remote.mjs";
import { mergeVerified, publishReport, remember } from "./pulls.mjs";
import { pushCandidate } from "./push.mjs";
async function propose() {
  const env = process.env;
  if (env.GITHUB_REF !== "refs/heads/main" || readOnly(env.MODE))
    throw Error("Write denied");
  const api = github();
  const d = applyEvidence(env.RUNNER_TEMP + "/candidate", env.DIGEST);
  const snapshot = await upstream(true, d.pin);
  const now = { ...d, ...(await state(api)), mode: env.MODE, snapshot };
  unchanged(d, now);
  let head = d.head;
  if (d.action === "propose") {
    if (decide(now).action !== "propose") throw Error("PR changed");
    proof(d, now, git("write-tree"));
    if (d.head && git("rev-parse", d.head + "^{tree}") === d.tree)
      head = d.head;
    else {
      const parents = ["-p", d.base];
      if (head && head !== d.base) parents.push("-p", head);
      head = git(
        "-c",
        "user.name=github-actions[bot]",
        "-c",
        "user.email=41898282+github-actions[bot]@users.noreply.github.com",
        "commit-tree",
        d.tree,
        ...parents,
        "-m",
        "chore: sync Cursor pstack " + d.snapshot,
      );
      await pushCandidate(head, d.head);
    }
    await remember(api, d, head);
  } else if (d.action === "withdraw") {
    if (decide(now).action !== "withdraw")
      throw Error("Withdrawal no longer valid");
  } else if (d.action !== "pause") throw Error("Unexpected action");
  const number = await publishReport(api, d, head);
  if (number) appendFileSync(env.GITHUB_OUTPUT, `pr=${number}\n`);
  if (d.action === "propose" && env.AUTO_SYNC === "true") {
    const reason = automaticReview(d, sourceChanges());
    if (reason) {
      appendFileSync(env.GITHUB_OUTPUT, `review=${redact(reason)}\n`);
    } else {
      const revision = await mergeVerified(api, d, number, head);
      appendFileSync(env.GITHUB_OUTPUT, `merged=${revision}\n`);
      appendFileSync(
        env.GITHUB_STEP_SUMMARY,
        `已合并 PR #${number} · ${revision}\n`,
      );
    }
  }
  appendFileSync(
    env.GITHUB_STEP_SUMMARY,
    d.action + " · " + d.reason + " · " + head + "\n",
  );
}
try {
  await propose();
} catch (e) {
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    "detail=" + redact(e.message) + "\n",
  );
  throw e;
}
