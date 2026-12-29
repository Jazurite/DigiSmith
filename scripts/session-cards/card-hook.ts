import * as fs from "node:fs";
import * as path from "node:path";
import { resolveMainRoot } from "../lineage-handoff.ts";
import { ROLES, closeCard, findCardBySession, listCards, nowIso, touchCard, validateCard, writeCard } from "./cards.ts";
import { brokenIdentities, cardFromIdentity, findByFolder, findBySession, hostSession, isNestedSession } from "../identity.ts";
import type { Identity } from "../identity.ts";
import type { SessionCard } from "./cards.ts";
import { formatRunsOn } from "./runs-on.ts";
import { readGuideIndexBlock } from "../guides/index-text.ts";

export type HookEvent = { session_id?: string; cwd?: string; source?: string; reason?: string };
export type HookDeps = { now?: Date };
export const HEARTBEAT_MIN_SECONDS = 60;

// Card fields come ONLY from this allow-list of env vars (S3), never from the whole environment.
export function readStarterEnv(env: NodeJS.ProcessEnv): { project: string; role: string } | undefined {
  const role = env.DIGISMITH_ROLE;
  if (!role || !ROLES.includes(role) || !env.DIGISMITH_PROJECT) return undefined;
  return { project: env.DIGISMITH_PROJECT, role };
}

function ref(card: SessionCard) {
  return { project: card.domain, id: card.id, session: card.session };
}

export type StartResult = { wrote: boolean; reason?: string; context?: string; identity?: Identity };

// DGS-411: a session with no card env, outside herdr, in a folder that one identity record names,
// IS that Maestro. A card that names this Desktop session wins over the folder's card. Any read or parse problem means no card (never a failed session start).
function identityStart(event: HookEvent, env: NodeJS.ProcessEnv, deps: HookDeps): StartResult {
  const none = { wrote: false, reason: "no valid DIGISMITH_ROLE and DIGISMITH_PROJECT: no card written" };
  if (env.HERDR_PANE_ID || env.DIGISMITH_ROLE) return { ...none, context: floorContext(undefined, env) };
  if (!event.session_id || !event.cwd) return none;
  let identity: Identity;
  const host = hostSession(env);
  try {
    if (host && isNestedSession(env)) return { wrote: false, reason: "a claude started inside another session: no card written" };
    const own = host ? findBySession(host, env) : {};
    if (own.ambiguous) return problem(`more than one identity record names this session (${own.ambiguous.join(", ")}): no card written`, host);
    if (host && !own.found) {
      // Its own card is there but unreadable: say so, never fall back to being the folder's Maestro.
      const [bad] = brokenIdentities([host], env);
      if (bad) return problem(`this session's own record cannot be read: ${bad.file}: ${bad.error}`, host);
    }
    const folder = resolveMainRoot(event.cwd);
    const r = own.found ? own : findByFolder(folder, env);
    if (r.ambiguous) return problem(`more than one identity record names this folder (${r.ambiguous.join(", ")}): no card written`, host);
    if (!r.found) return host ? { ...none, context: noCardContext(host, folder, brokenIdentities([folder], env)) } : none;
    identity = r.found;
  } catch {
    return none;
  }
  const session = event.session_id;
  let wrote = false;
  const open = findCardBySession(session, undefined, env)?.card;
  // The session got its own card after it had started on another one. A folder card never replaces an open card.
  const replace = open?.status === "open" && open.id !== identity.id && identity.session !== undefined;
  if (replace) {
    closeCard(ref(open), { now: deps.now, result: `replaced by ${identity.id}`, env });
  }
  if (!findCardBySession(session, identity.project, env) || replace) {
    const v = validateCard(cardFromIdentity(identity, session, deps.now ?? new Date(), env));
    if (!v.ok) return { wrote: false, reason: `identity card invalid, none written: ${v.errors.join("; ")}` };
    writeCard(v.card, env);
    wrote = true;
  }
  return { wrote, context: identityContext(identity, session, env), identity };
}

