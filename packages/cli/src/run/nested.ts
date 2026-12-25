// packages/cli/src/run/nested.ts
// node:child_process loads only when it is needed: the hook must stay fast.
// A claude started from inside a session (claude -p in its shell) inherits the session's host id and entrypoint.
// Every hook sees CLAUDE_CODE_CHILD_SESSION, so only the claude process's own start environment tells them apart.
export function isNestedSession(env: NodeJS.ProcessEnv): boolean {
  if (!env.CLAUDE_PID || !/^\d+$/.test(env.CLAUDE_PID)) return false;
  const cp = process.getBuiltinModule("node:child_process") as typeof import("node:child_process");
  const r = cp.spawnSync("ps", ["eww", "-o", "command=", "-p", env.CLAUDE_PID], { encoding: "utf8", timeout: 2000, maxBuffer: 8 * 1024 * 1024 });
  return r.status === 0 && /\sCLAUDE_CODE_CHILD_SESSION=1(\s|$)/.test(r.stdout);
}
