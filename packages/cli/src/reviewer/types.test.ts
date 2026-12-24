import { describe, it, expect } from "vitest";
import { validateCard } from "../../../../scripts/session-card.ts";
import { selectScriptureStage } from "../../../../scripts/scripture-matrix.ts";
import { REVIEWER_TYPES, REVIEW_MODEL, SEVERITIES } from "./types.ts";

describe("constants", () => {
  it("has exactly the two types and three severities", () => {
    expect([...REVIEWER_TYPES]).toEqual(["task", "ticket"]);
    expect([...SEVERITIES]).toEqual(["Critical", "Important", "Minor"]);
  });
  it("reviews with the review model of the Scripture matrix", () => {
    expect(REVIEW_MODEL).toBe(selectScriptureStage("review").model);
  });
});

describe("card and constants agree", () => {
  it("the card accepts every reviewer type the code knows", () => {
    for (const t of REVIEWER_TYPES) {
      const r = validateCard({
        name: "x", role: "reviewer", id: "x-rev", session: "s1", under: "c1", domain: "DGS-1", mandate: "m",
        runs_on: "herdr w1:p1", created_by: "c1", started: "2026-10-17T20:00+07:00", last_seen: "2026-10-17T20:00+07:00",
        status: "open", reviewer_type: t,
      });
      expect(r.ok).toBe(true);
    }
  });
});
