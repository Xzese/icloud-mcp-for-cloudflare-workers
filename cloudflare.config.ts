// Framework build only. Production bindings come from the deployment template.
import hosting from "./.openai/hosting.json" with { type: "json" };

const config = {
  worker: {
    name: "icloud-reminders-mcp-server",
    compatibilityDate: "2026-05-15",
    compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
    entrypoint: process.env.REMINDERS_DEPLOYMENT === "cloudflare" ? "./src/index.ts" : "./src/worker.ts",
    env: {
      [hosting.d1]: { type: "d1", name: "site-creator-d1", id: "00000000-0000-4000-8000-000000000000" },
      [hosting.r2]: { type: "r2", name: "site-creator-r2" },
    },
  },
};
export default config;
