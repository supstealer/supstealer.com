export default {
  name: "supstealer-blog",
  main: "src/worker.js",
  compatibility_date: "2026-12-12",
  observability: {
    enabled: true,
    logs: { enabled: true, invocation_logs: true },
    traces: { enabled: true },
  },
  kv_namespaces: [
    {
      binding: "BLOG_KV",
      id: "18bd79a324df4d4395748e202bc95523",
    },
  ],
};
