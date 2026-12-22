import { describe, it, expect } from "vitest";
import { resolveModelForRole, pickBuildModel, pickStageModel } from "./resolve-model.ts";
import type { GatewayProvider } from "../providers/types.ts";

const fakeProvider: GatewayProvider = {
  name: "tokenreply",
  displayName: "TokenReply",
  baseUrl: "https://example/v1",
  credentialEnv: "TOKENREPLY_API_KEY",
  contextWindow: 200000,
  model: (role) => (role === "mechanical" ? "mech-model" : "legacy-task-model"),
  supportsRunner: ["claude-code", "opencode"],
};

describe("resolveModelForRole", () => {
  it("resolves role=task through the Build matrix entry (primary)", () => {
    expect(resolveModelForRole(fakeProvider, "task")).toBe("kimi-k3.1-pro");
  });

  it("leaves role=mechanical on the provider's own model", () => {
    expect(resolveModelForRole(fakeProvider, "mechanical")).toBe("mech-model");
  });

  it("falls back to the provider's own model when the provider is not the matrix's build provider", () => {
    const otherProvider: GatewayProvider = { ...fakeProvider, name: "chutes" };
    expect(resolveModelForRole(otherProvider, "task")).toBe("legacy-task-model");
  });
});

describe("pickBuildModel", () => {
  it("uses the primary when the probe says it is live", async () => {
    const got = await pickBuildModel(async () => true);
    expect(got).toEqual({ model: "kimi-k3.1-pro", provider: "tokenreply", usedFallback: false });
  });

  it("uses the fallback when the probe says the primary is down", async () => {
    const got = await pickBuildModel(async () => false);
    expect(got).toEqual({ model: "kimi-k2.7-code", provider: "tokenreply", usedFallback: true });
  });

  it("uses the fallback when the probe throws", async () => {
    const got = await pickBuildModel(async () => {
      throw new Error("network");
    });
    expect(got.model).toBe("kimi-k2.7-code");
    expect(got.usedFallback).toBe(true);
  });

  it("probes the primary model id, not the fallback", async () => {
    const probed: string[] = [];
    await pickBuildModel(async (m) => {
      probed.push(m);
      return true;
    });
    expect(probed).toEqual(["kimi-k3.1-pro"]);
  });
});

describe("pickStageModel", () => {
  it("picks any muscle stage's primary when the probe says it is live", async () => {
    const got = await pickStageModel("research", async () => true);
    expect(got).toEqual({ model: "gpt-6.3-astra", provider: "tokenreply", usedFallback: false });
  });

  it("picks the stage's fallback when the probe says the primary is down", async () => {
    const got = await pickStageModel("research", async () => false);
    expect(got).toEqual({ model: "gemini-3.8-flash", provider: "tokenreply", usedFallback: true });
  });

  it("probes the named stage's primary id", async () => {
    const probed: string[] = [];
    await pickStageModel("planning", async (m) => {
      probed.push(m);
      return true;
    });
    expect(probed).toEqual(["gpt-6.1-sol"]);
  });

  it("rejects a brain stage — offload runs muscle only", async () => {
    await expect(pickStageModel("review", async () => true)).rejects.toThrow(/review.*muscle/i);
  });

  it("pickBuildModel is the build-stage wrapper", async () => {
    const got = await pickStageModel("build", async () => true);
    const viaWrapper = await pickBuildModel(async () => true);
    expect(got).toEqual(viaWrapper);
  });
});
