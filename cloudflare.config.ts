import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "supstealer-home",
    main: "./src/worker.js",
    compatibilityDate: "2026-12-10",
    observability: {
      enabled: true,
      logs: {
        enabled: true,
        invocationLogs: true,
      },
      traces: {
        enabled: true,
      },
    },
    assets: {
      directory: "./public",
      binding: "ASSETS",
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
  },
});