const CARD_CLI = path.resolve(import.meta.dirname, "..", "identity-cli.ts");
const CHECK_RULE = "Before you start something, check that it serves your purpose and is in scope. If not, do not do it:";
// The rule is standards/scripture/initiation.md; this is the part a session needs at its start.
const initiation = (host: string, folder: string): string[] => [
  "Do the initiation before any other work:",
  "1. From Jack's own words, draft your name, project, purpose (why this session exists) and scope (what it does and what it leaves alone, one line). If another session started you, draft from its brief. Ask only what is unclear.",
  "2. Get a yes to the draft from Jack, your parent (the session that started you) or an ancestor (a session above your parent). A brief from your parent that gives your purpose and scope is already that yes. No other session can approve it: check the sender by its session id, not by its name.",
  "   A parent or an ancestor needs an Identity Card of its own, and can only approve a scope inside the approver's own scope. For anything wider, ask Jack.",
  "3. After the yes, create it (id: the name in lowercase with hyphens; add --reports-to <card id of your parent> if a session started you; add --conductors <a,b> only if you order through a conductor; write a ' inside a value as '\\''):",
  `   node --experimental-strip-types '${CARD_CLI}' write --session ${host} --owner jack --folder '${folder}' --project '<project>' --id '<id>' --name '<name>' --purpose '<purpose>' --scope '<scope>'`,
  "Until the card exists you may read and answer. Do not change files, give orders or start agents, except the command above.",
  "If nobody is there to answer (a scheduled run), do the given task only, and say in your report that the card is missing.",
];

function problem(reason: string, host: string | undefined): StartResult {
  if (!host) return { wrote: false, reason };
  return { wrote: false, reason, context: `[digismith identity] This session has no usable Identity Card: ${reason}. Do not make up an identity: tell Jack which record in ~/.digismith-depot/identities needs a fix.` };
}

function noCardContext(host: string, folder: string, broken: { file: string; error: string }[]): string {
  return [
    "[digismith identity] This session has no Identity Card.",
    ...broken.map((b) => `A record that names it cannot be read: ${b.file}: ${b.error}`),
    ...initiation(host, folder),
  ].join("\n");
}

function identityContext(identity: Identity, session: string, env: NodeJS.ProcessEnv): string {
  const host = hostSession(env);
  const others = listCards(identity.project, { scope: "open", env })
    .map((r) => r.card)
    .filter((c) => c.id === identity.id && c.session !== session);
  // DGS-785: the guide index is the optional third part; a failure here never costs the identity text.
  let guide: string | undefined;
  try {
    guide = readGuideIndexBlock(env);
  } catch {
    guide = undefined;
  }
  return [
    `[digismith identity] You are ${identity.name} (id ${identity.id}, role maestro), project ${identity.project}, session ${session}, conductor ${identity.conductors[0] ?? "none"}.`,
    ...(identity.purpose ? [`Purpose: ${identity.purpose}`] : []),
    ...(identity.scope ? [`Scope: ${identity.scope}`] : []),
    ...(identity.purpose || identity.scope
      ? [`${CHECK_RULE} tell Jack, or pass it to the session that owns it.`]
      : []),
    ...(identity.reports_to ? [`Reports to: ${identity.reports_to}.`] : []),
    ...(identity.gate_rules ? ["Gate rules:", ...identity.gate_rules.map((g) => `- ${g}`)] : []),
    others.length === 0
      ? "No other open session of this identity."
      : `Other open sessions of this identity: ${others.map((c) => `${c.session} (last seen ${c.last_seen})`).join(", ")}.`,
    identity.session
      ? "This Identity Card belongs to this session alone. Asked for your Identity Card, answer from it."
      : "Any session of this identity may give orders; shared state lives in the conductor and the depot, not in this chat.",
    ...(!identity.session && host ? ["This card belongs to the folder: this session has no Identity Card of its own.", ...initiation(host, identity.folder)] : []),
    ...(guide ? [guide] : []),
  ].join("\n");
}

// A floor agent never defines its own card: its superior does, in the DIGISMITH_* env at the start.
function floorContext(card: SessionCard | undefined, env: NodeJS.ProcessEnv = {}): string {
  const superior = card?.under ?? "the one that started you";
  // Without a valid card, still show what the superior did set.
  const line = (v: string | undefined) => v?.replace(/\s+/g, " ").trim().slice(0, 600);
  const purpose = card ? card.purpose : line(env.DIGISMITH_PURPOSE);
  const scope = card ? card.scope : line(env.DIGISMITH_SCOPE);
  return [
    card
      ? `[digismith identity] You are ${card.name} (id ${card.id}, role ${card.role}), project ${card.domain}, under ${superior}.${card.mandate ? ` Order: ${card.mandate}.` : ""}`
      : "[digismith identity] This agent was started without an Identity Card.",
    ...(purpose ? [`Purpose: ${purpose}`] : []),
    ...(scope ? [`Scope: ${scope}`] : []),
    ...(purpose && scope
      ? []
      : [`Your superior defines your purpose and scope. Your order, your brief or your role skill (for example the Director's) gives them: work inside it. Only when you have none of these, ask ${superior} before you start work. Do not make them up.`]),
    `${CHECK_RULE} tell ${superior}. Never change your own card.`,
  ].join("\n");
}

