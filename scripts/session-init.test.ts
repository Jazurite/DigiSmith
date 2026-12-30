import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import {
  VOICE_INIT_FILENAME,
  readProfile,
  loadVoiceSummary,
  loadVoiceDigest,
  buildLineagePointer,
  formatBanner,
  buildBanner,
  main,
  isDigismithRepoRoot,
} from "./session-init.ts";
import { resolveMainRoot } from "./lineage-handoff.ts";
import { ConfigError } from "./config-parse.ts";

describe("constants", () => {
  it("locks the documented voice-init filename", () => {
    expect(VOICE_INIT_FILENAME).toBe("voice-init.ts");
  });
});

describe("readProfile", () => {
  let tmpDir: string;
  let dir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "digismith-session-init-test-"));
    dir = path.join(tmpDir, ".digismith");
    fs.mkdirSync(dir);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("returns undefined when no profile is set", () => {
    expect(readProfile(dir)).toBeUndefined();
  });

  it("reads profile from config.yml", () => {
    fs.writeFileSync(path.join(dir, "config.yml"), "profile: emma\n");
    expect(readProfile(dir)).toBe("emma");
  });

  it("falls back to the trimmed content of .digismith/profile", () => {
    fs.writeFileSync(path.join(dir, "profile"), "emma\n");
    expect(readProfile(dir)).toBe("emma");
  });

  it("returns undefined for a whitespace-only old profile file", () => {
    fs.writeFileSync(path.join(dir, "profile"), "   \n");
    expect(readProfile(dir)).toBeUndefined();
  });

  it("throws a ConfigError for an old profile file that is not UTF-8", () => {
    fs.writeFileSync(path.join(dir, "profile"), Buffer.from([0xff, 0xfe]));
    expect(() => readProfile(dir)).toThrow(ConfigError);
  });
});

describe("loadVoiceSummary", () => {
  let tmpDir: string;
  let voiceInitPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "digismith-session-init-test-"));
    voiceInitPath = path.join(tmpDir, "voice-init.ts");
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("returns null when voice-init.ts doesn't exist", async () => {
    expect(await loadVoiceSummary(voiceInitPath)).toBeNull();
  });

  it("returns the resolved string from a real voice-init.ts default export", async () => {
    fs.writeFileSync(
      voiceInitPath,
      "export default async function (): Promise<string | null> { return 'conversational'; }\n",
    );
    expect(await loadVoiceSummary(voiceInitPath)).toBe("conversational");
  });

  it("returns null when the default export itself resolves null", async () => {
    fs.writeFileSync(voiceInitPath, "export default async function (): Promise<string | null> { return null; }\n");
    expect(await loadVoiceSummary(voiceInitPath)).toBeNull();
  });

  it("propagates an error when the default export throws", async () => {
    fs.writeFileSync(
      voiceInitPath,
      "export default async function (): Promise<string | null> { throw new Error('boom'); }\n",
    );
    await expect(loadVoiceSummary(voiceInitPath)).rejects.toThrow("boom");
  });
});

describe("formatBanner", () => {
  it("formats profile only when there's no voice summary", () => {
    expect(formatBanner("emma", null)).toBe("DigiSmith: profile=emma");
  });

  it("appends the voice summary when present", () => {
    expect(formatBanner("emma", "conversational")).toBe("DigiSmith: profile=emma, voices=conversational");
  });
});

describe("isDigismithRepoRoot", () => {
  let tmpDir: string;
  let pluginJsonPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "digismith-session-init-test-"));
    pluginJsonPath = path.join(tmpDir, "plugin.json");
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("returns false when the file doesn't exist", () => {
    expect(isDigismithRepoRoot(pluginJsonPath)).toBe(false);
  });

  it("returns true when the file names the digismith plugin", () => {
    fs.writeFileSync(pluginJsonPath, JSON.stringify({ name: "digismith", version: "1.0.0" }));
    expect(isDigismithRepoRoot(pluginJsonPath)).toBe(true);
  });

  it("returns false when the file names a different plugin", () => {
    fs.writeFileSync(pluginJsonPath, JSON.stringify({ name: "some-other-plugin" }));
    expect(isDigismithRepoRoot(pluginJsonPath)).toBe(false);
  });

  it("returns false for malformed JSON rather than throwing", () => {
    fs.writeFileSync(pluginJsonPath, "{not valid json");
    expect(isDigismithRepoRoot(pluginJsonPath)).toBe(false);
  });
});

