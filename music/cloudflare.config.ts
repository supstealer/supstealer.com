import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "supstealer-music",
    main: "./src/worker.js",
    compatibilityDate: "2026-12-11",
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
      runWorkerFirst: ["/api/*", "/covers/*", "/vendor/*"],
    },
  },
});
