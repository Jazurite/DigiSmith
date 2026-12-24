# DGS-811: Scripture stage models — validate & generalize

**Key:** DGS-811 (local). Follows DGS-809 (selector), DGS-810 (Build fallback).
**Filed:** 2026-12-22 by DigiSmith Maestro, on Jack's "pick models & wire them".
**Status:** in progress (attended with Jack).

## Why

DGS-809 built the matrix and DGS-810 added Build's probe-then-pick fallback, but only
the Build stage was validated and routed. Jack asked to pick models for the remaining
Scripture stages and wire them.

## What this ticket does

1. **Validate every muscle-stage model live** on TokenReply and pick a validated
   fallback for each (probe-then-pick, same mechanism as Build). All 11 candidates
   probed HTTP 200 on 2026-12-22.
2. **Finalize the matrix** — primary + fallback for all five muscle stages
   (shaping, brainstorming, planning, finishing, research); brain stages stay Claude.
3. **Generalize the picker** — `pickStageModel(stage, probe, path?)` works for any
   muscle stage; `pickBuildModel` becomes a thin wrapper. This is the reusable
   plumbing a future per-stage dispatch calls.

## Out of scope (the real remaining "wiring")

There is **no dispatch seam** for the non-Build stages today — shaping/brainstorming/
planning/finishing/research run as Claude skills, not through the offload path (only
Build, via role `task`, dispatches through the matrix). Making each stage actually run
on its muscle model is a **per-stage dispatch build**, and for the attended stages
(shaping, brainstorming, planning) it is also a design decision about whether/how they
offload at all. Those are separate tickets, sequenced with Jack.
