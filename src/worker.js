export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Dynamic favicon crawler/proxy for user-added custom bookmarks
    if (url.pathname === "/api/favicon") {
      const rawDomain = (url.searchParams.get("domain") || "").trim().toLowerCase();
      if (!/^[a-z0-9.-]{2,253}$/.test(rawDomain) || !rawDomain.includes(".") || rawDomain.includes("..")) {
        return new Response("Invalid domain", { status: 400 });
      }

      const sources = [
        `https://www.google.com/s2/favicons?domain=${encodeURIComponent(rawDomain)}&sz=128`,
        `https://icons.duckduckgo.com/ip3/${encodeURIComponent(rawDomain)}.ico`,
      ];

      for (const src of sources) {
        try {
          const upstream = await fetch(src, {
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; supstealer-favicon/1.0)",
              Accept: "image/*,*/*;q=0.8",
            },
            cf: { cacheEverything: true, cacheTtl: 604800 },
          });
          if (upstream.ok) {
            const ct = upstream.headers.get("content-type") || "image/png";
            if (ct.includes("image") || ct.includes("icon") || ct.includes("octet-stream")) {
              return new Response(upstream.body, {
                status: 200,
                headers: {
                  "Content-Type": ct,
                  "Cache-Control": "public, max-age=604800, immutable",
                  "X-Content-Type-Options": "nosniff",
                },
              });
            }
          }
        } catch {
          // try next fallback source
        }
      }

      return new Response(null, { status: 404, headers: { "Cache-Control": "public, max-age=3600" } });
    }

    return env.ASSETS.fetch(request);
  },
};