function writeNote(root: string, relPath: string): void {
  const full = path.join(root, ...relPath.split("/"));
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, "# Note\n");
}

function initRepo(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: dir });
  spawnSync("git", ["config", "user.email", "test@example.com"], { cwd: dir });
  spawnSync("git", ["config", "user.name", "Test"], { cwd: dir });
  fs.writeFileSync(path.join(dir, "README.md"), "base\n");
  spawnSync("git", ["add", "-A"], { cwd: dir });
  spawnSync("git", ["commit", "-q", "-m", "base commit"], { cwd: dir });
}

describe("buildLineagePointer", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "digismith-session-init-test-"));
    process.env.GIT_CEILING_DIRECTORIES = fs.realpathSync.native(path.dirname(tmpDir));
  });

  afterEach(() => {
    delete process.env.GIT_CEILING_DIRECTORIES;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("returns undefined when there are no notes", () => {
    expect(buildLineagePointer(tmpDir, depotEnv())).toBeUndefined();
  });

  it("names every note in one line", () => {
    writeNote(tmpDir, ".digismith/docs/A/A.1/handoff.md");
    writeNote(tmpDir, ".digismith/docs/K/handoff.md");
    expect(buildLineagePointer(tmpDir)).toBe(
      `DigiSmith: lineage handoff notes in ${path.join(tmpDir, ".digismith", "docs")}: A/A.1, K — read the one matching your session title (get_session self), or say "resume"`,
    );
  });

  const POINTER_TAIL = ` — read the one matching your session title (get_session self), or say "resume"`;
  const depotEnv = () => ({ DIGISMITH_DEPOT_DIR: path.join(tmpDir, "depot") });
  const depotNote = (title: string) => writeNote(path.join(tmpDir, "depot"), `sessions/${path.basename(tmpDir)}/maestros/${title}/note.md`);

  it("names a Maestro note held in the depot", () => {
    depotNote("Scheduling");
    expect(buildLineagePointer(tmpDir, depotEnv())).toBe(
      `DigiSmith: session notes in ${path.join(tmpDir, "depot", "sessions", path.basename(tmpDir), "maestros")}: Scheduling${POINTER_TAIL}`,
    );
  });

  it("combines fallback notes and depot session notes in one line", () => {
    writeNote(tmpDir, ".digismith/docs/A/A.1/handoff.md");
    depotNote("Scheduling");
    expect(buildLineagePointer(tmpDir, depotEnv())).toBe(
      `DigiSmith: lineage handoff notes in ${path.join(tmpDir, ".digismith", "docs")}: A/A.1; ` +
        `session notes in ${path.join(tmpDir, "depot", "sessions", path.basename(tmpDir), "maestros")}: Scheduling${POINTER_TAIL}`,
    );
  });

  it("still names an old-location note that has no depot copy yet", () => {
    writeNote(tmpDir, ".digismith/sessions/Scheduling/note.md");
    expect(buildLineagePointer(tmpDir, depotEnv())).toBe(
      `DigiSmith: session notes not yet moved to the depot, in ${path.join(tmpDir, ".digismith", "sessions")}: Scheduling${POINTER_TAIL}`,
    );
  });

  it("names the shared DigiSmith note at the conductor path, not under maestros", () => {
    writeNote(path.join(tmpDir, "depot"), `sessions/${path.basename(tmpDir)}/digismith-conductor/note.md`);
    depotNote("Scheduling");
    const root = path.join(tmpDir, "depot", "sessions", path.basename(tmpDir));
    expect(buildLineagePointer(tmpDir, depotEnv())).toBe(
      `DigiSmith: session notes in ${path.join(root, "maestros")}: Scheduling; ` +
        `the shared DigiSmith note is ${path.join(root, "digismith-conductor", "note.md")}${POINTER_TAIL}`,
    );
  });

  it("does not list an old-location note once its depot copy exists", () => {
    writeNote(tmpDir, ".digismith/sessions/DigiSmith/note.md");
    depotNote("DigiSmith");
    expect(buildLineagePointer(tmpDir, depotEnv())).not.toContain("not yet moved");
  });

  it("excludes a worker's brief-only session folder", () => {
    fs.mkdirSync(path.join(tmpDir, ".digismith", "sessions", "dgs-161"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, ".digismith", "sessions", "dgs-161", "brief.md"), "# Brief\n");
    expect(buildLineagePointer(tmpDir, depotEnv())).toBeUndefined();
  });

  it("reads the main checkout's notes when resolved from a worktree", () => {
    const main = path.join(tmpDir, "main");
    initRepo(main);
    const wt = path.join(tmpDir, "wt");
    spawnSync("git", ["worktree", "add", "-q", "-b", "wt", wt], { cwd: main });
    writeNote(main, ".digismith/docs/A/A.1/handoff.md");
    writeNote(wt, ".digismith/docs/K/handoff.md");
    const mainRoot = resolveMainRoot(wt);

    expect(buildLineagePointer(mainRoot)).toBe(
      `DigiSmith: lineage handoff notes in ${path.join(mainRoot, ".digismith", "docs")}: A/A.1 — read the one matching your session title (get_session self), or say "resume"`,
    );
  });
});

