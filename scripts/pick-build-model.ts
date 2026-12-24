import { pathToFileURL } from "node:url";
import { resolveProvider } from "./providers/registry.ts";
import { selectForStage } from "./model-matrix.ts";
import { pickBuildModel, tokenReplyProbe } from "./runners/resolve-model.ts";

/**
 * Prints the model id to use for a Build offload dispatch — the matrix's primary
 * when a live health probe says it answers, otherwise its fallback. stdout is the
 * model id alone (for `--model`); a human-readable note goes to stderr.
 *
 * Needs the build provider's credential in the environment (TOKENREPLY_API_KEY).
 */
export async function main(): Promise<number> {
  const entry = selectForStage("build");
  const provider = resolveProvider(entry.provider);
  if (!provider) {
    console.error(`pick-build-model: no such provider "${entry.provider}"`);
    return 1;
  }
  const apiKey = process.env[provider.credentialEnv]?.trim();
  if (!apiKey) {
    console.error(`pick-build-model: no ${provider.credentialEnv} in the environment`);
    return 1;
  }
  const choice = await pickBuildModel(tokenReplyProbe(provider.baseUrl, apiKey));
  console.error(
    choice.usedFallback
      ? `pick-build-model: primary "${entry.model}" did not answer; using fallback "${choice.model}"`
      : `pick-build-model: primary "${choice.model}" is live`,
  );
  console.log(choice.model);
  return 0;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().then((code) => {
    process.exitCode = code;
  });
}
