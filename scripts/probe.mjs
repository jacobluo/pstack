// Exercise the real clients against a loopback-only model, without credentials.
// Check what the CLI actually inserts into the request, not the mock's reply.
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import assert from "node:assert/strict";
import { read } from "./files.mjs";
import { join } from "node:path";

export async function probe(host, env, cache, name) {
  const codex = host === "codex";
  const skill = read(join(cache, "skills", name, "SKILL.md"))
    .replace(/^---\n[\s\S]*?\n---\n/, "")
    .trim();
  let loaded = false;
  const server = createServer(async (req, res) => {
    if (
      req.method !== "POST" ||
      !req.url.match(/\/(messages|responses)(\?|$)/)
    ) {
      res.writeHead(404).end();
      return;
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    const payload = JSON.parse(body);
    const content = JSON.stringify(payload.input || payload.messages);
    loaded ||=
      content.includes("fixture-393") &&
      content.includes(JSON.stringify(skill).slice(1, -1));
    const item = {
      type: "message",
      role: "assistant",
      id: "msg_1",
      status: "completed",
      content: [{ type: "output_text", text: "OK", annotations: [] }],
    };
    const response = {
      id: "resp_1",
      object: "response",
      created_at: 1,
      status: "completed",
      model: payload.model,
      output: [item],
    };
    const usage = { input_tokens: 1, output_tokens: 1 };
    const msg = {
      id: "msg_1",
      type: "message",
      role: "assistant",
      model: payload.model,
      content: [],
      usage,
      stop_reason: null,
      stop_sequence: null,
    };
    const events = codex
      ? [
          {
            type: "response.created",
            response: { ...response, status: "in_progress", output: [] },
          },
          { type: "response.output_item.done", output_index: 0, item },
          { type: "response.completed", response },
        ]
      : [
          { type: "message_start", message: msg },
          {
            type: "content_block_start",
            index: 0,
            content_block: { type: "text", text: "" },
          },
          {
            type: "content_block_delta",
            index: 0,
            delta: { type: "text_delta", text: "OK" },
          },
          { type: "content_block_stop", index: 0 },
          {
            type: "message_delta",
            delta: { stop_reason: "end_turn", stop_sequence: null },
            usage,
          },
          { type: "message_stop" },
        ];
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    for (const event of events)
      res.write(
        "event: " + event.type + "\ndata: " + JSON.stringify(event) + "\n\n",
      );
    res.end();
  });
  await new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve(true)),
  );
  try {
    const address = server.address();
    if (!address || typeof address === "string")
      throw Error("No loopback port");
    const url = "http://127.0.0.1:" + address.port;
    const args = codex
      ? [
          "exec",
          "--ephemeral",
          "--skip-git-repo-check",
          "--sandbox",
          "read-only",
          "-c",
          'model_provider="local_mock"',
          "-c",
          'model_providers.local_mock={name="local_mock",base_url="' +
            url +
            '/v1",wire_api="responses"}',
          "-m",
          "gpt-5.4",
          "$pstack:" + name + " fixture-393",
        ]
      : [
          "-p",
          "/pstack:" + name + " fixture-393",
          "--no-session-persistence",
          "--tools",
          "",
        ];
    const pending = promisify(execFile)(host, args, {
      cwd: env.HOME,
      env: { ...env, ANTHROPIC_AUTH_TOKEN: "mock", ANTHROPIC_BASE_URL: url },
      timeout: 30000,
    });
    pending.child.stdin.end();
    const result = await pending;
    assert.match(result.stdout, /OK/);
    assert.ok(loaded, host + " did not load the installed body of " + name);
    console.log(
      host,
      name,
      "full installed body present in local model request",
    );
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
