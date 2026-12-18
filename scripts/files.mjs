import {
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";

export const read = (file) => readFileSync(file, "utf8");
export const json = (file) => JSON.parse(read(file));
export function write(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(
    path,
    typeof data === "string" ? data : JSON.stringify(data, null, 2) + "\n",
  );
}
export function files(root, dir = "") {
  return readdirSync(join(root, dir), { withFileTypes: true })
    .flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return files(root, path);
      if (!entry.isFile()) throw new Error("Expected regular file: " + path);
      return [path];
    })
    .sort();
}
export function digest(root, claudeCache = false) {
  const hash = createHash("sha256");
  for (const file of files(root)) {
    if (claudeCache && /^\.in_use\/\d+$/.test(file)) continue;
    const path = join(root, file);
    const bytes = readFileSync(path);
    hash
      .update(
        JSON.stringify([file, !!(statSync(path).mode & 0o111), bytes.length]),
      )
      .update(bytes);
  }
  return hash.digest("hex");
}
