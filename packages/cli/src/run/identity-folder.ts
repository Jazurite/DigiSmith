// packages/cli/src/run/identity-folder.ts
// Does a Maestro identity card name this Desktop session, or exactly one folder card name this root (DGS-411)?
// Same rule as findBySession and findByFolder in scripts/identity.ts. A line regex, no YAML parser: the hook must stay fast.
import * as fs from "node:fs";
import * as path from "node:path";
import { isNestedSession } from "./nested.ts";
import { depotDir } from "./paths.ts";

const strip = (p: string): string => (p.length > 1 ? p.replace(/[\\/]+$/, "") : p);

// One pair of surrounding quotes and a trailing " # comment" come off the raw value.
function cardValue(raw: string): string {
  const v = raw.replace(/\s+#.*$/, "").trim();
  const q = /^(["'])(.*)\1$/.exec(v);
  return q ? q[2] : v;
}

export function maestroIdentityAt(root: string | null, env: NodeJS.ProcessEnv): boolean {
  const dir = path.join(depotDir(env), "identities");
  let files: string[];
  try { files = fs.readdirSync(dir).filter((f) => f.endsWith(".yml")); } catch { return false; }
  const host = env.CLAUDE_CODE_ENTRYPOINT === "claude-desktop" ? env.CLAUDE_CODE_HOST_SESSION_ID : undefined;
  let hits = 0;
  let own = 0;
  for (const f of files) {
    try {
      const text = fs.readFileSync(path.join(dir, f), "utf8");
      const s = /^session:\s*(.+?)\s*$/m.exec(text);
      if (s) { // a session's own card never stands for the folder
        if (host && cardValue(s[1]) === host) own++;
        continue;
      }
      const m = /^folder:\s*(.+?)\s*$/m.exec(text);
      if (m && root !== null && strip(cardValue(m[1])) === strip(root)) hits++;
    } catch { /* unreadable card: not a match */ }
  }
  if (!(own > 0 ? own === 1 : hits === 1)) return false;
  return !(host && isNestedSession(env)); // asked last: only a match costs the ps call
}