describe("buildBanner", () => {
  let tmpDir: string;
  let dir: string;
  let voiceInitPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "digismith-session-init-test-"));
    dir = path.join(tmpDir, ".digismith");
    fs.mkdirSync(dir);
    voiceInitPath = path.join(tmpDir, "voice-init.ts");
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("returns null when there's no profile", async () => {
    expect(await buildBanner(dir, voiceInitPath)).toBeNull();
  });

  it("returns the profile-only banner when voice-init.ts doesn't exist", async () => {
    fs.writeFileSync(path.join(dir, "config.yml"), "profile: emma\n");
    expect(await buildBanner(dir, voiceInitPath)).toBe("DigiSmith: profile=emma");
  });

  it("includes the voice summary when voice-init.ts resolves one", async () => {
    fs.writeFileSync(path.join(dir, "config.yml"), "profile: emma\n");
    fs.writeFileSync(
      voiceInitPath,
      "export default async function (): Promise<string | null> { return 'conversational'; }\n",
    );
    expect(await buildBanner(dir, voiceInitPath)).toBe("DigiSmith: profile=emma, voices=conversational");
  });
});

describe("main (CLI)", () => {
  let tmpDir: string;
  let originalCwd: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "digismith-session-init-test-"));
    originalCwd = process.cwd();
    process.chdir(tmpDir);
    process.env.GIT_CEILING_DIRECTORIES = fs.realpathSync.native(path.dirname(tmpDir));
  });

  afterEach(() => {
    delete process.env.GIT_CEILING_DIRECTORIES;
    process.chdir(originalCwd);
    process.exitCode = 0;
    vi.restoreAllMocks();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("prints only the start rule when there's no .digismith/profile", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    expect(logSpy.mock.calls.filter(([line]) => !String(line).startsWith("DigiSmith start rule"))).toEqual([]);
  });

  it("prints the banner with a voice summary when .digismith/profile exists and voice-init.ts is present", async () => {
    fs.mkdirSync(path.join(tmpDir, ".digismith"));
    fs.writeFileSync(path.join(tmpDir, ".digismith", "profile"), "emma\n");
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    expect(logSpy).toHaveBeenCalledWith("DigiSmith: profile=emma, voices=technical+conversation");
  });

  it("prints the banner from config.yml", async () => {
    fs.mkdirSync(path.join(tmpDir, ".digismith"));
    fs.writeFileSync(path.join(tmpDir, ".digismith", "config.yml"), "profile: emma\n");
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    expect(logSpy).toHaveBeenCalledWith("DigiSmith: profile=emma, voices=technical+conversation");
  });

  it("prints one warning line and exits 0 on a config.yml parse error", async () => {
    fs.mkdirSync(path.join(tmpDir, ".digismith"));
    fs.writeFileSync(path.join(tmpDir, ".digismith", "config.yml"), "profile digismith\n");
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    expect(logSpy).toHaveBeenCalledWith(
      "DigiSmith: warning: .digismith/config.yml line 1: expected 'key: value'",
    );
    expect(logSpy.mock.calls.flat().some((line) => String(line).startsWith("DigiSmith: profile="))).toBe(false);
    expect(process.exitCode).not.toBe(1);
  });

  it("keeps a stderr failure and exit code 1 for an error that is not a config error", async () => {
    fs.mkdirSync(path.join(tmpDir, ".digismith", "config.yml"), { recursive: true });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await main();

    expect(process.exitCode).toBe(1);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining("session-init: failed"));
  });

  it("still prints the attribution reminder and the lineage pointer on a config error", async () => {
    fs.mkdirSync(path.join(tmpDir, ".claude-plugin"));
    fs.writeFileSync(
      path.join(tmpDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "digismith", version: "1.0.0" }),
    );
    writeNote(tmpDir, ".digismith/docs/A/A.1/handoff.md");
    fs.writeFileSync(path.join(tmpDir, ".digismith", "profile"), Buffer.from([0xff, 0xfe]));
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    expect(logSpy).toHaveBeenCalledWith("DigiSmith: no AI attribution in commits or PRs — no exceptions");
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("DigiSmith: lineage handoff notes in"));
    expect(logSpy).toHaveBeenCalledWith("DigiSmith: warning: .digismith/profile: not valid UTF-8");
    expect(process.exitCode).not.toBe(1);
  });

  it("prints the attribution reminder in DigiSmith's own repo even with no profile", async () => {
    fs.mkdirSync(path.join(tmpDir, ".claude-plugin"));
    fs.writeFileSync(
      path.join(tmpDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "digismith", version: "1.0.0" }),
    );
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    expect(logSpy).toHaveBeenCalledWith("DigiSmith: no AI attribution in commits or PRs — no exceptions");
  });

  it("prints the lineage pointer even with no .digismith/profile", async () => {
    writeNote(tmpDir, ".digismith/docs/A/A.1/handoff.md");
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    expect(logSpy).toHaveBeenCalledWith(
      `DigiSmith: lineage handoff notes in ${path.join(process.cwd(), ".digismith", "docs")}: A/A.1 — read the one matching your session title (get_session self), or say "resume"`,
    );
  });

  it("ignores the retired sessions folder (only the start rule prints)", async () => {
    fs.mkdirSync(path.join(tmpDir, ".digismith", "sessions"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, ".digismith", "sessions", "abc123.md"), "# Old handoff\n");
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    await main();

    expect(logSpy.mock.calls.filter(([line]) => !String(line).startsWith("DigiSmith start rule"))).toEqual([]);
  });
});

