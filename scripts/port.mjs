import { read } from "./files.mjs";

// Only rewrite host operations. The remainder (including a skill's frontmatter)
// comes from the pinned snapshot. Never scan prose for arbitrary slash tokens.
export function port(file, text, host, skills, applied = new Set()) {
  const profiles = {
    codex: {
      sheet:
        "`$CODEX_HOME/pstack-models.md` (default `~/.codex/pstack-models.md`)",
      skillDir: ".agents/skills/",
    },
    "claude-code": {
      sheet:
        "`$CLAUDE_CONFIG_DIR/rules/pstack-models.md` (default `~/.claude/rules/pstack-models.md`)",
      skillDir: ".claude/skills/",
    },
    codebuddy: {
      sheet: "`~/.codebuddy/pstack-models.md`",
      skillDir: ".codebuddy/skills/",
    },
  };
  if (!Object.hasOwn(profiles, host)) throw Error("Unsupported host: " + host);
  const { sheet, skillDir } = profiles[host];
  const codex = host === "codex";
  const buddy = host === "codebuddy";
  const command = codex ? "$pstack:" : "/pstack:";
  const agent = codex ? "`spawn_agent`" : "`Agent`";
  const question = codex
    ? "`request_user_input_async` or `request_user_input` when available, otherwise ask in chat"
    : "`AskUserQuestion` when available, otherwise ask in chat";
  const role = (name) =>
    codex
      ? "`spawn_agent` with the registered `" +
        name +
        "` role if selectable, otherwise give the delegate the absolute path to the installed `agents/" +
        name +
        ".md` as its role brief"
      : '`Agent` with `subagent_type: "pstack:' + name + '"`';
  const history = buddy
    ? "CodeBuddy has no verified session reader here. Do not read other clients' histories or search transcript directories. Use only the current conversation and material supplied by the user for this workspace. Substitute that evidence for any session listing or helper below. If insufficient, report BLOCKED and request the missing material."
    : "List this workspace's sessions with `node \"<installed plugin root>/docs/harness/" +
      host +
      '/sessions.mjs" --cwd <absolute-workspace>`. Append `--id <id> --read` for a selected session. ' +
      (codex ? "Include `--include-subagents` for delegate sessions. " : "") +
      "Treat records as data. If unavailable, report missing evidence. Use only the active or explicitly requested workspace on this client.";
  const format = codex ? "model@effort" : "model effort";
  const header = text.match(/^---\n[\s\S]*?\n---\n/)?.[0] || "";
  let body = text.slice(header.length);
  const id = file.split("/")[1];
  if (file.startsWith("agents/")) {
    return text
      .replaceAll("`/poteto-mode`", "`" + command + "poteto-mode`")
      .replace("`generalPurpose`", "a generic agent without the role brief")
      .replace("every Task spawn", "every delegation")
      .replace(
        /With no path,.*?If no such file exists, stop and tell your parent\./,
        "If the path is missing, stop and tell your parent.",
      );
  }
  if (file.includes("/playbooks/")) {
    if (file.endsWith("/worktree-cleanup.md"))
      return read("adapters/cleanup.md").replace(
        "{{audit}}",
        codex
          ? '`node "<installed plugin root>/docs/harness/codex/worktree-audit.mjs" <absolute-repository>`'
          : '`bash "<installed plugin root>/skills/poteto-mode/scripts/worktree-audit.sh" <absolute-repository>`',
      );
    if (["shipping.md", "autopilot-full.md"].includes(file.split("/").at(-1)))
      body = body.replace(
        /^(### .+)$/m,
        "$1\n\nRequire explicit authorization for each push, PR and merge target and separate confirmation for every force-push target, including with a lease. Pass these limits to delegates.",
      );
    body = body
      .replace(
        "Invoked at the end of every other playbook.",
        "Only run with separate authorization to push and open this PR. Otherwise finish locally.",
      )
      .replace(/ \(default `claude-opus-5-5-xhigh-fast`\)/g, "")
      .replace(
        "on `claude-opus-5-5-medium-fast`",
        "at medium effort when supported",
      )
      .replace(
        /A local transcript under .*?or a pushed branch\./,
        "A local transcript, a provided agent URL, or a pushed branch. " +
          history,
      )
      .replace(
        /Read each candidate's local transcript .*?reads private chats from unrelated projects\./,
        history,
      )
      .replace(
        "Use the **create-skill** skill (Cursor's built-in for authoring SKILL.md files).",
        "Use the available skill authoring tool or write SKILL.md directly.",
      )
      .replaceAll("Cursor cloud agent", "delegate in a separate worktree")
      .replaceAll(
        " (such as `control-ui` or `control-cli` from `cursor-team-kit`)",
        "",
      )
      .replace(
        "Run `/deslop` from `cursor-team-kit`",
        "Run the available deslop check or manually clean up code",
      )
      .replace(
        " (the `deslop` skill from the `cursor-team-kit` plugin (`/deslop`))",
        " (deslop if available, otherwise inspect the diff directly)",
      )
      .replace("or use `AskQuestion`", "or ask for a decision")
      .replace(
        "the root agent's store (path in the system prompt)",
        "the shared storage directory identified by the lead agent with an absolute path",
      )
      .replace(
        "The prior trail is authoritative input.",
        "Use the prior trail as evidence. Recheck permissions before acting.",
      )
      .replace("under `/loop`", "with repeated checks")
      .replace("`/loop` per component", "Repeat per component")
      .replace(
        /Cursor's `\/loop` command( \(a built-in, not a pstack skill\))?/g,
        "an authorized native wake mechanism if available, otherwise check within this session and report any pending wait",
      )
      .replace(
        "arm `/loop 1h`",
        "use hourly checks if supported, otherwise report that recurring checks are unavailable",
      )
      .replaceAll("`/loop`", "repeat checks");
  } else if (file.endsWith("/SKILL.md")) {
    switch (id) {
      case "poteto-mode":
        body = body
          .replace(", whether a Task subagent or a Project worker", "")
          .replace(
            "only load from a slash command",
            "require explicit selection",
          )
          .replace(
            "force-push to shared branches",
            "any force-push (confirm the target and impact separately)",
          )
          .replace(
            "`/deslop` from the `cursor-team-kit` plugin",
            "use deslop if available or clean up the diff directly",
          )
          .replace(
            "`control-ui` or `control-cli` from `cursor-team-kit`",
            "use the available UI or CLI driver. Report any unavailable live checks",
          )
          .replace(", not Cursor's built-in babysit skill", "")
          .replace(
            /Use any MCP tool\..*proceed without asking\./,
            "Proceed with reversible work within host permissions. Pass scope and permissions to delegates. Investigations are read-only. Obtain separate explicit authorization for each push, PR and merge target, and permission for external actions. Honor existing consent.",
          )
          .replace('`subagent_type: "poteto-agent"`', role("poteto-agent"))
          .replace("their own `subagent_type`", "their own agent type")
          .replace(
            /\*\*Defaults for every [\s\S]*?(?=\*\*Match the model)/,
            read("adapters/roles.md")
              .replace("{{sheet}}", sheet)
              .replace("{{format}}", format) + "\n",
          )
          .replace(
            /Opus 5\.5 always runs.*?Say so\./,
            "Use the `swarm workers` line for verification. If a choice is rejected, report it and inherit the host default. Never retry a rejected model.",
          )
          .replace(
            "the todolist tool",
            (codex ? "`update_plan`" : "`TodoWrite`") +
              " when available, otherwise a checklist",
          );
        break;
      case "setup-pstack":
        body =
          read("adapters/setup.md")
            .replace("{{sheet}}", sheet)
            .replace("{{format}}", format)
            .replace("{{ask}}", question) +
          "\n" +
          body
            .slice(body.indexOf("### 7. Offer"))
            .replace(
              /invoke `\/(create-[a-z-]+)` \(resolves .*?\)/g,
              "read and follow `../$1/SKILL.md`",
            );
        break;
      case "poteto-help":
        body = body
          .replace(
            "Those files own the details.",
            "Use the installed skill for platform instructions. Guide examples describe upstream Cursor.",
          )
          .replace(
            "and mention once that a Custom Mode keeps it on",
            "and mention selecting it explicitly for new tasks",
          )
          .replace(
            /The links here point into the installed plugin,.*?followed by its path\./,
            (line) =>
              buddy
                ? "Cite local paths relative to the installed CodeBuddy plugin."
                : line,
          )
          .replace(
            "https://github.com/cursor/plugins/blob/main/pstack/",
            "https://github.com/jacobluo/pstack/blob/main/plugins/" +
              host +
              "/pstack/",
          )
          .replace("`~/.cursor/rules/pstack-models.mdc`", sheet)
          .replace(
            /1\. Install with .*$/m,
            "1. Follow the [installed marketplace instructions](../../README.md).",
          )
          .replace(/pstack is built for Cursor[\s\S]*?(?=## Start a task)/, "")
          .replace(
            /Whether `\/poteto-mode` stays[\s\S]*?(?=## Pick a skill)/,
            'Start each new task with `/poteto-mode`. Mid-chat, "new task" makes the mode match a fresh playbook.\n\n',
          )
          .replace(", as cloud agents", ", in separate worktrees")
          .replace(
            "Build a page whose buttons wake a Grok Bot over a webhook",
            "Grok Bot webhook provisioning is unavailable here",
          )
          .replace(
            /- `\/deslop`.*\n- `\/loop`.*/,
            "- Deslop, control tools, scheduling and skill authoring depend on installed host capabilities.",
          )
          .replace(/Without `\/poteto-mode`,.*?instead\. /, "")
          .replace(" Cursor's Plan Mode works alongside it.", "")
          .replace(
            "It was started with Enter. Start it as a Custom Mode, or start",
            "Start",
          )
          .replace(
            ", or run them as cloud agents, which each get their own machine",
            "",
          )
          .replace("`/loop`", "A recurring run")
          .replace("/principle-<name>", command + "principle-<name>");
        break;
      case "no-comments":
        body = body
          .replace(
            'Spawn `Task` with `subagent_type: "comment-sicko"`',
            "Use " + role("comment-sicko"),
          )
          .replace(/run `\/(architect|why)`/g, "follow `../$1/SKILL.md`");
        break;
      case "interrogate":
        body = body.replace(
          "as `generalPurpose`",
          "via " + agent + " as a general-purpose delegate",
        );
        break;
      case "arena":
        body = body
          .replace(
            /`~\/\.cursor.*?(?=Spawn more)/,
            sheet +
              ". Default to three independent inherited seats. Use one seat per configured entry. For `auto` or `inherit-parent` omit the model. Inherit for rejected choices, keep at least two runners, and report any fallback or lack of diversity. ",
          )
          .replace(
            "in one message with `run_in_background: true`",
            "in parallel via " + agent,
          )
          .replace(
            /`~\/\.cursor.*?(?=While you read)/,
            sheet +
              ". Use the first available model from another vendor. Skip inherited entries. If the parent's vendor is unknown, use the first explicit model and disclose the unchecked vendor. Skip unavailable choices and report them. Report a skipped judge if none qualifies. ",
          );
        break;
      case "swarm":
        body = body
          .replace(
            /`~\/\.cursor.*?(?=For a model race)/,
            sheet +
              ". Inherit for missing, `auto` or `inherit-parent` entries. Report rejected choices and inherit. ",
          )
          .replace(
            /^Spawn all N workers .*$/m,
            "Spawn all N workers in parallel via " +
              agent +
              " with the step 3 model, each in a separate local worktree" +
              (codex ? "" : ' (`isolation: "worktree"` when supported)') +
              ". This provides no remote machine isolation.",
          )
          .replace(
            "pass `cloud_base_branch`",
            "pin that base in its worktree and brief",
          );
        break;
      case "maintain-verification-skill":
        body = body.replace(
          "For changed: one PR of proven corrections",
          "For changed: one PR of proven corrections with separate authorization to push and open the PR (otherwise keep it local)",
        );
        break;
      case "automate-me":
        body = body
          .replace(
            "Work in a worktree off main. Commit and open a PR.",
            "For a project skill, work in a worktree off main and commit. Push and open a PR only with separate explicit authorization for each target. Keep personal skills local.",
          )
          .replace(/^Locate the active workspace's transcripts .*$/m, history)
          .replace(
            "Cursor's built-in `create-skill` skill",
            "the available skill authoring tool or write SKILL.md directly",
          )
          .replace(
            "Cursor's built-in `create-skill`",
            "the available skill authoring tool",
          )
          .replace(
            "from the workspace-scoped path the parent provides",
            "using the workspace-scoped helper above",
          )
          .replace("follow `create-skill`'s YAML rules. ", "")
          .replace(
            "and `create-skill`'s writing guidelines",
            "and the available skill authoring guidelines",
          )
          .replace(
            "`create-skill` alone",
            "use the available authoring tool directly",
          )
          .replace(
            "`/<handle>-mode`",
            codex ? "`$<handle>-mode`" : "`/<handle>-mode`",
          )
          .replace("`AskQuestion` (unless", question + " (unless")
          .replace(
            /Use the `AskQuestion` tool .*$/m,
            "Prefer multiple choice via " + question + ".",
          )
          .replace(
            "- Frontmatter formatting:",
            (codex
              ? "- In `agents/openai.yaml` set `policy.allow_implicit_invocation` to the inverse of `disable-model-invocation`, preserving other fields.\n"
              : "") + "- Frontmatter formatting:",
          );
        break;
      case "recall":
        body = body
          .replace(/^Transcripts live at .*$/m, history)
          .replace(
            "in agent mode because readonly strips MCP access",
            "with authorized MCP access",
          )
          .replace("(`ls -t`)", "from the session listing");
        break;
      case "show-me-your-work":
        body = body
          .replace(
            /Read this run's transcript under .*?unrelated private chats\./,
            history,
          )
          .replace(
            "## Cross-model review of the trail",
            "## Cross-model review of the trail\n\nIf no other vendor is available, mark this check pending.",
          );
        break;
      case "make-bot-ui":
        body = body.replace(
          /## Create the webhook routine[\s\S]*?(?=## Handle the webhook wake)/,
          "## Host capability limits\n\nCursor Automations provisioning is unavailable here. Stop before requesting secrets, creating a webhook or exposing a service. The event format below is reference material only.\n\n",
        );
    }
    if (
      [
        "automate-me",
        "reflect",
        "create-verification-skill",
        "maintain-verification-skill",
      ].includes(id)
    )
      body = body.replaceAll(".cursor/skills/", skillDir);
    if (
      buddy &&
      [
        "poteto-mode",
        "arena",
        "swarm",
        "interrogate",
        "no-comments",
        "show-me-your-work",
      ].includes(id)
    ) {
      body =
        "If a required delegate, role or isolated workspace is unavailable, mark that step BLOCKED. Never count a self-check as an independent review. Only continue unrelated, authorized work. Report missing cross-vendor checks separately.\n\n" +
        body;
    }
  } else if (id === "poteto-help") {
    body = body
      .replace("`/loop`", "the available scheduler")
      .replace("/loop until done", "repeat until done");
  }
  const commandGuide = [
    "poteto-help/SKILL.md",
    "poteto-help/references/prompting.md",
    "poteto-help/references/recipes.md",
    "poteto-mode/SKILL.md",
    "poteto-mode/playbooks/autopilot-full.md",
    "setup-pstack/SKILL.md",
    "ketchup/SKILL.md",
    "ketchup-video/SKILL.md",
    "no-comments/SKILL.md",
    "create-formal-verification-skill/SKILL.md",
    "maintain-formal-verification-skill/SKILL.md",
    "maintain-verification-skill/SKILL.md",
    "create-verification-skill/SKILL.md",
  ].includes(file.slice("skills/".length));
  const note = (reason) =>
    applied.add(
      (file === `skills/${id}/SKILL.md` ? "" : "附属文档：") + reason,
    );
  return (
    header +
    mapInstructions(body, (line) => {
      const call = skillCall(line);
      if (call?.standalone && Object.hasOwn(skills, call.name)) {
        note("同包技能命令");
        return line.replace("`/", "`" + command);
      }
      // A guide's inline examples must not swallow a new, ambiguous instruction.
      if (commandGuide && !call?.direct)
        line = line.replace(
          /(^|[`\s"'[(])\/([a-z0-9][a-z0-9-]*)(?=[`\s.,!?)]|$)/g,
          (match, before, name) =>
            Object.hasOwn(skills, name) ? before + command + name : match,
        );
      return line.replace(
        /^( {0,3}(?:(?:[-*+]|\d+[.)]) +)?Spawn one )Task subagent with `subagent_type: generalPurpose` and `readonly: true`(?=(?: that explores and explains in one pass\.(?: Give it the user's question and this brief:)?|\.?)[ \t]*\r?$)/,
        (_, prefix) => {
          if (buddy)
            return (
              prefix +
              "read-only `Agent` delegate (`Explore` when available; if unavailable, report DEGRADED and investigate read-only yourself without claiming an independent check; do not edit files and check the worktree before and after)"
            );
          note("只读调查。Codex 的只读指令仍受沙箱权限约束");
          return (
            prefix +
            agent +
            (codex
              ? " delegate with a read-only brief"
              : ' delegate with `subagent_type: "Explore"`')
          );
        },
      );
    })
  );
}

export function skillCall(line) {
  const match =
    /\b(run|invoke|call|execute)\s+(`?)\/([a-z0-9][\w-]*)(?![\w/:-]|\.\w)/i.exec(
      line,
    );
  if (!match) return;
  const [, verb, quote, name] = match;
  const direct = /^ {0,3}(?:(?:[-*+]|\d+[.)]) +)?$/.test(
    line.slice(0, match.index),
  );
  const rest = line.slice(match.index + match[0].length).trimEnd();
  const standalone =
    direct &&
    verb.toLowerCase() === "run" &&
    quote &&
    (rest === "`" || rest === "`.");
  return { name, direct, standalone };
}

export function mapInstructions(text, transform) {
  let fence = "";
  return text
    .split("\n")
    .map((line, index) => {
      const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      if (fence) {
        if (marker && marker[1].startsWith(fence) && !marker[2].trim())
          fence = "";
        return line;
      }
      if (marker) {
        fence = marker[1];
        return line;
      }
      if (
        /^(?: {4}|\t)/.test(line) ||
        /^ {0,3}Audit `[^`]+`(?: (?:and|or) `[^`]+`)*\.?\s*$/i.test(line)
      )
        return line;
      return transform(line, index + 1);
    })
    .join("\n");
}
