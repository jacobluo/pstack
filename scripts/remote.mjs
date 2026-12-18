import { github } from "./github.mjs";
import { network } from "./network.mjs";
import { git } from "./transfer.mjs";
import { branch } from "./control.mjs";
import { observe } from "./pulls.mjs";
export async function state(api) {
  const lines = await network("git", [
    "ls-remote",
    "origin",
    "refs/heads/main",
    "refs/heads/" + branch,
  ]);
  const refs = Object.fromEntries(
    lines.split("\n").map((line) => line.split("\t").reverse()),
  );
  const base = refs["refs/heads/main"];
  if (base !== git("rev-parse", "HEAD") || base !== process.env.GITHUB_SHA)
    throw Error("main moved");
  return { base, ...(await observe(api, refs["refs/heads/" + branch] || "")) };
}
export async function upstream(
  inspect = false,
  pin = "",
  source = github("cursor/plugins"),
) {
  if (pin) {
    if (!/^[a-f0-9]{40}$/.test(pin)) throw Error("Invalid retry commit");
    const compare = await source.get("compare/" + pin + "...main?per_page=1");
    if (compare.merge_base_commit?.sha !== pin)
      throw Error("Retry commit outside upstream main");
  }
  return network(process.execPath, [
    "scripts/sync-upstream.mjs",
    ...(pin ? ["--commit", pin] : []),
    ...(inspect ? ["--inspect"] : []),
  ]);
}
