import { existsSync } from "node:fs";
import { join } from "node:path";

export function ensureDependenciesInstalled(): void {
  if (!existsSync(join(import.meta.dir, "node_modules/commander/package.json"))) {
    throw new Error("Optional watch-pr needs Bun dependencies. Review package.json and bun.lock, then explicitly run bun install --frozen-lockfile in the poteto-mode scripts directory.");
  }
}
