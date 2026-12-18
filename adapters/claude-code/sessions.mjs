import {
  readFileSync,
  readdirSync,
  statSync,
  existsSync,
  lstatSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, isAbsolute, resolve } from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    home: { type: "string" },
    cwd: { type: "string" },
    id: { type: "string" },
    read: { type: "boolean" },
  },
});
if (!values.cwd || !isAbsolute(values.cwd) || (values.read && !values.id))
  throw Error("Supply --cwd /absolute/project and --id for --read");
const cwd = resolve(values.cwd);
const home =
  values.home || process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
const dir = join(home, "projects", cwd.replace(/[^a-zA-Z0-9]/g, "-"));
const sessions = [];
if (existsSync(dir) && !lstatSync(dir).isSymbolicLink()) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".jsonl")) continue;
    const id = entry.name.slice(0, -6);
    if (values.id && values.id !== id) continue;
    const path = join(dir, entry.name);
    // Distinct workspace names can collapse to the same Claude slug.
    const records = [];
    for (const line of readFileSync(path, "utf8").split("\n")) {
      if (!line.trim()) continue;
      let row;
      try {
        row = JSON.parse(line);
      } catch {
        continue;
      }
      if (row?.cwd === cwd && (!row.sessionId || row.sessionId === id))
        records.push(line);
    }
    if (!records.length) continue;
    sessions.push({ id, path, modifiedAt: statSync(path).mtimeMs });
    if (values.read) console.log(records.join("\n"));
  }
}
if (!values.read)
  console.log(
    JSON.stringify(sessions.sort((a, b) => b.modifiedAt - a.modifiedAt)),
  );
else if (!sessions.length)
  throw Error("No matching Claude Code session in this project");
