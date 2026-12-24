import { pathToFileURL } from "node:url";
import { resolveProvider } from "./providers/registry.ts";
import { selectForStage } from "./model-matrix.ts";
import { pickBuildModel, tokenReplyProbe } from "./runners/resolve-model.ts";

/**
 * Prints the matrix's model for a Build offload dispatch when it answers a health
 * probe: the model id alone on stdout (for `--model`). When it does not answer,
 * prints nothing on stdout and exits 3: the task waits until Jack chooses.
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
  if (!choice.live) {
    console.error(
      `pick-build-model: "${choice.model}" did not answer. Save the work, pause this task and ask Jack before any switch.` +
        (choice.backup ? ` Backup in the matrix: "${choice.backup}".` : ""),
    );
    return 3;
  }
  console.error(`pick-build-model: "${choice.model}" is live`);
  console.log(choice.model);
  return 0;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().then((code) => {
    process.exitCode = code;
  });
}
