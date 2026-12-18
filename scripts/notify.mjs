import { appendFileSync } from "node:fs";
import { github, incident, run, redact } from "./github.mjs";
import { readOnly } from "./control.mjs";
const env = process.env;
if (env.GITHUB_REF !== "refs/heads/main" || readOnly(env.MODE))
  throw Error("Write denied");

const failed =
  env.CHECK !== "success" ||
  (["withdraw", "propose", "pause"].includes(env.ACTION) &&
    env.WRITE !== "success");
const data = {
  mode: env.MODE,
  run,
  version: env.VERSION,
  snapshot: env.SNAPSHOT,
  action: failed ? "failure" : env.ACTION,
  detail:
    (env.WRITE === "failure"
      ? "写入分支或 PR"
      : env.STAGE || "安装依赖或读取来源") +
    " · " +
    (env.ERROR_DETAIL || "请检查失败步骤"),
};
try {
  if (env.RISK)
    await incident(github(), {
      ...data,
      risk: true,
      action: "failure",
      detail: "上游回滚涉及已发布标签 " + env.RISK,
    });
  await incident(github(), data);
} catch (e) {
  appendFileSync(
    env.GITHUB_STEP_SUMMARY,
    "报告故障失败，请检查 issues: write · " +
      redact(e.message) +
      " · " +
      run +
      "\n",
  );
  throw e;
}
