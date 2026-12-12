// Cloudflare Worker for cards.supstealer.com
// Edge-cached Pokemon TCG high-res card proxy + KV custom holographic cards vault

const CARD_IMAGE_MAP = {
  "umbreon-vmax": "https://images.pokemontcg.io/swsh7/215_hires.png",
  "charizard-vmax-sv": "https://images.pokemontcg.io/swsh45sv/SV107_hires.png",
  "pikachu-vmax-rainbow": "https://images.pokemontcg.io/swsh4/188_hires.png",
  "arceus-vstar-gold": "https://images.pokemontcg.io/swsh12pt5gg/GG70_hires.png",
  "rayquaza-vmax": "https://images.pokemontcg.io/swsh7/218_hires.png",
  "giratina-v": "https://images.pokemontcg.io/swsh11/186_hires.png",
  "gengar-vmax": "https://images.pokemontcg.io/swsh8/271_hires.png",
  "charizard-ex-151": "https://images.pokemontcg.io/sv3pt5/199_hires.png",
  "lugia-v": "https://images.pokemontcg.io/swsh12/186_hires.png",
  "mewtwo-vstar-gg": "https://images.pokemontcg.io/swsh12pt5gg/GG44_hires.png",
  "mew-ex-gold": "https://images.pokemontcg.io/sv3pt5/205_hires.png",
  "charizard-vstar-rb": "https://images.pokemontcg.io/swsh9/174_hires.png",
  "radiant-greninja": "https://images.pokemontcg.io/swsh10/46_hires.png",
  "radiant-charizard": "https://images.pokemontcg.io/pgo/11_hires.png",
  "gardevoir-ex-sir": "https://images.pokemontcg.io/sv1/245_hires.png",
  "pikachu-secret": "https://images.pokemontcg.io/swsh12pt5/160_hires.png",
  "card-back": "https://tcg.pokemon.com/assets/img/global/tcg-card-back-2x.jpg",
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".json": "application/json; charset=utf-8",
};

function mimeFor(path) {
  const i = path.lastIndexOf(".");
  return (i >= 0 && MIME[path.slice(i).toLowerCase()]) || "application/octet-stream";
}

function jsonRes(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      ...extraHeaders,
    },
  });
}

function toHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return toHex(arr);
}

async function sha256Hex(str) {
  return toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)));
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function signToken(secret) {
  const exp = String(Date.now() + 30 * 86400 * 1000);
  const sig = await sha256Hex(`${exp}.${secret}`);
  return `${exp}.${sig}`;
}

