import { cp, readFile, writeFile } from "node:fs/promises";
import { convertToWranglerConfig } from "@cloudflare/config";

// Vite plugin v2 emits Cloudflare Build Output. Sites and Wrangler still
// consume dist/server and dist/client, alongside vinext's own build metadata.
export async function packageWorker() {
  const root = ".cloudflare/output/v1/workers/default";
  const { manifest, ...worker } = JSON.parse(await readFile(root + "/worker.config.json", "utf8"));
  if (manifest.mainModule !== "index.js") throw new Error("Unexpected Cloudflare entrypoint");
  const config = convertToWranglerConfig({ worker });
  config.main = manifest.mainModule;
  config.assets = { directory: "../client", binding: "ASSETS" };
  await cp(root + "/bundle", "dist/server", { recursive: true });
  await cp(root + "/assets", "dist/client", { recursive: true });
  await writeFile("dist/server/wrangler.json", JSON.stringify(config, null, 2));
}
