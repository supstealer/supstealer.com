import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const outDir = path.join(projectRoot, "public", "favicons");
fs.mkdirSync(outDir, { recursive: true });

const TARGETS = [
  // My Spaces
  { host: "coin.supstealer.com", url: "https://coin.supstealer.com" },
  { host: "jp.supstealer.com", url: "https://jp.supstealer.com" },
  { host: "start.supstealer.com", url: "https://start.supstealer.com" },
  { host: "lecture-2-0.pages.dev", url: "https://lecture-2-0.pages.dev" },
  { host: "dash.cloudflare.com", url: "https://dash.cloudflare.com" },

  // AI
  { host: "chat.qwen.ai", url: "https://chat.qwen.ai" },
  { host: "chatgpt.com", url: "https://chatgpt.com" },
  { host: "claude.ai", url: "https://claude.ai" },
  { host: "gemini.google.com", url: "https://gemini.google.com" },
  { host: "chat.deepseek.com", url: "https://chat.deepseek.com" },
  { host: "perplexity.ai", url: "https://www.perplexity.ai" },
  { host: "huggingface.co", url: "https://huggingface.co" },
  { host: "openrouter.ai", url: "https://openrouter.ai" },

  // Dev
  { host: "github.com", url: "https://github.com" },
  { host: "vercel.com", url: "https://vercel.com" },
  { host: "developer.mozilla.org", url: "https://developer.mozilla.org" },
  { host: "npmjs.com", url: "https://www.npmjs.com" },
  { host: "codepen.io", url: "https://codepen.io" },
  { host: "caniuse.com", url: "https://caniuse.com" },
  { host: "developers.cloudflare.com", url: "https://developers.cloudflare.com" },
  { host: "stackoverflow.com", url: "https://stackoverflow.com" },

  // Design
  { host: "recent.design", url: "https://recent.design" },
  { host: "godly.website", url: "https://godly.website" },
  { host: "moonshot.cn", url: "https://www.moonshot.cn" },
  { host: "rauno.me", url: "https://rauno.me" },
  { host: "emilkowal.ski", url: "https://emilkowal.ski" },
  { host: "joshwcomeau.com", url: "https://www.joshwcomeau.com" },
  { host: "antfu.me", url: "https://antfu.me" },
  { host: "innei.in", url: "https://innei.in" },
  { host: "figma.com", url: "https://www.figma.com" },

  // Tools
  { host: "notion.so", url: "https://www.notion.so" },
  { host: "linear.app", url: "https://linear.app" },
  { host: "excalidraw.com", url: "https://excalidraw.com" },
  { host: "squoosh.app", url: "https://squoosh.app" },
  { host: "transform.tools", url: "https://transform.tools" },
  { host: "regex101.com", url: "https://regex101.com" },
  { host: "raycast.com", url: "https://www.raycast.com" },

  // Read
  { host: "news.ycombinator.com", url: "https://news.ycombinator.com" },
  { host: "v2ex.com", url: "https://www.v2ex.com" },
  { host: "sspai.com", url: "https://sspai.com" },
  { host: "ruanyifeng.com", url: "https://www.ruanyifeng.com/blog/" },
  { host: "bilibili.com", url: "https://www.bilibili.com" },
  { host: "youtube.com", url: "https://www.youtube.com" },
  { host: "x.com", url: "https://x.com" },
  { host: "producthunt.com", url: "https://www.producthunt.com" },
];

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function detectImageExt(buf, contentType = "", urlStr = "") {
  if (!buf || buf.length < 40) return null;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  // GIF
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return "gif";
  // WEBP
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  // ICO / CUR
  if (buf[0] === 0x00 && buf[1] === 0x00 && (buf[2] === 0x01 || buf[2] === 0x02) && buf[3] === 0x00) return "ico";
  // SVG
  const head = buf.slice(0, 600).toString("utf8").trimStart();
  if (head.includes("<svg") || (contentType.includes("svg") && head.startsWith("<"))) {
    if (!head.toLowerCase().includes("<html") && !head.toLowerCase().includes("<!doctype html")) {
      return "svg";
    }
  }
  return null;
}

