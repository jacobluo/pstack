import { bot, redact } from "./github.mjs";
import { branch, managed, proof } from "./control.mjs";

export async function mergeVerified(api, d, number, head) {
  const path = "pulls/" + number;
  const pr = await api.get(path);
  if (
    pr.state !== "open" ||
    pr.draft ||
    pr.user.login !== bot ||
    pr.base.ref !== "main" ||
    pr.base.sha !== d.base ||
    pr.head.sha !== head ||
    pr.head.repo?.full_name !== api.repo ||
    pr.head.ref !== branch ||
    !pr.labels.some((l) => l.name === "upstream-sync") ||
    pr.labels.some(
      (l) => !["upstream-sync", "needs-translation"].includes(l.name),
    )
  )
    throw Error("PR changed or requires review");
  const commit = await api.get("git/commits/" + head);
  proof(
    d,
    { ...d, base: (await api.get("git/ref/heads/main")).object.sha },
    commit.tree.sha,
  );
  const result = await api.put(path + "/merge", {
    sha: head,
    merge_method: "merge",
  });
  if (!result.merged || !/^[a-f0-9]{40}$/.test(result.sha))
    throw Error("Merge not confirmed");
  if ((await api.get("git/commits/" + result.sha)).tree.sha !== d.tree)
    throw Error("Merged tree drift");
  return result.sha;
}
const marker = "<!-- pstack-control ";
const list = async (api) =>
  (
    await api.list(
      "pulls?base=main&head=" +
        api.repo.split("/")[0] +
        ":" +
        branch +
        "&state=all&sort=created&direction=desc",
    )
  ).filter((p) => p.head.repo?.full_name === api.repo);
const comment = async (api, pr) =>
  (await api.list("issues/" + pr + "/comments")).find(
    (c) => c.user.login === bot && c.body?.startsWith(marker),
  );
function record(note) {
  if (!note) return null;
  const data = JSON.parse(
    note.body.slice(marker.length, note.body.indexOf(" -->")),
  );
  for (const key of ["base", "head", "snapshot", "tree"])
    if (!/^[a-f0-9]{40}$/.test(data[key]))
      throw Error("Invalid receipt: " + key);
  return data;
}
export async function observe(api, head) {
  const pulls = await list(api),
    open = pulls.filter((p) => p.state === "open");
  if (open.length > 1) throw Error("Multiple PRs for " + branch);
  const last = open[0] || pulls[0],
    pr = open[0]?.number || 0;
  const msg = last && (await comment(api, last.number));
  let receipt = record(msg);
  if (receipt?.pr !== last?.number) receipt = null;
  const merged = Boolean(last?.merged_at);
  const rejected =
    (!pr && !merged && !receipt?.withdrawn && receipt?.snapshot) || "";
  const paused = Boolean(
    pr &&
    (last.labels.some((l) => l.name === "sync-paused") || receipt?.paused),
  );
  if (head && head !== receipt?.head) {
    const orphan = (await api.list("commits/" + head + "/comments")).find(
      (c) => c.user.login === bot && c.body?.startsWith(marker),
    );
    const verified = record(orphan);
    const created =
      !msg &&
      pr &&
      last.user?.login === bot &&
      last.head.sha === head &&
      verified?.pr === 0;
    if (verified?.head === head && (verified.pr === pr || created))
      receipt = { ...verified, pr, incomplete: true };
  }
  return {
    head,
    pr,
    merged,
    mergedHead: merged ? last.head.sha : "",
    rejected,
    paused,
    receipt,
    receiptId: msg?.updated_at || "",
  };
}
function stamp(d, head, pr) {
  return {
    head,
    base: d.base,
    tree: d.tree,
    snapshot: d.snapshot,
    version: d.version,
    pr,
    manual: d.manual || false,
    confirmed: d.confirmed || "",
    pin: d.pin || "",
  };
}
const encode = (s) => marker + JSON.stringify(s) + " -->";
export async function remember(api, d, head) {
  const path = "commits/" + head + "/comments",
    body = encode(stamp(d, head, d.pr));
  const lookup = async () =>
    (await api.list(path)).find((c) => c.user.login === bot && c.body === body);
  if (!(await lookup())) await api.post(path, { body }, lookup);
}
export async function publishReport(api, d, head) {
  let pr = (await list(api)).find((p) => p.state === "open");
  if ((pr?.number || 0) !== d.pr) throw Error("PR state drift");
  if (!pr) {
    if (d.action !== "propose") return;
    pr = await api.post(
      "pulls",
      {
        head: branch,
        base: "main",
        title: "同步 Cursor pstack · " + d.version,
        body: "自动同步候选。完整的中文报告、双端验证和暂停状态见下方机器人评论。仅允许清单内的已验证候选自动合并，其他改动需人工审核。",
      },
      async () =>
        (await list(api)).find(
          (p) =>
            p.state === "open" && p.user.login === bot && p.head.sha === head,
        ),
    );
  }
  if (head && pr.head.sha !== head) throw Error("PR head moved");
  const old = await comment(api, pr.number);
  const paused = d.action === "pause",
    withdrawn = d.action === "withdraw";
  const receipt =
    paused || withdrawn ? record(old) || d.receipt : stamp(d, head, pr.number);
  if (!receipt) throw Error("Cannot verify original PR owner");
  const status = paused
    ? "已暂停 · " + redact(d.reason)
    : withdrawn
      ? "上游已撤回，关闭机器人候选"
      : "候选已验证";
  const fullReport =
    paused || withdrawn
      ? old?.body.split("\n<!-- report -->\n")[1] || ""
      : d.report;
  const report =
    fullReport.length > 60000
      ? "候选 " +
        d.version +
        " · 树 " +
        d.tree +
        " · 完整报告和各项验收见 [Actions 摘要](" +
        d.run +
        ")。"
      : fullReport;
  const body =
    encode({ ...receipt, paused, withdrawn }) +
    "\n" +
    status +
    " · " +
    d.snapshot +
    "\n\n" +
    d.run +
    "\n<!-- report -->\n" +
    report;
  if (body.length > 65000)
    throw Error("Report too long. See complete Actions summary.");
  const labels = pr.labels.map((l) => l.name);
  const wanted = paused
    ? [...new Set([...labels, "upstream-sync", "sync-paused"])]
    : withdrawn
      ? ["upstream-sync"]
      : d.labels;
  const path = "issues/" + pr.number + "/labels";
  if (wanted.some((l) => !labels.includes(l)))
    await api.post(path, { labels: wanted }, async () => null);
  for (const label of labels)
    if (managed.includes(label) && !wanted.includes(label))
      await api.remove(path + "/" + label);
  if (!old)
    await api.post("issues/" + pr.number + "/comments", { body }, () =>
      comment(api, pr.number),
    );
  else if (old.body !== body)
    await api.patch("issues/comments/" + old.id, { body });
  if (withdrawn) await api.patch("pulls/" + pr.number, { state: "closed" });
  console.log("PR #" + pr.number + " · " + status + " · " + head);
  return pr.number;
}
