import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  rmSync,
  renameSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { json, digest, write } from "./files.mjs";

const { values } = parseArgs({
  options: {
    commit: { type: "string" },
    repo: { type: "string" },
    inspect: { type: "boolean" },
  },
});
if (values.commit !== undefined && !/^[a-f0-9]{40}$/.test(values.commit))
  throw Error("Invalid upstream commit");
const file = "upstream.lock.json";
const lock = json(file);
const src = "upstream/pstack";
if (digest(src) !== lock.sha256)
  throw Error("Local snapshot changed. Review differences first.");
const staging = mkdtempSync("upstream/.sync-");
try {
  const git = (...args) =>
    execFileSync("git", ["-C", staging, ...args], {
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    }).trimEnd();
  git("init", "--quiet");
  git(
    "fetch",
    "--quiet",
    "--no-tags",
    "--depth=1",
    "--",
    values.repo || "https://github.com/cursor/plugins.git",
    values.commit || "refs/heads/main",
  );
  const commit = git("rev-parse", "FETCH_HEAD");
  const tree = git("rev-parse", commit + ":pstack");
  if (git("rev-parse", commit + ":" + lock.generator) !== lock.generatorBlob)
    throw Error(
      "Upstream generator changed. Review and port it before syncing.",
    );
  if (values.inspect) console.log(tree);
  else if (tree === lock.tree) console.log("pstack unchanged");
  else {
    const next = join(staging, "next");
    // Materialize only plain blobs. No upstream checkout, filters, package installs or hooks.
    const entries = git("ls-tree", "-rz", tree).split("\0").filter(Boolean);
    const ids = entries.map((entry) => entry.split("\t")[0].split(" ")[2]);
    const batch = execFileSync("git", ["-C", staging, "cat-file", "--batch"], {
      input: ids.join("\n") + "\n",
      maxBuffer: 128 * 1024 * 1024,
    });
    let offset = 0;
    for (const entry of entries) {
      const match = /^(100644|100755) blob ([0-9a-f]{40})\t([^\r\n\t]+)$/.exec(
        entry,
      );
      if (
        !match ||
        match[3]
          .split("/")
          .some((part) =>
            /^\.{1,2}$|^\.git(?:attributes|modules)?$|^node_modules$|^\.github$|[\\\x00-\x1f]/i.test(
              part,
            ),
          )
      )
        throw Error("Unsafe upstream tree entry");
      const [, mode, oid, path] = match;
      const start = batch.indexOf(10, offset) + 1;
      const [id, type, size] = batch
        .toString("ascii", offset, start - 1)
        .split(" ");
      if (
        id !== oid ||
        type !== "blob" ||
        !Number.isSafeInteger(+size) ||
        +size > 32 * 1024 * 1024
      )
        throw Error("Unsafe upstream tree entry");
      offset = start + Number(size) + 1;
      const dest = join(next, path);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, batch.subarray(start, offset - 1), {
        flag: "wx",
        mode: parseInt(mode, 8),
      });
    }
    const version = json(join(next, "plugin.json")).version;
    if (!/^\d+\.\d+\.\d+$/.test(version))
      throw Error("Unexpected upstream version");
    write(join(staging, "lock"), {
      ...lock,
      commit,
      tree,
      version,
      sha256: digest(next),
    });
    renameSync(src, join(staging, "previous"));
    try {
      renameSync(next, src);
      renameSync(join(staging, "lock"), file);
    } catch (error) {
      rmSync(src, { recursive: true, force: true });
      renameSync(join(staging, "previous"), src);
      throw error;
    }
    console.log("Updated " + lock.version + " -> " + version + " at " + commit);
  }
} finally {
  rmSync(staging, { recursive: true, force: true });
}
