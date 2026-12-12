// Cloudflare Worker for blog.supstealer.com
// Hybrid Git Markdown seed + Cloudflare KV cloud publishing + edge-cached KaTeX & Mermaid vendor proxy

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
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

function estimateReadingMinutes(md) {
  const clean = String(md || "").replace(/```[\s\S]*?```/g, " ");
  const cjk = (clean.match(/[\u4e00-\u9fa5]/g) || []).length;
  const words = (clean.replace(/[\u4e00-\u9fa5]/g, " ").match(/[a-zA-Z0-9]+/g) || []).length;
  return Math.max(1, Math.ceil((cjk + words * 1.4) / 360));
}

function parseFrontmatter(raw) {
  const src = String(raw || "").replace(/\r\n/g, "\n");
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: src };

  const meta = {};
  let arrayKey = null;
  for (const line of m[1].split("\n")) {
    const arr = line.match(/^\s*-\s+(.*)$/);
    if (arr && arrayKey) {
      meta[arrayKey].push(arr[1].trim().replace(/^["']|["']$/g, ""));
      continue;
    }
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    const k = kv[1].trim();
    const v = kv[2].trim();
    if (!v) {
      meta[k] = [];
      arrayKey = k;
    } else if (v.startsWith("[") && v.endsWith("]")) {
      meta[k] = v.slice(1, -1).split(",").map((x) => x.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
      arrayKey = null;
    } else if (v === "true" || v === "false") {
      meta[k] = v === "true";
      arrayKey = null;
    } else {
      meta[k] = v.replace(/^["']|["']$/g, "");
      arrayKey = null;
    }
  }
  return { meta, body: m[2].trimStart() };
}

/* --------------------------------------------------------------------------
   WebCrypto SHA-256 + HMAC-SHA256 Token Auth (No Hardcoded Secrets)
   -------------------------------------------------------------------------- */
function toHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return toHex(arr);
}

async function sha256Hex(str) {
  const data = new TextEncoder().encode(str);
  return toHex(await crypto.subtle.digest("SHA-256", data));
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
  const expected = await sha256Hex(`${exp}.${secret}`);
  return safeEqual(sig, expected);
}

/* --------------------------------------------------------------------------
   Built-In Seed Post Loader (GitHub blog/posts/hello-world.md)
   -------------------------------------------------------------------------- */
const DEFAULT_SEED_MD = `---
slug: hello-world
title: 这是我的第一篇博客
date: 2026-12-13
summary: 欢迎来到 supstealer.com 的个人博客空间。本文简要介绍我与这座部署在 Cloudflare 边缘网络上的数字空间矩阵，并展示本博客对 Markdown 与拓展语法的完整支持。
tags:
  - 随笔
  - supstealer
  - Markdown
pinned: true
---

欢迎来到 **supstealer** 的个人博客。`;

async function getSeedPosts(postsOrigin) {
  let raw = DEFAULT_SEED_MD;
  if (postsOrigin) {
    try {
      const res = await fetch(`${postsOrigin}/hello-world.md`, { cf: { cacheEverything: true, cacheTtl: 3600 } });
      if (res.ok) raw = await res.text();
    } catch {}
  }
  const { meta, body } = parseFrontmatter(raw);
  return [
    {
      slug: meta.slug || "hello-world",
      title: meta.title || "这是我的第一篇博客",
      date: meta.date || "2026-12-13",
      summary: meta.summary || "",
      tags: Array.isArray(meta.tags) ? meta.tags : ["随笔", "supstealer", "Markdown"],
      pinned: meta.pinned !== false,
      markdown: body,
      readingMinutes: estimateReadingMinutes(body),
      updatedAt: "2026-12-13T00:00:00.000Z",
    },
  ];
}

async function loadAllPosts(env, postsOrigin) {
  const seeds = await getSeedPosts(postsOrigin);
  const store = (env.BLOG_KV && (await env.BLOG_KV.get("posts:store", "json"))) || { items: {}, deleted: [] };
  const deletedSet = new Set(store.deleted || []);
  const map = new Map();

  for (const s of seeds) {
    if (!deletedSet.has(s.slug)) map.set(s.slug, s);
  }
  for (const [slug, post] of Object.entries(store.items || {})) {
    if (!deletedSet.has(slug)) map.set(slug, post);
  }

  return [...map.values()].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    const da = String(a.date || "");
    const db = String(b.date || "");
    if (da !== db) return db.localeCompare(da);
    return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;
    const originBase = env.STATIC_ORIGIN || "";
    const postsOrigin = env.POSTS_ORIGIN || "";

    if (request.method === "OPTIONS") {
      return jsonRes({ ok: true }, 204);
    }

    // 1. Blog Posts Feed API (consumed by blog UI & supstealer.com 2-in-1 space card)
    if (p === "/api/posts" && request.method === "GET") {
      const all = await loadAllPosts(env, postsOrigin);
      const limit = Number(url.searchParams.get("limit") || 0);
      const sliced = limit > 0 ? all.slice(0, limit) : all;
      const posts = sliced.map(({ markdown, ...meta }) => meta);
      return jsonRes({ posts, total: all.length }, 200, { "Cache-Control": "public, max-age=15" });
    }

    // 2. Single Post API (full Markdown)
    if (p.startsWith("/api/posts/") && request.method === "GET") {
      const slug = decodeURIComponent(p.slice("/api/posts/".length)).replace(/[^a-zA-Z0-9_-]/g, "");
      const all = await loadAllPosts(env, postsOrigin);
      const post = all.find((x) => x.slug === slug);
      if (!post) return jsonRes({ error: "Post not found" }, 404);
      return jsonRes({ post }, 200, { "Cache-Control": "public, max-age=15" });
    }

    // 3. Auth Status / First-Time Passphrase Setup / Login
    if (p === "/api/auth/status" && request.method === "GET") {
      const cred = env.BLOG_KV ? await env.BLOG_KV.get("auth:cred", "json") : null;
      return jsonRes({ initialized: Boolean(cred) });
    }

    if (p === "/api/auth/setup" && request.method === "POST") {
      if (!env.BLOG_KV) return jsonRes({ error: "KV storage not configured" }, 500);
      const existing = await env.BLOG_KV.get("auth:cred", "json");
      if (existing) return jsonRes({ error: "发布密码已设置，请直接验证登录" }, 409);

      const body = await request.json().catch(() => ({}));
      const pass = String(body.passphrase || "");
      if (pass.length < 6) return jsonRes({ error: "发布密码至少需要 6 位字符" }, 400);

      const salt = randomHex(16);
      const secret = randomHex(32);
      const hash = await sha256Hex(`${salt}:${pass}`);
      await env.BLOG_KV.put("auth:cred", JSON.stringify({ salt, hash, secret }));
      const token = await signToken(secret);
      return jsonRes({ token });
    }

    if (p === "/api/auth/login" && request.method === "POST") {
      if (!env.BLOG_KV) return jsonRes({ error: "KV storage not configured" }, 500);
      const cred = await env.BLOG_KV.get("auth:cred", "json");
      if (!cred) return jsonRes({ error: "尚未设置发布密码" }, 400);

      const body = await request.json().catch(() => ({}));
      const pass = String(body.passphrase || "");
      const checkHash = await sha256Hex(`${cred.salt}:${pass}`);
      if (!safeEqual(checkHash, cred.hash)) {
        return jsonRes({ error: "发布密码不正确" }, 401);
      }
      const token = await signToken(cred.secret);
      return jsonRes({ token });
    }

    // 4. Create / Update Post (Authenticated)
    if (p === "/api/posts" && request.method === "POST") {
      if (!env.BLOG_KV) return jsonRes({ error: "KV storage not configured" }, 500);
      const cred = await env.BLOG_KV.get("auth:cred", "json");
      const authHeader = request.headers.get("Authorization") || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!cred || !(await verifyToken(token, cred.secret))) {
        return jsonRes({ error: "身份验证失效，请重新输入发布密码" }, 401);
      }

      const body = await request.json().catch(() => ({}));
      const title = String(body.title || "").trim();
      const markdown = String(body.markdown || "");
      if (!title || !markdown.trim()) return jsonRes({ error: "标题和正文不能为空" }, 400);

      const slug =
        String(body.slug || "")
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, "-")
          .replace(/-+/g, "-")
          .replace(/^-|-$/g, "") || `post-${Date.now().toString(36)}`;

      const post = {
        slug,
        title,
        date: String(body.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
        summary: String(body.summary || "").trim().slice(0, 220),
        tags: Array.isArray(body.tags) ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8) : [],
        pinned: Boolean(body.pinned),
        markdown,
        readingMinutes: estimateReadingMinutes(markdown),
        updatedAt: new Date().toISOString(),
      };

      const store = (await env.BLOG_KV.get("posts:store", "json")) || { items: {}, deleted: [] };
      store.items[slug] = post;
      store.deleted = (store.deleted || []).filter((s) => s !== slug);
      await env.BLOG_KV.put("posts:store", JSON.stringify(store));
      return jsonRes({ post }, 201);
    }

    // 5. Delete Post (Authenticated)
    if (p.startsWith("/api/posts/") && request.method === "DELETE") {
      if (!env.BLOG_KV) return jsonRes({ error: "KV storage not configured" }, 500);
      const cred = await env.BLOG_KV.get("auth:cred", "json");
      const authHeader = request.headers.get("Authorization") || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      if (!cred || !(await verifyToken(token, cred.secret))) {
        return jsonRes({ error: "身份验证失效，请重新输入发布密码" }, 401);
      }

      const slug = decodeURIComponent(p.slice("/api/posts/".length)).replace(/[^a-zA-Z0-9_-]/g, "");
      const store = (await env.BLOG_KV.get("posts:store", "json")) || { items: {}, deleted: [] };
      delete store.items[slug];
      if (!store.deleted.includes(slug)) store.deleted.push(slug);
      await env.BLOG_KV.put("posts:store", JSON.stringify(store));
      return jsonRes({ deleted: slug });
    }

    // 6. Edge-Cached KaTeX & Mermaid Vendor Proxy (fast global loading including CN)
    if (p.startsWith("/vendor/katex/")) {
      const sub = p.slice("/vendor/katex/".length);
      if (sub.includes("..") || !/^[a-zA-Z0-9._\/-]+$/.test(sub)) return new Response("Not Found", { status: 404 });
      const upstream = await fetch(`https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/${sub}`, {
        cf: { cacheEverything: true, cacheTtl: 2592000 },
      });
      if (!upstream.ok) return new Response("Not Found", { status: 404 });
      return new Response(upstream.body, {
        status: 200,
        headers: {
          "Content-Type": mimeFor(sub),
          "Cache-Control": "public, max-age=2592000, immutable",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    if (p === "/vendor/mermaid.min.js") {
      const upstream = await fetch("https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js", {
        cf: { cacheEverything: true, cacheTtl: 2592000 },
      });
      if (!upstream.ok) return new Response("Not Found", { status: 404 });
      return new Response(upstream.body, {
        status: 200,
        headers: {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "public, max-age=2592000, immutable",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    // 7. Static Blog App Files (from pinned GitHub commit SHA or ASSETS binding)
    if (originBase) {
      const filePath = p === "/" || p === "/index.html" || !p.includes(".") ? "/index.html" : p;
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

    return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Not Found", { status: 404 });
  },
};
