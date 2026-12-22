import { describe, it, expect } from "vitest";
import { resolveModelForRole, pickBuildModel } from "./resolve-model.ts";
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