async function fetchWithTimeout(url, timeoutMs = 7000) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: ctrl.signal,
      headers: {
        "User-Agent": UA,
        Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
      },
    });
    if (!res.ok) return null;
    const ab = await res.arrayBuffer();
    return {
      buf: Buffer.from(ab),
      contentType: res.headers.get("content-type") || "",
      finalUrl: res.url,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(id);
  }
}

function extractIconLinksFromHtml(html, baseUrl) {
  const links = [];
  const tagRe = /<link\b[^>]*>/gi;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    const tag = m[0];
    const relMatch = tag.match(/\brel\s*=\s*["']([^"']+)["']/i);
    const hrefMatch = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i);
    if (!relMatch || !hrefMatch) continue;
    const rel = relMatch[1].toLowerCase();
    if (!rel.includes("icon")) continue;
    if (rel.includes("mask-icon")) continue; // monochrome safari mask often black-only
    const sizesMatch = tag.match(/\bsizes\s*=\s*["'](\d+)/i);
    const size = sizesMatch ? Number(sizesMatch[1]) : 0;
    const rawHref = hrefMatch[1].trim();
    if (!rawHref || rawHref.startsWith("data:")) continue;
    try {
      const resolved = new URL(rawHref, baseUrl).href;
      let score = 10;
      if (resolved.endsWith(".svg") || tag.includes("image/svg")) score += 50;
      if (rel.includes("apple-touch-icon")) score += 35;
      if (size >= 64 && size <= 256) score += 40;
      else if (size >= 32) score += 25;
      links.push({ url: resolved, score });
    } catch {
      // ignore invalid URL
    }
  }
  links.sort((a, b) => b.score - a.score);
  return links.map((l) => l.url);
}

async function crawlOne(target) {
  const { host, url } = target;
  const origin = new URL(url).origin;
  const candidates = [];

  // 1. Crawl target HTML for <link rel="icon">
  const page = await fetchWithTimeout(url, 6500);
  if (page && page.contentType.includes("text/html")) {
    const html = page.buf.toString("utf8").slice(0, 120000);
    candidates.push(...extractIconLinksFromHtml(html, page.finalUrl || url));
  }

  // 2. Direct root icon paths
  candidates.push(`${origin}/favicon.svg`, `${origin}/apple-touch-icon.png`, `${origin}/favicon.png`, `${origin}/favicon.ico`);

  // 3. Reliable high-res favicon services as fallback (handles CF-protected sites)
  candidates.push(
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`,
    `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`,
    `https://icon.horse/icon/${encodeURIComponent(host)}`
  );

  const seen = new Set();
  for (const cand of candidates) {
    if (seen.has(cand)) continue;
    seen.add(cand);
    const res = await fetchWithTimeout(cand, 6500);
    if (!res) continue;
    const ext = detectImageExt(res.buf, res.contentType, cand);
    if (!ext) continue;
    // Skip tiny 1x1 tracking pixels or Google's tiny generic 726-byte default globe when better source may exist
    if (ext === "png" && res.buf.length < 220) continue;
    if (cand.includes("google.com/s2/favicons") && res.buf.length === 726) continue;
    // Cap huge unoptimized images at 200 KB so Worker assets stay snappy
    if (res.buf.length > 220000) continue;

    const safeName = host.replace(/[^a-z0-9.-]/gi, "_");
    const fileName = `${safeName}.${ext}`;
    fs.writeFileSync(path.join(outDir, fileName), res.buf);
    return { host, file: `/favicons/${fileName}`, ext, bytes: res.buf.length, source: cand };
  }
  return { host, file: null, ext: null, bytes: 0, source: null };
}

async function run() {
  const results = [];
  const concurrency = 6;
  let idx = 0;

  async function worker() {
    while (idx < TARGETS.length) {
      const current = TARGETS[idx++];
      const r = await crawlOne(current);
      results.push(r);
      const status = r.file ? `OK  ${r.file.padEnd(40)} ${(r.bytes / 1024).toFixed(1).padStart(5)}KB  <- ${r.source.slice(0, 62)}` : `MISS ${r.host}`;
      console.log(status);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));

  const map = {};
  for (const r of results) {
    if (r.file) map[r.host] = r.file;
  }
  const okCount = Object.keys(map).length;
  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(map, null, 2), "utf8");
  console.log(`\nDone! Crawled ${okCount}/${TARGETS.length} favicons into public/favicons/`);
}

run();
