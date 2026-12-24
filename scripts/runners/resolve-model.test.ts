import { describe, it, expect } from "vitest";
import { resolveModelForRole, resolveModelForStage, pickBuildModel, pickStageModel } from "./resolve-model.ts";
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

describe("resolveModelForStage", () => {
  it("gives the stage's primary for the provider that the matrix names", () => {
    expect(resolveModelForStage(fakeProvider, "research")).toBe("gpt-6.3-astra");
  });

  it("rejects a brain stage and another provider", () => {
    expect(() => resolveModelForStage(fakeProvider, "review")).toThrow(/muscle/);
    expect(() => resolveModelForStage({ ...fakeProvider, name: "chutes" }, "build")).toThrow(/chutes/);
  });
});

describe("pickBuildModel", () => {
  it("uses the primary when the probe says it is live", async () => {
    const got = await pickBuildModel(async () => true);
    expect(got).toEqual({ model: "kimi-k3.1-pro", provider: "tokenreply", live: true, backup: "kimi-k2.7-code" });
  });

  it("never switches by itself: it names the backup and says that the primary is down", async () => {
    const got = await pickBuildModel(async () => false);
    expect(got).toEqual({ model: "kimi-k3.1-pro", provider: "tokenreply", live: false, backup: "kimi-k2.7-code" });
  });

  it("counts a probe that throws as no answer", async () => {
    const got = await pickBuildModel(async () => {
      throw new Error("network");
    });
    expect(got.model).toBe("kimi-k3.1-pro");
    expect(got.live).toBe(false);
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
    expect(got).toEqual({ model: "gpt-6.3-astra", provider: "tokenreply", live: true, backup: "gemini-3.8-flash" });
  });

  it("keeps the primary when the probe says it is down", async () => {
    const got = await pickStageModel("research", async () => false);
    expect(got).toEqual({ model: "gpt-6.3-astra", provider: "tokenreply", live: false, backup: "gemini-3.8-flash" });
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
