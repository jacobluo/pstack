// Exercise the real clients against a loopback-only model, without credentials.
// Check what the CLI actually inserts into the request, not the mock's reply.
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import assert from "node:assert/strict";
import { read } from "./files.mjs";
import { join } from "node:path";

export async function probe(host, env, cache, name, role = false) {
  const codex = host === "codex";
  const discovery = role && codex;
  const path = role
    ? join(cache, "agents", name + ".md")
    : join(cache, "skills", name, "SKILL.md");
  const expected = discovery
    ? ""
    : read(path)
        .replace(/^---\n[\s\S]*?\n---\n/, "")
        .trim();
  let loaded = false,
    round = 0;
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
    const input = JSON.stringify(payload.input || payload.messages);
    if (discovery) {
      const tools = JSON.stringify([
        payload.tools,
        ...payload.input.filter((i) => i.type === "tool_search_output"),
      ]);
      loaded ||= ["spawn_agent", "poteto-agent", "comment-sicko"].every((t) =>
        tools.includes(t),
      );
    } else {
      const request = role ? JSON.stringify(payload.system) : input;
      loaded ||=
        input.includes("fixture-393") &&
        request?.includes(JSON.stringify(expected).slice(1, -1));
    }
    // Codex can defer the agent schema. Ask only for tool metadata.
    const item =
      discovery && round === 0 && !loaded
        ? {
            type: "tool_search_call",
            execution: "client",
            arguments: { query: "spawn_agent" },
            id: "ts_01",
            call_id: "call_search_01",
            status: "completed",
          }
        : {
            type: "message",
            role: "assistant",
            id: "msg_1",
            status: "completed",
            content: [{ type: "output_text", text: "OK", annotations: [] }],
          };
    const response = {
      id: "resp_" + ++round,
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
          ...(discovery ? ["--enable", "multi_agent"] : []),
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
          discovery ? "fixture-393" : "$pstack:" + name + " fixture-393",
        ]
      : [
          "-p",
          ...(role
            ? ["fixture-393", "--agent", "pstack:" + name]
            : ["/pstack:" + name + " fixture-393"]),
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
    assert.ok(loaded, host + " did not load " + name);
    console.log(
      host,
      name,
      discovery
        ? "both registered roles discovered via spawn_agent"
        : "full installed body present in local model request",
    );
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
