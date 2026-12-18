import { execFileSync } from "node:child_process";
import { retry } from "./github.mjs";
export async function network(command, args, recover = null) {
  return retry(
    async () => {
      try {
        return execFileSync(command, args, {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
          timeout: 180000,
          maxBuffer: 64 * 1024 * 1024,
        }).trimEnd();
      } catch (e) {
        const message = String(e.stderr || e.message);
        throw Object.assign(Error(message), {
          temporary:
            /ETIMEDOUT|ECONNRESET|EAI_AGAIN|timed out|Could not resolve host|connection (?:reset|failed)|HTTP (?:429|5\d\d)|requested URL returned error: (?:429|5\d\d)|unexpected disconnect|early EOF/i.test(
              message,
            ),
        });
      }
    },
    undefined,
    recover,
  );
}
if (import.meta.main) {
  const clients = process.argv[2] === "clients";
  await network(
    "npm",
    clients
      ? [
          "install",
          "--fetch-retries=0",
          "--prefix",
          process.env.RUNNER_TEMP + "/clients",
          "@openai/codex@0.144.5",
          "@anthropic-ai/claude-code@2.1.199",
        ]
      : ["ci", "--ignore-scripts", "--fetch-retries=0"],
  );
}
