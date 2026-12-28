import vinext from "vinext";
import { defineConfig } from "vite";
import { readExecutionProfile } from "./scripts/lib/execution-profile.mjs";
import { sites } from "./scripts/build/sites-vite-plugin";
import { connectorPreview } from "./scripts/build/connector-preview-plugin.mjs";
import { appleCredential } from "./scripts/build/apple-credential-plugin";
import { fileURLToPath } from "node:url";

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";
const managedLinux = readExecutionProfile() === "managed-linux";
const standalone = process.env.REMINDERS_DEPLOYMENT === "cloudflare";

export default defineConfig(async ({ command }) => {
  // Use Miniflare's local Request.cf placeholder unless fetching is requested.
  process.env.CLOUDFLARE_CF_FETCH_ENABLED ??= "false";
  process.env.WRANGLER_SEND_METRICS ??= "false";

  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.WRANGLER_REGISTRY_PATH ??= ".wrangler/dev-registry";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      ...(managedLinux
        ? { host: "0.0.0.0", allowedHosts: ["terminal.local"] }
        : {}),
      ...(isCodexSeatbeltSandbox
        ? { watch: { useFsEvents: false, usePolling: true } }
        : {}),
    },
    plugins: [
      appleCredential(),
      vinext(),
      ...(!standalone ? [sites({ mockAuth: !managedLinux }), connectorPreview()] : []),
      cloudflare({
        types: { generate: false },
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        ...(command === "serve" && !standalone
          ? {
              config: ({ worker, ...config }) => ({
                ...config,
                worker: {
                  ...worker,
                  env: {
                    ...worker.env,
                    CONNECTORS: { type: "worker", worker: "sites-connector-preview", exportName: "ConnectorPreview" },
                  },
                },
              }),
              auxiliaryWorkers: [{
                config: {
                  name: "sites-connector-preview",
                  entrypoint: fileURLToPath(new URL("./src/platform/connector-preview-worker.mjs", import.meta.url)),
                  compatibilityDate: "2026-05-15",
                },
              }],
            }
          : {}),
      }),
    ],
  };
});
