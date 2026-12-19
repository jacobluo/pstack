import { setTimeout as wait } from "node:timers/promises";
import { readOnly } from "./control.mjs";
export const bot = "github-actions[bot]";
export const run =
  "https://github.com/" +
  process.env.GITHUB_REPOSITORY +
  "/actions/runs/" +
  process.env.GITHUB_RUN_ID;
export const redact = (s) =>
  String(s)
    .replace(/(?:proxy-)?authorization\s*[:=][^\r\n]*/gi, "[已隐藏]")
    .replace(
      /(?:bearer\s+|(?:secret|token|password|authorization)\s*[=:]\s*)\S+|gh[pousr]_\w+|github_pat_\w+|https?:\/\/[^\s/]+@/gi,
      "[已隐藏]",
    )
    .replace(/[<>@`\r\n]/g, " ")
    .slice(0, 500);
export async function retry(
  request,
  sleep = async (ms) => {
    await wait(ms);
  },
  recover = null,
) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await request();
    } catch (e) {
      if (!e.temporary || attempt === 3) throw e;
      await sleep(Math.max(e.delay || 0, 1000 * 2 ** attempt));
      if (recover) {
        const found = await recover();
        if (found) return found;
      }
    }
  }
}
export function github(
  repo = process.env.GITHUB_REPOSITORY,
  token = process.env.GH_TOKEN,
  fetcher = fetch,
  sleep = undefined,
) {
  const url = "https://api.github.com/repos/" + repo + "/";
  const request = async (method, path, body = undefined, recover = null) =>
    retry(
      async () => {
        let res;
        try {
          res = await fetcher(url + path, {
            method,
            body: JSON.stringify(body),
            headers: {
              Accept: "application/vnd.github+json",
              Authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            signal: AbortSignal.timeout(45000),
            redirect: "error",
          });
        } catch {
          throw Object.assign(Error("Network error " + method + " " + path), {
            temporary: method !== "POST" || !!recover,
          });
        }
        if (!res.ok) {
          const limited = res.headers.get("x-ratelimit-remaining") === "0";
          const delay =
            Number(res.headers.get("retry-after")) * 1000 ||
            (limited
              ? Number(res.headers.get("x-ratelimit-reset")) * 1000 - Date.now()
              : 0);
          throw Object.assign(
            Error(method + " " + path + " HTTP " + res.status),
            {
              status: res.status,
              delay,
              temporary:
                (method !== "POST" || !!recover) &&
                (res.status >= 500 ||
                  [408, 429].includes(res.status) ||
                  (res.status === 403 && (limited || delay > 0))),
            },
          );
        }
        return res.status === 204 ? true : res.json();
      },
      sleep,
      recover,
    );
  const get = (path) => request("GET", path);
  const list = async (path) => {
    const all = [];
    for (let page = 1; ; page++) {
      const batch = await get(
        path + (path.includes("?") ? "&" : "?") + "per_page=100&page=" + page,
      );
      all.push(...batch);
      if (batch.length < 100) return all;
    }
  };
  return {
    get,
    list,
    patch: (p, b) => request("PATCH", p, b),
    put: (p, b) => request("PUT", p, b),
    post: (p, b, recover) => request("POST", p, b, recover),
    remove: (p) => request("DELETE", p),
    repo,
  };
}
export async function ticket(
  api,
  { key, title = "", detail = "", labels = [], run, resolved = undefined },
) {
  if (typeof key !== "string" || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(key))
    throw Error("Invalid ticket key");
  const plain = (value) => redact(value).replace(/[\[\]]/g, " ");
  title = redact(title || key).slice(0, 200);
  detail = "`" + plain(detail || "请检查运行日志") + "`";
  if (
    !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+$/.test(run)
  )
    run = "运行链接不可用";
  const marker = `<!-- pstack-ticket:${key} -->`;
  const end = "<!-- /pstack-ticket -->";
  const lookup = async () => {
    const state = resolved === true ? "open" : "all";
    const issues = await api.list(
      `issues?state=${state}&creator=${encodeURIComponent(bot)}`,
    );
    const matches = issues.filter(
      (i) =>
        !i.pull_request && i.user?.login === bot && i.body?.includes(marker),
    );
    return matches.find((i) => i.state === "open") ?? matches[0];
  };
  const old = await lookup();
  if (resolved === true) {
    if (!old) return;
    return api.patch("issues/" + old.number, {
      state: "closed",
      body: old.body.replace(end, () => `复验通过 · ${run}\n\n${end}`),
    });
  }
  const body = [marker, detail, run, end].join("\n\n");
  if (old) {
    const start = old.body.indexOf(marker);
    const stop = old.body.indexOf(end, start);
    return api.patch("issues/" + old.number, {
      title,
      state: "open",
      body:
        old.body.slice(0, start) +
        body +
        old.body.slice(stop < 0 ? start + marker.length : stop + end.length),
    });
  }
  return api.post(
    "issues",
    { title, body, labels: [...new Set(["auto-managed", ...labels])] },
    lookup,
  );
}
export async function incident(api, data) {
  if (
    readOnly(data.mode) ||
    !["failure", "clean", "propose", "withdraw"].includes(data.action)
  )
    return;
  const risk = Boolean(data.risk);
  const marker = risk
    ? "<!-- pstack-release-risk -->"
    : "<!-- pstack-sync-fault -->";
  const lookup = async () =>
    (
      await api.list("issues?state=open&creator=" + encodeURIComponent(bot))
    ).find(
      (i) =>
        !i.pull_request && i.user.login === bot && i.body?.startsWith(marker),
    );
  const old = await lookup();
  if (data.action !== "failure") {
    if (old && !risk)
      await api.patch("issues/" + old.number, {
        state: "closed",
        body: old.body + "\n\n已恢复 · " + data.run,
      });
    return;
  }
  const time = new Date().toISOString();
  const first = old?.body.match(/首次 (\S+)/)?.[1] || time;
  const count = Number(old?.body.match(/累计 (\d+)/)?.[1] || 0) + 1;
  const title = risk
    ? "[PStack] 已发布版本出现上游回滚风险"
    : "[PStack] 上游同步失败";
  const body = [
    marker,
    "首次 " + first + " · 最近 " + time + " · 累计 " + count,
    "版本与快照 " +
      redact(data.version || "待查") +
      " / " +
      redact(data.snapshot || "待查"),
    redact(data.detail),
    "请核查运行摘要、来源、权限及分支。" +
      (risk
        ? "由维护者决定修复版本，保留原标签。"
        : "原候选可能已过期，修复后执行 sync 或指定快照 retry。"),
    data.run,
  ].join("\n\n");
  if (old) await api.patch("issues/" + old.number, { body });
  else
    await api.post(
      "issues",
      { title, body, labels: [risk ? "upstream-risk" : "upstream-failure"] },
      lookup,
    );
}
