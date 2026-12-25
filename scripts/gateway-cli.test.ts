import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { run } from "./gateway-cli.ts";

let depot: string;
let env: NodeJS.ProcessEnv;
let lines: string[];
let errors: string[];
const out = (s: string) => lines.push(s);
const conductors = (extra: object = {}) => fs.writeFileSync(path.join(depot, "conductors.json"), JSON.stringify({
  "Demo/alpha": { session: "Castle", kind: "project", workspace: "w2" }, ...extra,
}));
const ledger = () => path.join(depot, "gateway", "ledger.jsonl");
const external = (text: string) => {
  fs.mkdirSync(path.join(depot, "gateway"), { recursive: true });
  fs.writeFileSync(path.join(depot, "gateway", "external-routes.json"), text);
};
const log = (over: Record<string, string> = {}) =>
  run(["log", ...Object.entries({ from: "jack", to: "alpha", summary: "Check the build", result: "delivered", ...over }).flatMap(([k, v]) => [`--${k}`, v])], env, out);

beforeEach(() => {
  depot = fs.mkdtempSync(path.join(os.tmpdir(), "dgs816-"));
  env = { DIGISMITH_DEPOT_DIR: depot };
  lines = [];
  errors = [];
  vi.spyOn(console, "error").mockImplementation((s) => { errors.push(String(s)); });
  conductors();
});
afterEach(() => { fs.rmSync(depot, { recursive: true, force: true }); vi.restoreAllMocks(); });

describe("routes", () => {
  it("reads internal routes for every open conductor in the registry", () => {
    conductors({
      "Factory/director": { kind: "factory" },
      "Demo/tc-demo-1": { session: "Castle", kind: "ticket", ticket: "DEMO-1" },
      "Demo/old": { status: "closed" },
    });
    expect(run(["routes"], env, out)).toBe(0);
    expect(lines).toEqual([
      "internal\talpha\tDemo/alpha\therdr:Castle/alpha\tDemo",
      "internal\tdirector\tFactory/director\therdr:default/director\tFactory",
      "internal\ttc-demo-1\tDemo/tc-demo-1\therdr:Castle/tc-demo-1\tDemo, ticket DEMO-1 only",
    ]);
  });
  it("reports a bad registry entry and keeps the others", () => {
    conductors({ "Demo/bad": { kind: "nope" } });
    expect(run(["routes"], env, out)).toBe(0);
    expect(lines).toHaveLength(1);
    expect(errors.join()).toContain("Demo/bad");
  });
  it("adds the external routes from the file", () => {
    external('{"routes":[{"id":"phone","name":"Phone","address":"telegram","scope":"Jack only."}]}');
    expect(run(["routes"], env, out)).toBe(0);
    expect(lines[1]).toBe("external\tphone\tPhone\ttelegram\tJack only.");
  });
  it("refuses a broken file, a missing field, a secret and an id used twice", () => {
    for (const bad of [
      "{", "[]", '{"routes":[{"id":"phone"}]}',
      '{"routes":[{"id":"alpha","name":"A","address":"x","scope":"y"}]}',
      `{"routes":[{"id":"phone","name":"A","address":"ghp_${"a1B2".repeat(9)}","scope":"y"}]}`,
    ]) {
      external(bad);
      expect(run(["routes"], env, out), bad).toBe(1);
    }
    expect(errors.join()).not.toContain("ghp_");
  });
});

describe("connect", () => {
  const agent = { agent_status: "idle", cwd: "/work/demo", agent_session: { value: "1111-aaaa" } };
  it("shows the live session id and the direct commands", () => {
    const calls: string[][] = [];
    expect(run(["connect", "alpha"], env, out, (args) => { calls.push(args); return JSON.stringify({ result: { agent } }); })).toBe(0);
    expect(calls).toEqual([["--session", "Castle", "agent", "get", "alpha"]]);
    expect(lines).toEqual([
      "status\tidle", "session\t1111-aaaa", "folder\t/work/demo",
      'write\therdr --session Castle agent prompt alpha "<message>"', "read\therdr --session Castle agent read alpha",
    ]);
  });
  it("tells a stopped conductor from a herdr that does not answer", () => {
    const fail = (stderr: string) => () => { throw Object.assign(new Error("failed"), { stderr }); };
    expect(run(["connect", "alpha"], env, out, fail('{"error":{"code":"agent_not_found"}}'))).toBe(1);
    expect(errors.pop()).toBe("alpha is not running");
    expect(run(["connect", "alpha"], env, out, fail(""))).toBe(1);
    expect(errors.pop()).toBe("alpha cannot be reached through herdr");
  });
  it("gives the address of an external route without herdr, and refuses an unknown one", () => {
    external('{"routes":[{"id":"phone","name":"Phone","address":"telegram","scope":"Jack only."}]}');
    const never = () => { throw new Error("must not run"); };
    expect(run(["connect", "phone"], env, out, never)).toBe(0);
    expect(lines).toEqual(["address\ttelegram"]);
    expect(run(["connect", "nobody"], env, out, never)).toBe(1);
    expect(errors.pop()).toContain("no such route");
  });
});