describe("loadVoiceDigest", () => {
  let tmpDir: string;
  let voiceInitPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "digismith-session-digest-test-"));
    voiceInitPath = path.join(tmpDir, "voice-init.ts");
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("returns null when voice-init.ts doesn't exist", async () => {
    expect(await loadVoiceDigest(voiceInitPath, "std.md")).toBeNull();
  });

  it("returns null when voice-init.ts has no conversationDigest export (an older plugin file)", async () => {
    fs.writeFileSync(voiceInitPath, "export default async function (): Promise<string | null> { return 'x'; }\n");
    expect(await loadVoiceDigest(voiceInitPath, "std.md")).toBeNull();
  });

  it("returns the digest and passes the standard path through", async () => {
    fs.writeFileSync(
      voiceInitPath,
      "export default async function (): Promise<string | null> { return 'x'; }\n" +
        "export async function conversationDigest(p: string): Promise<string | null> { return 'digest for ' + p; }\n",
    );
    expect(await loadVoiceDigest(voiceInitPath, "std.md")).toBe("digest for std.md");
  });
});

describe("Scripture card (DGS-808)", () => {
  it("is shown only to a Maestro session", async () => {
    const { isMaestroSession } = await import("./session-init.ts");
    expect(isMaestroSession({})).toBe(true);
    expect(isMaestroSession({ HERDR_PANE_ID: "w2:p1" })).toBe(false);
    expect(isMaestroSession({ DIGISMITH_ROLE: "builder" })).toBe(false);
  });
  it("reads the shipped card", async () => {
    const path = await import("node:path");
    const { readScriptureCard } = await import("./session-init.ts");
    const card = readScriptureCard(path.dirname(new URL(import.meta.url).pathname));
    expect(card).toMatch(/herdr workers through a conductor/);
    expect(card).toMatch(/^DigiSmith Scripture card/);
    expect(card).toMatch(/Oculus/);
    expect(card).not.toMatch(/factory card/i);
  });
});
