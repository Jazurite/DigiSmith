export const REVIEWER_TYPES = ["task", "ticket"] as const;
export type ReviewerType = (typeof REVIEWER_TYPES)[number];

export const SEVERITIES = ["Critical", "Important", "Minor"] as const;
export type Severity = (typeof SEVERITIES)[number];

// The model policy lives here and nowhere else. The role picks the model for a review.
// It is the `review` stage of standards/global/scripture-matrix.json (a test compares them).
export const REVIEW_MODEL = "claude-opus-5-6";
