import { describe, it, expect } from "vitest";
import { resolveModelForRole } from "./resolve-model.ts";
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
  it("resolves role=task through the Build matrix entry", () => {
    expect(resolveModelForRole(fakeProvider, "task")).toBe("moonshotai/kimi-k3.1-pro");
  });

  it("leaves role=mechanical on the provider's own model", () => {
    expect(resolveModelForRole(fakeProvider, "mechanical")).toBe("mech-model");
  });

  it("falls back to the provider's own model when the provider is not the matrix's build provider", () => {
    const otherProvider: GatewayProvider = { ...fakeProvider, name: "chutes" };
    expect(resolveModelForRole(otherProvider, "task")).toBe("legacy-task-model");
  });
});