describe("log", () => {
  it("keeps the session id of the conversation, and refuses one that is not an id", () => {
    expect(log({ session: "1111-aaaa" })).toBe(0);
    expect(lines[0]).toContain("session 1111-aaaa");
    expect(log({ session: "a b" })).toBe(1);
    expect(fs.readFileSync(ledger(), "utf8").trimEnd().split("\n")).toHaveLength(1);
  });
  it("adds one line per request and keeps the earlier lines", () => {
    expect(log()).toBe(0);
    const first = fs.readFileSync(ledger(), "utf8");
    expect(log({ result: "failed", note: "session stopped" })).toBe(0);
    const text = fs.readFileSync(ledger(), "utf8");
    expect(text.startsWith(first)).toBe(true);
    const rows = text.trimEnd().split("\n").map((l) => JSON.parse(l));
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ from: "jack", to: "alpha", summary: "Check the build", result: "delivered" });
    expect(rows[0].at).toMatch(/\+07:00$/);
    expect(rows[1]).toMatchObject({ result: "failed", note: "session stopped" });
    expect(fs.statSync(ledger()).mode & 0o777).toBe(0o600);
  });
  it("a question to Jack needs no route", () => {
    expect(run(["log", "--from", "jack", "--summary", "Two owners fit", "--result", "asked"], env, out)).toBe(0);
    expect(JSON.parse(fs.readFileSync(ledger(), "utf8"))).not.toHaveProperty("to");
  });
  it("refuses bad values and writes nothing", () => {
    expect(log({ to: "nobody" })).toBe(1);
    expect(log({ result: "maybe" })).toBe(1);
    expect(log({ from: "not a name" })).toBe(1);
    expect(log({ summary: "a\nb" })).toBe(1);
    expect(log({ summary: "x".repeat(201) })).toBe(1);
    expect(log({ summary: `key ghp_${"a1B2".repeat(9)}` })).toBe(1);
    expect(log({ nte: "typo" })).toBe(1);
    expect(run(["log", "--from", "jack", "--summary", "Check", "the", "--result", "asked"], env, out)).toBe(1);
    expect(run(["log", "--from", "jack", "--summary", "No target", "--result", "delivered"], env, out)).toBe(1);
    expect(fs.existsSync(ledger())).toBe(false);
  });
});

describe("find", () => {
  it("answers where a request went, newest last", () => {
    conductors({ "Demo/beta": {} });
    log();
    log({ to: "beta", summary: "Pay the invoice" });
    log({ summary: "Check the tests" });
    lines = [];
    expect(run(["find", "--text", "CHECK"], env, out)).toBe(0);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("jack -> alpha\tdelivered\tCheck the tests");
    lines = [];
    run(["find", "--to", "beta"], env, out);
    expect(lines).toHaveLength(1);
    lines = [];
    run(["find", "--last", "1"], env, out);
    expect(lines[0]).toContain("Check the tests");
    expect(run(["find", "--last", "0"], env, out)).toBe(1);
  });
  it("says so when nothing matches", () => {
    expect(run(["find"], env, out)).toBe(0);
    expect(lines).toEqual(["no request found"]);
  });
  it("reports a damaged line and still shows the others", () => {
    log();
    fs.appendFileSync(ledger(), "{broken\nnull\n");
    lines = [];
    expect(run(["find"], env, out)).toBe(0);
    expect(lines).toHaveLength(1);
    expect(errors.join()).toContain("2 damaged");
  });
});

it("an unknown command prints the usage and fails", () => expect(run(["nope"], env, out)).toBe(1));