const noCard = (reason: string, env: NodeJS.ProcessEnv): StartResult =>
  ({ wrote: false, reason, context: `${floorContext(undefined, env)}\nTell the one that started you: ${reason}` });

export function startHook(event: HookEvent, env: NodeJS.ProcessEnv, deps: HookDeps = {}): StartResult {
  const starter = readStarterEnv(env);
  if ((env.HERDR_PANE_ID || env.DIGISMITH_ROLE) && isNestedSession(env)) return { wrote: false, reason: "a claude started inside another session: no card written" };
  if (!starter) return identityStart(event, env, deps);
  if (!event.session_id) return { wrote: false, reason: "no session_id in the event: no card written" };
  const known = findCardBySession(event.session_id, starter.project, env)?.card;
  if (known) return { wrote: false, reason: "card exists for this session", ...(known.role === "maestro" ? {} : { context: floorContext(known) }) };
  const t = nowIso(deps.now);
  const runsOn = formatRunsOn(env);
  const optional = (v: string | undefined) => (v ? v : undefined);
  const card = {
    name: env.DIGISMITH_NAME || env.DIGISMITH_ID,
    role: starter.role,
    id: env.DIGISMITH_ID,
    session: event.session_id,
    under: optional(env.DIGISMITH_UNDER),
    domain: env.DIGISMITH_DOMAIN || starter.project,
    mandate: optional(env.DIGISMITH_MANDATE),
    purpose: optional(env.DIGISMITH_PURPOSE),
    scope: optional(env.DIGISMITH_SCOPE),
    state: optional(env.DIGISMITH_STATE),
    runs_on: runsOn,
    machine: optional(env.DIGISMITH_MACHINE),
    created_by: env.DIGISMITH_CREATED_BY,
    started: t,
    last_seen: t,
    status: "open",
  };
  const bad = Object.entries(card).find(([, val]) => typeof val === "string" && /[\r\n]/.test(val));
  if (bad) return noCard(`env value for ${bad[0]} holds a line break: no card written`, env);
  const v = validateCard(card);
  if (!v.ok) return noCard(`card invalid, none written: ${v.errors.join("; ")}`, env);
  writeCard(v.card, env);
  return { wrote: true, ...(v.card.role === "maestro" ? {} : { context: floorContext(v.card) }) };
}

export function touchHook(event: HookEvent, env: NodeJS.ProcessEnv, deps: HookDeps = {}): { touched: boolean } {
  if (!event.session_id) return { touched: false };
  const found = findCardBySession(event.session_id, env.DIGISMITH_PROJECT || undefined, env);
  if (!found) return { touched: false };
  const now = deps.now ?? new Date();
  const age = (now.getTime() - Date.parse(found.card.last_seen)) / 1000;
  if (age < HEARTBEAT_MIN_SECONDS) return { touched: false };
  touchCard(ref(found.card), now, env);
  return { touched: true };
}

function appendHandoff(card: SessionCard, ended: string, result: string, cwd: string | undefined): "appended" | "skipped" {
  if (!card.state) return "skipped";
  try {
    const file = path.isAbsolute(card.state) ? card.state : path.join(resolveMainRoot(cwd || process.cwd()), card.state);
    if (!fs.existsSync(path.dirname(file))) return "skipped";
    const body = [
      `## Session end ${card.id} (${card.session}) ${ended}`,
      `Result: ${result}`,
      `Handoff: card ${card.id} (${card.role}) ended; last seen ${card.last_seen}. No work summary written by the hook.`,
    ].join("\n");
    const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    const sep = existing === "" || existing.endsWith("\n\n") ? "" : existing.endsWith("\n") ? "\n" : "\n\n";
    fs.appendFileSync(file, `${sep}${body}\n`);
    return "appended";
  } catch {
    return "skipped";
  }
}

export function endHook(event: HookEvent, env: NodeJS.ProcessEnv, deps: HookDeps = {}): { closed: boolean; note?: "appended" | "skipped" } {
  if (!event.session_id) return { closed: false };
  const found = findCardBySession(event.session_id, env.DIGISMITH_PROJECT || undefined, env);
  if (!found) return { closed: false };
  const result = `ended (${event.reason || "unknown"})`;
  const ended = nowIso(deps.now);
  closeCard(ref(found.card), { now: deps.now, result, env });
  return { closed: true, note: appendHandoff(found.card, ended, result, event.cwd) };
}
