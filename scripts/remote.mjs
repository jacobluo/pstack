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
export const upstream = (inspect = false) =>
  network(process.execPath, [
    "scripts/sync-upstream.mjs",
    ...(inspect ? ["--inspect"] : []),
  ]);