async function verifyToken(token, secret) {
  if (!token || !secret) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [exp, sig] = parts;
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await sha256Hex(`${exp}.${secret}`));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;
    const originBase = env.STATIC_ORIGIN || "";

    if (request.method === "OPTIONS") return jsonRes({ ok: true }, 204);

    // 1. Edge-cached Pokemon TCG high-res artwork proxy
    if (p.startsWith("/api/img/")) {
      const id = p.slice("/api/img/".length).replace(/[^a-z0-9_-]/gi, "");
      const upstreamUrl = CARD_IMAGE_MAP[id];
      if (!upstreamUrl) return new Response("Card image not found", { status: 404 });

      const upstream = await fetch(upstreamUrl, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; supstealer-cards/1.0)", Accept: "image/*,*/*" },
        cf: { cacheEverything: true, cacheTtl: 2592000 },
      });
      if (!upstream.ok) return new Response("Upstream image unavailable", { status: 502 });

      return new Response(upstream.body, {
        status: 200,
        headers: {
          "Content-Type": upstream.headers.get("Content-Type") || "image/png",
          "Cache-Control": "public, max-age=2592000, immutable",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    // 2. Custom Cards Cloud KV API
    if (p === "/api/cards" && request.method === "GET") {
      const list = (env.CARDS_KV && (await env.CARDS_KV.get("cards:custom", "json"))) || [];
      return jsonRes({ cards: list }, 200, { "Cache-Control": "public, max-age=15" });
    }

    if (p === "/api/auth/status" && request.method === "GET") {
      const cred = env.CARDS_KV ? await env.CARDS_KV.get("auth:cred", "json") : null;
      return jsonRes({ initialized: Boolean(cred) });
    }

    if (p === "/api/auth/setup" && request.method === "POST") {
      if (!env.CARDS_KV) return jsonRes({ error: "KV storage not configured" }, 500);
      const existing = await env.CARDS_KV.get("auth:cred", "json");
      if (existing) return jsonRes({ error: "管理密码已设置，请直接验证登录" }, 409);
      const body = await request.json().catch(() => ({}));
      const pass = String(body.passphrase || "");
      if (pass.length < 6) return jsonRes({ error: "密码至少 6 位" }, 400);
      const salt = randomHex(16);
      const secret = randomHex(32);
      const hash = await sha256Hex(`${salt}:${pass}`);
      await env.CARDS_KV.put("auth:cred", JSON.stringify({ salt, hash, secret }));
      return jsonRes({ token: await signToken(secret) });
    }

    if (p === "/api/auth/login" && request.method === "POST") {
      if (!env.CARDS_KV) return jsonRes({ error: "KV storage not configured" }, 500);
      const cred = await env.CARDS_KV.get("auth:cred", "json");
      if (!cred) return jsonRes({ error: "尚未设置管理密码" }, 400);
      const body = await request.json().catch(() => ({}));
      const pass = String(body.passphrase || "");
      if (!safeEqual(await sha256Hex(`${cred.salt}:${pass}`), cred.hash)) {
        return jsonRes({ error: "密码不正确" }, 401);
      }
      return jsonRes({ token: await signToken(cred.secret) });
    }

    if (p === "/api/cards" && request.method === "POST") {
      if (!env.CARDS_KV) return jsonRes({ error: "KV storage not configured" }, 500);
      const cred = await env.CARDS_KV.get("auth:cred", "json");
      const auth = request.headers.get("Authorization") || "";
      const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
      if (!cred || !(await verifyToken(token, cred.secret))) {
        return jsonRes({ error: "身份验证失效，请重新验证" }, 401);
      }
      const body = await request.json().catch(() => ({}));
      const name = String(body.name || "").trim();
      const image = String(body.image || "").trim();
      if (!name || !image) return jsonRes({ error: "名称与卡面图片不能为空" }, 400);
      if (image.length > 420000) return jsonRes({ error: "图片体积过大，请换一张或压缩后上传" }, 400);

      const card = {
        id: `custom-${Date.now().toString(36)}`,
        name: name.slice(0, 48),
        enName: String(body.enName || "").trim().slice(0, 64),
        set: String(body.set || "SUP CUSTOM").trim().slice(0, 40),
        hp: String(body.hp || "").trim().slice(0, 12),
        foil: String(body.foil || "rainbow").replace(/[^a-z0-9-]/gi, ""),
        glow: /^#[0-9a-f]{6}$/i.test(String(body.glow || "")) ? body.glow : "#38bdf8",
        rarity: String(body.rarity || "Custom Holo").slice(0, 40),
        showFrame: Boolean(body.showFrame),
        isCustom: true,
        series: "custom",
        image,
        createdAt: new Date().toISOString(),
      };

      const list = (await env.CARDS_KV.get("cards:custom", "json")) || [];
      list.unshift(card);
      await env.CARDS_KV.put("cards:custom", JSON.stringify(list.slice(0, 80)));
      return jsonRes({ card }, 201);
    }

    if (p.startsWith("/api/cards/") && request.method === "DELETE") {
      if (!env.CARDS_KV) return jsonRes({ error: "KV storage not configured" }, 500);
      const cred = await env.CARDS_KV.get("auth:cred", "json");
      const auth = request.headers.get("Authorization") || "";
      const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
      if (!cred || !(await verifyToken(token, cred.secret))) {
        return jsonRes({ error: "身份验证失效" }, 401);
      }
      const id = p.slice("/api/cards/".length).replace(/[^a-z0-9_-]/gi, "");
      const list = (await env.CARDS_KV.get("cards:custom", "json")) || [];
      const next = list.filter((c) => c.id !== id);
      await env.CARDS_KV.put("cards:custom", JSON.stringify(next));
      return jsonRes({ deleted: id });
    }

    // 3. Static Files from pinned GitHub commit
    if (originBase) {
      const filePath = p === "/" || p === "/index.html" ? "/index.html" : p;
      if (filePath.includes("..") || !/^\/[a-zA-Z0-9._\/-]+$/.test(filePath)) {
        return new Response("Not Found", { status: 404 });
      }
      const isHtml = filePath === "/index.html";
      const upstream = await fetch(`${originBase}${filePath}`, {
        cf: { cacheEverything: true, cacheTtl: isHtml ? 120 : 86400 },
      });
      if (!upstream.ok) return new Response("Not Found", { status: 404 });
      return new Response(upstream.body, {
        status: 200,
        headers: {
          "Content-Type": mimeFor(filePath),
          "Cache-Control": isHtml ? "public, max-age=60, must-revalidate" : "public, max-age=31536000, immutable",
        },
      });
    }

    return new Response("Not Found", { status: 404 });
  },
};
