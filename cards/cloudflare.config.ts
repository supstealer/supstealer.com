export default {
  name: "supstealer-cards",
  main: "src/worker.js",
  compatibility_date: "2026-12-12",
  observability: {
    enabled: true,
    logs: { enabled: true, invocation_logs: true },
    traces: { enabled: true },
  },
  kv_namespaces: [
    {
      binding: "CARDS_KV",
      id: "03fb5dfaa7224cbea3b58d44d22a0e5a",
    },
  ],
};
