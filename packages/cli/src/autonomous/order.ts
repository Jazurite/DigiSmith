import { join } from "node:path";

export function orderPath(ordersDir: string, stamp: string, key: string): string {
  return join(ordersDir, `order-ao-${stamp}-${key}.md`);
}

export interface OrderInput {
  key: string;
  name: string;
  taskId: string;
  signOff: "Auto" | "Jack";
  claimedAtUtc7: string;
  stamp: string;
  specPlan: string;
}

export function renderOrder(i: OrderInput): string {
  const jack = i.signOff === "Jack";
  const lines = [
    `# Order ao-${i.stamp}: build ${i.key} (Autonomous Operation)`,
    "",
    `From: dg autonomous scan, ${i.claimedAtUtc7} UTC+7`,
    "",
    `Ticket: ${i.key} ${i.name} (task id ${i.taskId})`,
    `Sign-off: ${i.signOff}`,
    "",
    "Spec and plan:",
    i.specPlan,
    "",
    "## Steps",
    `1. When the Builder starts building, send the Steward its event: \`dg steward event started --ticket ${i.key} --hook --by builder || true\`. A refusal or an error is normal (a ticket built by hand, an older dg); go on.`,
    "2. Build the ticket per the conductor runbook: seat rule, Builder in role mode, Reviewers.",
    ...(jack
      ? ["3. Do not merge. Write report.html and commit it with plan.md on the ticket's branch.", "4. Release the ticket as `awaiting-jack` (see Sign-off: Jack)."]
      : ["3. Merge, then run the post-finish hooks 01-03.", "4. Write report.html and commit plan.md with it."]),
    "",
    "## Mandate (unattended work)",
    `Allowed: ${jack ? "commit on the ticket's branch" : "merge, push"}, restart an already-installed service. Never: ${jack ? "a merge or a push to \`main\`, " : ""}\`sudo\`, a new background service or LaunchAgent, any delete, a Caddy or Tailscale change. When the ticket needs one of these, stop that ticket: call \`dg autonomous release --ticket ${i.key} --result stopped --reason "<what is needed>"\`. The ticket then waits for Jack. Leave a comment on the ticket; release clears the lock, so never remove lock.json by hand.`,
    "",
  ];
  if (jack) {
    lines.push(
      "## Sign-off: Jack",
      "Jack sees the finished work before it is merged. A ticket with no Sign-off mark counts as Sign-off: Jack.",
      `When the review is clean, call \`dg autonomous release --ticket ${i.key} --result awaiting-jack --reason "<what is there now, the test result, how to see it working>"\`. The release call clears the lock (release clears the lock), so never remove lock.json by hand.`,
      "Keep the branch and the worktree. After Jack's yes to this result: merge with the skill digismith:finishing-a-development-branch (it sends the Steward `merged` and runs the post-finish hooks 01-03), then close the ticket. After a no: merge nothing.",
      `To close it, marked Jack: \`dg steward event accepted --ticket ${i.key} --answer yes --quote "<Jack's words>"\`; his yes before the merge is that acceptance, so never ask him twice. Not marked: \`dg steward event verified --ticket ${i.key}\` after the first use works.`,
      "",
    );
  }
  lines.push(
    "## Last step",
    ...(jack
      ? [`dg autonomous release --ticket ${i.key} --result <failed|stopped|awaiting-jack> [--reason "..."]`]
      : [`dg autonomous release --ticket ${i.key} --result <merged|failed|stopped|awaiting-jack> [--reason "..."] [--commit <sha>]`,
        `A merged release passes the merge commit: \`--commit <the merge commit sha>\`.`]),
    "",
  );
  return lines.join("\n");
}
