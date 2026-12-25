import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { spawn } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { maestroIdentityAt } from "./identity-folder.ts";

let tmp: string;
let env: NodeJS.ProcessEnv;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nw-ident-"));
  env = { DIGISMITH_DEPOT_DIR: tmp };
  fs.mkdirSync(path.join(tmp, "identities"));
});
afterEach(() => fs.rmSync(tmp, { recursive: true, force: true }));

const card = (file: string, folder: string) =>
  fs.writeFileSync(path.join(tmp, "identities", file), `id: x\nname: X\nproject: P\nfolder: ${folder}\nrole: maestro\n`);

describe("maestroIdentityAt", () => {
  it("is true when exactly one card names the root", () => {
    card("digismith-maestro.yml", "/w/DigiSmith");
    card("emma-maestro.yml", "/w/emma");
    expect(maestroIdentityAt("/w/DigiSmith", env)).toBe(true);
  });
  it("is false for no card, two cards, a null root or no identities folder", () => {
    expect(maestroIdentityAt("/w/DigiSmith", env)).toBe(false);
    card("a.yml", "/w/DigiSmith");
    card("b.yml", "/w/DigiSmith");
    expect(maestroIdentityAt("/w/DigiSmith", env)).toBe(false);
    expect(maestroIdentityAt(null, env)).toBe(false);
    expect(maestroIdentityAt("/w/DigiSmith", { DIGISMITH_DEPOT_DIR: path.join(tmp, "none") })).toBe(false);
  });
  it("ignores files that are not .yml and a trailing slash in the card", () => {
    fs.writeFileSync(path.join(tmp, "identities", "notes.txt"), "folder: /w/DigiSmith\n");
    card("m.yml", "/w/DigiSmith/");
    expect(maestroIdentityAt("/w/DigiSmith", env)).toBe(true);
  });
  it("a session card gives maestro to its own Desktop session only, and never stands for the folder", () => {
    const own = (f: string, s: string) => fs.writeFileSync(path.join(tmp, "identities", f), `folder: /w/S\nsession: ${s}\n`);
    own("a.yml", "local_a");
    own("b.yml", "local_b");
    const desk = (id: string, entry = "claude-desktop") => ({ ...env, CLAUDE_CODE_ENTRYPOINT: entry, CLAUDE_CODE_HOST_SESSION_ID: id });
    expect(maestroIdentityAt("/w/S", desk("local_a"))).toBe(true);
    expect(maestroIdentityAt(null, desk("local_b"))).toBe(true);
    expect(maestroIdentityAt("/w/S", desk("local_x"))).toBe(false);
    expect(maestroIdentityAt("/w/S", desk("local_a", "sdk-cli"))).toBe(false);
    expect(maestroIdentityAt("/w/S", env)).toBe(false);
    card("folder.yml", "/w/S");
    expect(maestroIdentityAt("/w/S", desk("local_x"))).toBe(true);
  });
  it("a claude started inside a session is not that Maestro", async () => {
    fs.writeFileSync(path.join(tmp, "identities", "a.yml"), "folder: /w/S\nsession: local_a\n");
    const kid = spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], { env: { ...process.env, CLAUDE_CODE_CHILD_SESSION: "1" } });
    try {
      await new Promise((r) => kid.once("spawn", r));
      const e = { ...env, CLAUDE_CODE_ENTRYPOINT: "claude-desktop", CLAUDE_CODE_HOST_SESSION_ID: "local_a" };
      expect(maestroIdentityAt("/w/S", e)).toBe(true);
      expect(maestroIdentityAt("/w/S", { ...e, CLAUDE_PID: String(kid.pid) })).toBe(false);
    } finally {
      kid.kill();
    }
  });
  it("reads quoted folder values and drops a trailing comment", () => {
    fs.writeFileSync(path.join(tmp, "identities", "dq.yml"), 'folder: "/w/A"\n');
    fs.writeFileSync(path.join(tmp, "identities", "sq.yml"), "folder: '/w/B'\n");
    fs.writeFileSync(path.join(tmp, "identities", "cm.yml"), "folder: /w/C  # main\n");
    expect(maestroIdentityAt("/w/A", env)).toBe(true);
    expect(maestroIdentityAt("/w/B", env)).toBe(true);
    expect(maestroIdentityAt("/w/C", env)).toBe(true);
  });
});
