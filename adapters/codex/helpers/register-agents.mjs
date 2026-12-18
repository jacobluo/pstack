import {
  readdirSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  mkdirSync,
  lstatSync,
} from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
const {
  values: { dir },
  positionals,
} = parseArgs({ options: { dir: { type: "string" } }, allowPositionals: true });
const action = positionals[0];
if (!dir || positionals.length !== 1 || !["install", "remove"].includes(action))
  throw Error(
    "Usage: register-agents.mjs install|remove --dir <agents-directory>",
  );
const entries = readdirSync(new URL("../../../agents/", import.meta.url))
  .filter((name) => /^[a-z0-9-]+\.toml$/.test(name))
  .map((name) => {
    const bytes = readFileSync(
      new URL("../../../agents/" + name, import.meta.url),
    );
    const path = join(dir, name);
    const current = lstatSync(path, { throwIfNoEntry: false });
    if (
      action === "install"
        ? current
        : !current?.isFile() || !readFileSync(path).equals(bytes)
    )
      throw Error("Conflict or missing original. No changes: " + path);
    return { path, bytes };
  });
if (action === "install") mkdirSync(dir, { recursive: true });
for (const { path, bytes } of entries) {
  if (action === "install") writeFileSync(path, bytes, { flag: "wx" });
  else unlinkSync(path);
  console.log(action, path);
}
