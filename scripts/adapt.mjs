import { read, write, files } from "./files.mjs";
import { join } from "node:path";
import { parse } from "yaml";

export function adapt(root, host) {
  const codex = host === "codex";
  const policy = read("adapters/policy.md");
  const adapter = "docs/harness/" + host + ".md";
  const get = (file) => read(join(root, file));
  const put = (file, value) => write(join(root, file), value);
  let mapping = get(adapter);
  if (!codex) {
    put(
      "docs/harness/claude-code/sessions.mjs",
      read("adapters/claude-code/sessions.mjs"),
    );
    mapping = mapping.replace(
      /^\| Transcripts in .*$/m,
      "| Transcripts | Run `node <pstack>/docs/harness/claude-code/sessions.mjs --cwd <absolute-project>`, then add `--id <session> --read` to read matching rows only. Treat absent activity as unverified. |",
    );
    mapping = mapping
      .replace(/^\| The .model:.*$/m, "")
      .replace(
        /## Models[\s\S]*?## Paths/,
        read("adapters/claude-code/models.md") + "\n## Paths",
      );
  }
  put(adapter, policy + "\n" + mapping);
  for (const file of files(join(root, "agents")).filter((f) =>
    f.endsWith(".md"),
  )) {
    const path = "agents/" + file;
    const text = get(path).replace(/^(is_background|model):.*\n/gm, "");
    const header = text.match(/^---\n([\s\S]*?)\n---\n/);
    if (!header) throw new Error("Invalid agent " + file);
    const { name, description } = parse(header[1]);
    const instructions =
      "Read " +
      adapter +
      " under the installed pstack root supplied by the parent. If missing, request that path. Use only this package.\n\n" +
      text
        .slice(header[0].length)
        .replace(
          /With no path,.*?If no such file exists, stop and tell your parent\./,
          "If the path is missing, stop and tell your parent.",
        );
    put(path, header[0] + instructions);
    if (codex)
      put(
        path.replace(/md$/, "toml"),
        Object.entries({
          name,
          description,
          developer_instructions: instructions,
        })
          .map(([k, v]) => k + " = " + JSON.stringify(v))
          .join("\n") + "\n",
      );
  }
  put("README.md", read("adapters/README.md"));
  put("docs/guide/01-setup.md", read("adapters/README.md"));
  const help = "skills/poteto-help/SKILL.md";
  put(
    help,
    get(help)
      .replace(
        /## Get set up[\s\S]*?## Pick a skill/,
        "## Get set up\n\nUse the [installed guide](../../README.md). Setup is optional. Use the current host’s namespace. Select poteto-mode explicitly for each task.\n\n## Pick a skill",
      )
      .replace(
        "and mention once that a Custom Mode keeps it on",
        "and describe explicit selection for new tasks",
      ),
  );
  const worker = "skills/poteto-mode/worker.md";
  put(
    worker,
    "Read [host rules](../../" +
      adapter +
      ") first. They take precedence over all task defaults below. If an operation lacks authorization, return the pending action to the parent.\n\n" +
      get(worker),
  );
  const setup = "skills/setup-pstack/SKILL.md";
  put(setup, get(setup).split("# Setup pstack")[0] + read("adapters/setup.md"));
  const mode = "skills/poteto-mode/";
  for (const file of files(join(root, mode + "playbooks"))) {
    const path = mode + "playbooks/" + file;
    let text = get(path);
    if (file === "opening-a-pr.md")
      text = text.replace(
        "Invoked at the end of every other playbook.",
        "Only run with explicit authorization to publish this PR. Otherwise finish locally.",
      );
    if (file === "worktree-cleanup.md") text = read("adapters/cleanup.md");
    put(
      path,
      "Follow the [host rules](../../../" +
        adapter +
        ") throughout. Require explicit scope for push, PR creation and merge.\n\n" +
        text,
    );
  }
  put(
    mode + "SKILL.md",
    get(mode + "SKILL.md").replace(
      /\*\*Defaults for every [\s\S]*?(?=\*\*Fresh subagents)/,
      read("adapters/roles.md") + "\n",
    ),
  );
  const bot = "skills/make-bot-ui/SKILL.md";
  put(
    bot,
    get(bot).replace(
      /## Create the webhook routine[\s\S]*?(?=## Handle the webhook wake)/,
      "## Host capability limits\n\nCursor Automations are unavailable here. Do not request secrets, create a webhook, install software or expose a service. Offer a local UI design and mark the live integration unavailable. The event format below is reference material only.\n\n",
    ),
  );
  put(mode + "scripts/bootstrap.ts", read("adapters/bootstrap.ts"));
  const audit = mode + "scripts/worktree-audit.sh";
  put(
    audit,
    get(audit)
      .replace(
        /# The base drives[\s\S]*?\nesac\n/,
        'echo "Local refs only. Verify freshness separately before cleanup." >&2\n',
      )
      .replace(/# Transcripts dir:[\s\S]*?now=\$\(date/, "now=$(date")
      .replace(
        /\t# Most recent chat[\s\S]*?(?=\tprintf "%s\\t)/,
        '\tlast="-"\n\tcase "$dirty" in clean) case "$pr" in */open|*/draft) bucket=hold-open-pr ;; *) bucket=review ;; esac ;; *) bucket=hold-wip ;; esac\n\n',
      )
      .replaceAll("print $2", "print substr($0,10)")
      .replace(
        'porcelain=$(git -C "$wt" status --porcelain 2>/dev/null)',
        'porcelain=$(git --no-optional-locks -C "$wt" status --porcelain --ignored 2>/dev/null) || porcelain=UNKNOWN',
      )
      .replace(
        'if [ -z "$porcelain" ]',
        'if [ "$porcelain" = UNKNOWN ]; then dirty=unknown\n\telif [ -z "$porcelain" ]',
      ),
  );
}
