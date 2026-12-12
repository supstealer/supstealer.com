/* ==========================================================================
   SUPSTEALER — Interactive Moonshot Navigation Controller
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEYS = {
    FAVS: "sup_nav_favs_v1",
    CUSTOM: "sup_nav_custom_v1",
    RECENT: "sup_nav_recent_v1",
    ENGINE: "sup_nav_engine_v1",
    CURSOR: "sup_nav_cursor_v1",
  };

  const rawEngine = localStorage.getItem(STORAGE_KEYS.ENGINE) || "local";
  const migratedEngine = rawEngine === "kimi" || rawEngine === "qwen" ? "deepseek" : rawEngine;
  const initialEngine = window.SUP_DATA.engines.some((e) => e.id === migratedEngine)
    ? migratedEngine
    : "local";

  const rawFavs = safeJsonParse(localStorage.getItem(STORAGE_KEYS.FAVS), [
    "b-coin",
    "b-gemini",
    "b-deepseek",
    "b-github",
    "b-recent",
  ]);
  const migratedFavs = rawFavs
    .map((id) => (id === "b-kimi" ? "b-deepseek" : id))
    .filter((id) => id !== "b-jpsync" && id !== "b-moonshot-api");

  const state = {
    engineId: initialEngine,
    category: "all",
    query: "",
    selectedSuggestion: 0,
    favs: new Set(migratedFavs),
    customBookmarks: safeJsonParse(localStorage.getItem(STORAGE_KEYS.CUSTOM), []),
    recent: safeJsonParse(localStorage.getItem(STORAGE_KEYS.RECENT), []),
    showcaseIndex: 0,
    showcaseTimer: null,
    showcasePaused: false,
    editingId: null,
    customCursorEnabled: localStorage.getItem(STORAGE_KEYS.CURSOR) !== "off",
  };

  function safeJsonParse(raw, fallback) {
    try {
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEYS.FAVS, JSON.stringify([...state.favs]));
    localStorage.setItem(STORAGE_KEYS.CUSTOM, JSON.stringify(state.customBookmarks));
    localStorage.setItem(STORAGE_KEYS.RECENT, JSON.stringify(state.recent.slice(0, 6)));
    localStorage.setItem(STORAGE_KEYS.ENGINE, state.engineId);
    localStorage.setItem(STORAGE_KEYS.CURSOR, state.customCursorEnabled ? "on" : "off");
  }

  function getAllBookmarks() {
    return [...state.customBookmarks, ...window.SUP_DATA.bookmarks];
  }

  function getHost(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return url;
    }
  }

  function normalizeUrl(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return "https://" + trimmed;
  }

  function looksLikeUrl(str) {
    const t = str.trim();
    if (!t || /\s/.test(t)) return false;
    if (/^https?:\/\//i.test(t)) return true;
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(t);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ------------------------------------------------------------------------
     Crisp Monochrome SVG Icon Set (100% Zero-Broken-Image Local Icons)
     ------------------------------------------------------------------------ */
  const ICONS = {
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    compass: '<circle cx="12" cy="12" r="9"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    sync: '<path d="M21 12a9 9 0 0 0-15.5-6.3L3 8m0-5v5h5M3 12a9 9 0 0 0 15.5 6.3L21 16m0 5v-5h-5"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
    cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z"/>',
    sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M19 3v4M21 5h-4"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 1v5M15 1v5M9 18v5M15 18v5M1 9h5M1 15h5M18 9h5M18 15h5"/>',
    diamond: '<path d="M12 2 22 12 12 22 2 12 12 2Z"/>',
    wave: '<path d="M2 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    cube: '<path d="M12 2 21 7v10l-9 5-9-5V7l9-5Z"/><path d="M12 22V12M21 7l-9 5-9-5"/>',
    route: '<circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M9 19h4a4 4 0 0 0 0-8h-2a4 4 0 0 1 0-8h4"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    triangle: '<polygon points="12 3 22 20 2 20"/>',
    terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
    package: '<path d="M16.5 9.4 7.5 4.2M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7Z"/><polyline points="3.3 7 12 12 20.7 7"/><line x1="12" y1="22" x2="12" y2="12"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>',
    stack: '<path d="M4 17h16M6 13h12M8 9h8M10 5h4"/>',
    spark: '<path d="M12 2v6M12 16v6M4.9 4.9l4.2 4.2M14.9 14.9l4.2 4.2M2 12h6M16 12h6M4.9 19.1l4.2-4.2M14.9 9.1l4.2-4.2"/>',
    orbit: '<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-25 12 12)"/>',
    cursor: '<path d="m4 4 7.1 17 2.5-7.4L21 11.1 4 4Z"/>',
    motion: '<path d="M4 18c3-10 7-12 16-12"/><circle cx="19" cy="6" r="2"/>',
    play: '<polygon points="6 4 20 12 6 20 6 4"/>',
    flower: '<circle cx="12" cy="12" r="2.5"/><path d="M12 3a3 3 0 0 1 3 3c0 2-3 3.5-3 3.5S9 8 9 6a3 3 0 0 1 3-3Zm0 18a3 3 0 0 1-3-3c0-2 3-3.5 3-3.5s3 1.5 3 3.5a3 3 0 0 1-3 3ZM3 12a3 3 0 0 1 3-3c2 0 3.5 3 3.5 3S8 15 6 15a3 3 0 0 1-3-3Zm18 0a3 3 0 0 1-3 3c-2 0-3.5-3-3.5-3s1.5-3 3.5-3a3 3 0 0 1 3 3Z"/>',
    feather: '<path d="M20.2 12.2a6 6 0 0 0-8.5-8.5L5 10.5V19h8.5l6.7-6.8ZM16 8 2 22"/>',
    pen: '<path d="M12 19 19 12 22 15 15 22 12 19Z"/><path d="M18 13 16.5 5.5 2 2l3.5 14.5L13 18l5-5Z"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
    bolt: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    shuffle: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/>',
    brackets: '<path d="M8 3H6a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h2M16 3h2a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-2"/>',
    command: '<path d="M18 3a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3H6a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3V6a3 3 0 0 0-3-3 3 3 0 0 0-3 3 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 3 3 0 0 0-3-3Z"/>',
    news: '<path d="M4 22h16a2 2 0 0 0 2-2V4H6v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9h4M10 8h8M10 12h8M10 16h5"/>',
    forum: '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z"/>',
    bookmark: '<path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/>',
    video: '<rect x="2" y="5" width="15" height="14" rx="2"/><polygon points="22 7 17 12 22 17 22 7"/>',
    signal: '<path d="M2 20h.01M7 20v-4M12 20v-8M17 20V8M22 20V4"/>',
    rocket: '<path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2 0-2.8a2 2 0 0 0-3-.2Z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.9A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.2 22.2 0 0 1-4 2Z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7"/>',
  };

  function iconSvg(name, size = 18) {
    const inner = ICONS[name] || ICONS.link;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  /* ------------------------------------------------------------------------
     Real Website Favicon Renderer (Local Crawled Icons + Worker Proxy Fallback)
     ------------------------------------------------------------------------ */
  const invertLogoSet = new Set(window.SUP_DATA.invertLogoHosts || []);

  function getFaviconUrl(siteUrl) {
    const host = getHost(siteUrl);
    if (!host || !host.includes(".")) return "";
    const map = window.SUP_DATA.favicons || {};
    if (map[host]) return map[host];
    return `/api/favicon?domain=${encodeURIComponent(host)}`;
  }

  function siteIconHtml(siteUrl, fallbackIcon = "link", size = 20) {
    const host = getHost(siteUrl);
    const favUrl = getFaviconUrl(siteUrl);
    const fallbackSvg = iconSvg(fallbackIcon, Math.max(14, size - 3));
    if (!favUrl) {
      return fallbackSvg;
    }
    const invertCls = invertLogoSet.has(host) ? " site-favicon--invert" : "";
    return `<img class="site-favicon${invertCls}" src="${escapeHtml(favUrl)}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" /><span class="site-favicon-fallback" aria-hidden="true">${fallbackSvg}</span>`;
  }

  // Global capture listener for graceful image fallback -> crisp monochrome SVG
  document.addEventListener(
    "error",
    (e) => {
      const target = e.target;
      if (target && target.tagName === "IMG" && target.classList.contains("site-favicon")) {
        target.parentElement?.classList.add("is-fallback");
      }
    },
    true
  );

  /* ------------------------------------------------------------------------
     Hero Centered Typewriter Effect ("你好，Hello！")
     ------------------------------------------------------------------------ */
  function initHeroTypewriter() {
    const wrap = document.getElementById("hero-typing");
    const textEl = document.getElementById("hero-typing-text");
    if (!wrap || !textEl) return;

    const PHRASE = "你好，Hello！";
    const chars = Array.from(PHRASE);
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      textEl.textContent = PHRASE;
      return;
    }

    let timer = null;
    let index = 0;
    let deleting = false;

    function tick() {
      if (!deleting) {
        index++;
        textEl.textContent = chars.slice(0, index).join("");
        if (index >= chars.length) {
          deleting = true;
          timer = setTimeout(tick, 7500);
          return;
        }
        const ch = chars[index - 1];
        const delay = ch === "，" ? 240 : /[\u4e00-\u9fa5]/.test(ch) ? 130 : 88;
        timer = setTimeout(tick, delay);
      } else {
        index--;
        textEl.textContent = chars.slice(0, index).join("");
        if (index <= 0) {
          deleting = false;
          timer = setTimeout(tick, 320);
          return;
        }
        timer = setTimeout(tick, 48);
      }
    }

    function restart() {
      clearTimeout(timer);
      index = 0;
      deleting = false;
      textEl.textContent = "";
      timer = setTimeout(tick, 80);
    }

    wrap.addEventListener("click", restart);
    restart();
  }

  /* ------------------------------------------------------------------------
     Toast Feedback
     ------------------------------------------------------------------------ */
  let toastTimeout = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => el.classList.remove("is-visible"), 2400);
  }

  /* ------------------------------------------------------------------------
     Custom Moonshot Ring Cursor (Fine pointer devices only)
     ------------------------------------------------------------------------ */
  function initCustomCursor() {
    const isFine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const cursorEl = document.getElementById("moon-cursor");
    const toggleLabel = document.getElementById("cursor-toggle-label");

    function applyCursorPref() {
      if (toggleLabel) {
        toggleLabel.textContent = state.customCursorEnabled ? "已开启" : "已关闭";
      }
      if (!isFine || !cursorEl) return;
      if (state.customCursorEnabled) {
        document.body.classList.add("custom-cursor-active");
        cursorEl.style.display = "flex";
      } else {
        document.body.classList.remove("custom-cursor-active");
        cursorEl.style.display = "none";
      }
    }

    applyCursorPref();

    const toggleBtn = document.getElementById("toggle-cursor-btn");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        state.customCursorEnabled = !state.customCursorEnabled;
        saveState();
        applyCursorPref();
        showToast(state.customCursorEnabled ? "已开启月环光圈指针" : "已切换为系统默认指针");
      });
    }

    if (!isFine || !cursorEl) return;

    let tx = -100;
    let ty = -100;
    let cx = -100;
    let cy = -100;
    let visible = false;

    window.addEventListener(
      "pointermove",
      (e) => {
        tx = e.clientX;
        ty = e.clientY;
        if (!visible) {
          cx = tx;
          cy = ty;
          visible = true;
          cursorEl.classList.add("is-visible");
        }
        const target = e.target;
        const hoverable = target && target.closest && target.closest("a, button, input, textarea, select, [data-cursor-hover]");
        cursorEl.classList.toggle("is-hover", Boolean(hoverable));
      },
      { passive: true }
    );

    document.addEventListener("pointerleave", () => {
      visible = false;
      cursorEl.classList.remove("is-visible");
    });

    window.addEventListener("pointerdown", () => cursorEl.classList.add("is-pressed"));
    window.addEventListener("pointerup", () => cursorEl.classList.remove("is-pressed"));

    function loop() {
      requestAnimationFrame(loop);
      if (!state.customCursorEnabled || !visible) return;
      cx += (tx - cx) * 0.22;
      cy += (ty - cy) * 0.22;
      const w = cursorEl.offsetWidth * 0.5;
      const h = cursorEl.offsetHeight * 0.5;
      cursorEl.style.transform = `translate3d(${(cx - w).toFixed(2)}px, ${(cy - h).toFixed(2)}px, 0)`;
    }

    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------------
     Record Recent Visits & Open Links Cleanly
     ------------------------------------------------------------------------ */
  function recordVisit(item) {
    if (!item || !item.url) return;
    state.recent = [
      { name: item.name, url: item.url },
      ...state.recent.filter((r) => r.url !== item.url),
    ].slice(0, 6);
    saveState();
    renderRecent();
  }

  function renderRecent() {
    const wrap = document.getElementById("recent-strip");
    if (!wrap) return;
    if (!state.recent.length) {
      wrap.innerHTML = "";
      return;
    }
    wrap.innerHTML =
      `<span class="recent-label">最近访问</span>` +
      state.recent
        .map(
          (r) =>
            `<a class="recent-chip" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" data-cursor-hover="true">${escapeHtml(r.name)}</a>`
        )
        .join("");
  }

  /* ------------------------------------------------------------------------
     Reliable Clipboard Copy & Smart Multi-Engine Search Launcher
     - Google / Bing / GitHub / Perplexity: native URL query prefill (?q=)
     - Gemini / DeepSeek: auto-copies prompt synchronously inside user gesture
       before opening tab so Ctrl+V pastes immediately + appends ?q=
     ------------------------------------------------------------------------ */
  function getEngineById(id) {
    return window.SUP_DATA.engines.find((e) => e.id === id) || window.SUP_DATA.engines[0];
  }

  function buildEngineUrl(eng, q) {
    if (!eng || !eng.url) return "";
    const encoded = encodeURIComponent(q);
    if (eng.queryParam) {
      const sep = eng.url.includes("?") ? "&" : "?";
      return `${eng.url}${sep}${eng.queryParam}=${encoded}`;
    }
    return eng.url + encoded;
  }

  function copyTextReliably(text) {
    if (!text) return false;
    let copied = false;
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      ta.style.left = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      copied = document.execCommand("copy");
      document.body.removeChild(ta);
    } catch {
      copied = false;
    }
    if (!copied && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
      copied = true;
    }
    return copied;
  }

  function launchEngineSearch(eng, q) {
    const clean = (q || "").trim();
    if (!eng || !clean) return;
    const targetUrl = buildEngineUrl(eng, clean);
    if (eng.copyOnLaunch) {
      copyTextReliably(clean);
      showToast(`已复制内容并打开 ${eng.label}，按 Ctrl+V 直接粘贴`);
    }
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  }

  /* ------------------------------------------------------------------------
     Hero Command & Search Box (Instant Filter + URL Open + Multi-Engine)
     ------------------------------------------------------------------------ */
  function filterBookmarksByQuery(q) {
    const clean = q.trim().toLowerCase();
    if (!clean) return [];
    const tokens = clean.split(/\s+/);
    return getAllBookmarks()
      .map((bm) => {
        const hay = `${bm.name} ${bm.desc || ""} ${bm.url} ${(bm.tags || []).join(" ")}`.toLowerCase();
        const matches = tokens.every((tk) => hay.includes(tk));
        if (!matches) return null;
        let score = 0;
        if (bm.name.toLowerCase().startsWith(clean)) score += 30;
        if (bm.name.toLowerCase().includes(clean)) score += 15;
        if (getHost(bm.url).includes(clean)) score += 10;
        if (state.favs.has(bm.id)) score += 5;
        return { bm, score };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.bm);
  }

  function buildSearchRows(q, eng, limit = 6) {
    const matches = filterBookmarksByQuery(q).slice(0, limit);
    const rows = [];

    if (looksLikeUrl(q)) {
      const directUrl = normalizeUrl(q);
      rows.push({
        type: "url",
        name: `直接访问 ${getHost(directUrl)}`,
        sub: directUrl,
        url: directUrl,
        icon: "globe",
        host: "直达网址",
      });
    }

    const activeSearchEngine = eng.url ? eng : window.SUP_DATA.engines[1];
    const searchRow = {
      type: "search",
      engineId: activeSearchEngine.id,
      queryText: q,
      name: activeSearchEngine.copyOnLaunch
        ? `向 ${activeSearchEngine.label} 提问「${q}」`
        : `在 ${activeSearchEngine.label} 中搜索「${q}」`,
      sub: activeSearchEngine.copyOnLaunch
        ? `自动复制到剪贴板并打开 ${activeSearchEngine.label}（Ctrl+V 粘贴）`
        : buildEngineUrl(activeSearchEngine, q),
      url: buildEngineUrl(activeSearchEngine, q),
      icon: activeSearchEngine.copyOnLaunch ? "sparkles" : "search",
      host: activeSearchEngine.label,
    };

    const bmRows = matches.map((bm) => ({
      type: "bm",
      name: bm.name,
      sub: bm.desc || bm.url,
      url: bm.url,
      icon: bm.icon || "link",
      host: getHost(bm.url),
    }));

    if (eng.id !== "local") {
      rows.push(searchRow, ...bmRows);
    } else {
      rows.push(...bmRows, searchRow);
    }

    return rows;
  }

  let syncHeroEnginePills = () => {};

  function initCommandBar() {
    const box = document.getElementById("command-box");
    const input = document.getElementById("command-input");
    const clearBtn = document.getElementById("command-clear");
    const sendBtn = document.getElementById("command-send");
    const hintEl = document.getElementById("command-hint-text");
    const suggEl = document.getElementById("command-suggestions");
    const pillsWrap = document.getElementById("engine-pills");

    let currentRows = [];

    function currentEngine() {
      return getEngineById(state.engineId);
    }

    function renderEnginePills() {
      pillsWrap.innerHTML = window.SUP_DATA.engines
        .map(
          (eng) =>
            `<button type="button" class="pill-btn pill-btn--sm ${eng.id === state.engineId ? "active" : ""}" data-engine="${eng.id}" data-cursor-hover="true">${escapeHtml(eng.label)}</button>`
        )
        .join("");

      const eng = currentEngine();
      input.placeholder = eng.placeholder;
      updateHint();
    }

    syncHeroEnginePills = () => {
      renderEnginePills();
      if (input.value.trim()) renderSuggestions();
    };

    function updateHint() {
      const q = input.value.trim();
      const eng = currentEngine();
      if (!q) {
        if (eng.id === "local") {
          hintEl.textContent = "按 / 打开悬浮检索 · 支持站内书签模糊检索与网址直达";
        } else if (eng.copyOnLaunch) {
          hintEl.textContent = `当前引擎：${eng.label} · 按 Enter 自动复制提问并直达（Ctrl+V 粘贴）`;
        } else {
          hintEl.textContent = `当前引擎：${eng.label} · 按 Enter 直接带入关键词搜索`;
        }
        return;
      }
      if (looksLikeUrl(q)) {
        hintEl.textContent = `按 Enter 直接访问 ${normalizeUrl(q)}`;
        return;
      }
      const matches = filterBookmarksByQuery(q);
      if (eng.id === "local") {
        hintEl.textContent = matches.length
          ? `匹配 ${matches.length} 个站点 · Enter 打开首项 · ↑↓ 选择`
          : `站内未找到「${q}」· 按 Enter 将在 Google 中直接搜索`;
      } else if (eng.copyOnLaunch) {
        hintEl.textContent = `按 Enter 自动复制「${q}」并打开 ${eng.label}（Ctrl+V 粘贴）`;
      } else {
        hintEl.textContent = matches.length
          ? `站内匹配 ${matches.length} 项 · Enter 直接在 ${eng.label} 中搜索`
          : `按 Enter 在 ${eng.label} 中直接搜索「${q}」`;
      }
    }

    function renderSuggestions() {
      const q = input.value.trim();
      if (!q) {
        currentRows = [];
        suggEl.classList.remove("is-open");
        suggEl.innerHTML = "";
        return;
      }

      const rows = buildSearchRows(q, currentEngine(), 6);
      currentRows = rows;
      state.selectedSuggestion = Math.min(state.selectedSuggestion, rows.length - 1);

      suggEl.innerHTML = rows
        .map(
          (item, i) => `
          <a class="suggestion-item ${i === state.selectedSuggestion ? "is-selected" : ""}"
             href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer"
             data-sugg-idx="${i}" data-cursor-hover="true">
            <span class="suggestion-left">
              <span class="suggestion-icon">${item.type === "bm" ? siteIconHtml(item.url, item.icon, 18) : iconSvg(item.icon, 15)}</span>
              <span class="suggestion-meta">
                <div class="suggestion-title">${escapeHtml(item.name)}</div>
                <div class="suggestion-sub">${escapeHtml(item.sub)}</div>
              </span>
            </span>
            <span class="suggestion-host">${escapeHtml(item.host)}</span>
          </a>`
        )
        .join("");

      suggEl.classList.add("is-open");
    }

    function launchRowItem(item) {
      if (!item) return;
      if (item.type === "search") {
        launchEngineSearch(getEngineById(item.engineId), item.queryText);
        return;
      }
      if (item.url) {
        recordVisit({ name: item.type === "url" ? getHost(item.url) : item.name, url: item.url });
        window.open(item.url, "_blank", "noopener,noreferrer");
      }
    }

    function executeLaunch() {
      const q = input.value.trim();
      if (!q) {
        input.focus();
        return;
      }

      if (!currentRows.length) {
        currentRows = buildSearchRows(q, currentEngine(), 6);
      }
      const chosen = currentRows[state.selectedSuggestion] || currentRows[0];
      launchRowItem(chosen);
    }

    pillsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-engine]");
      if (!btn) return;
      state.engineId = btn.dataset.engine;
      state.selectedSuggestion = 0;
      saveState();
      renderEnginePills();
      renderSuggestions();
      input.focus();
    });

    input.addEventListener("focus", () => {
      box.classList.add("is-focused");
      if (input.value.trim()) renderSuggestions();
    });

    input.addEventListener("blur", () => {
      box.classList.remove("is-focused");
      setTimeout(() => suggEl.classList.remove("is-open"), 160);
    });

    input.addEventListener("input", () => {
      state.query = input.value;
      state.selectedSuggestion = 0;
      box.classList.toggle("has-value", Boolean(state.query.trim()));
      updateHint();
      renderSuggestions();
      renderDirectory();
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && currentRows.length) {
        e.preventDefault();
        state.selectedSuggestion = (state.selectedSuggestion + 1) % currentRows.length;
        renderSuggestions();
      } else if (e.key === "ArrowUp" && currentRows.length) {
        e.preventDefault();
        state.selectedSuggestion = (state.selectedSuggestion - 1 + currentRows.length) % currentRows.length;
        renderSuggestions();
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        executeLaunch();
      } else if (e.key === "Escape") {
        input.value = "";
        state.query = "";
        currentRows = [];
        box.classList.remove("has-value");
        suggEl.classList.remove("is-open");
        updateHint();
        renderDirectory();
        input.blur();
      }
    });

    clearBtn.addEventListener("click", () => {
      input.value = "";
      state.query = "";
      currentRows = [];
      box.classList.remove("has-value");
      suggEl.classList.remove("is-open");
      updateHint();
      renderDirectory();
      input.focus();
    });

    sendBtn.addEventListener("click", executeLaunch);

    suggEl.addEventListener("mousedown", (e) => {
      if (e.target.closest(".suggestion-item")) {
        // Keep focus inside input so dropdown doesn't close before click fires
        e.preventDefault();
      }
    });

    suggEl.addEventListener("click", (e) => {
      const link = e.target.closest(".suggestion-item");
      if (!link) return;
      e.preventDefault();
      const idx = Number(link.getAttribute("data-sugg-idx"));
      launchRowItem(currentRows[idx]);
      suggEl.classList.remove("is-open");
    });

    renderEnginePills();
  }

  /* ------------------------------------------------------------------------
     Floating Quick Search Command Palette (Spotlight Overlay over Current View)
     ------------------------------------------------------------------------ */
  let openQuickSearch = () => {};
  let closeQuickSearch = () => {};

  function initQuickSearch() {
    const backdrop = document.getElementById("quick-search-modal");
    const dialog = backdrop?.querySelector(".qs-dialog");
    const input = document.getElementById("qs-input");
    const clearBtn = document.getElementById("qs-clear");
    const closeBtn = document.getElementById("qs-close");
    const enginesWrap = document.getElementById("qs-engines");
    const resultsWrap = document.getElementById("qs-results");
    const hintEl = document.getElementById("qs-hint");

    if (!backdrop || !input || !enginesWrap || !resultsWrap) return;

    let qsSelected = 0;
    let qsItems = [];

    function renderQsEngines() {
      enginesWrap.innerHTML = window.SUP_DATA.engines
        .map(
          (eng) =>
            `<button type="button" class="qs-eng-pill ${eng.id === state.engineId ? "active" : ""}" data-qs-engine="${eng.id}" data-cursor-hover="true">${escapeHtml(eng.label)}</button>`
        )
        .join("");

      const eng = getEngineById(state.engineId);
      input.placeholder = eng.placeholder;
      if (hintEl) {
        hintEl.textContent = eng.copyOnLaunch
          ? `↑↓ 选择 · Enter 复制并直达 ${eng.label} · Tab 切引擎 · ESC 关闭`
          : "↑↓ 选择 · Enter 直达 · Tab 切引擎 · ESC 关闭";
      }
    }

    function buildDefaultQsGroups() {
      const flat = [];
      const htmlParts = [];

      if (state.recent.length) {
        htmlParts.push('<div class="qs-section-label">最近访问</div>');
        state.recent.slice(0, 4).forEach((r) => {
          const idx = flat.length;
          const item = {
            type: "bm",
            name: r.name,
            sub: r.url,
            url: r.url,
            icon: "link",
            host: getHost(r.url),
          };
          flat.push(item);
          htmlParts.push(renderQsRowHtml(item, idx));
        });
      }

      htmlParts.push('<div class="qs-section-label">我的空间</div>');
      window.SUP_DATA.mySpaces
        .filter((sp) => Boolean(sp.url))
        .forEach((sp) => {
        const idx = flat.length;
        const item = {
          type: "bm",
          name: sp.title,
          sub: sp.desc,
          url: sp.url,
          icon: "globe",
          host: sp.host,
        };
        flat.push(item);
        htmlParts.push(renderQsRowHtml(item, idx));
      });

      const favItems = getAllBookmarks().filter((b) => state.favs.has(b.id)).slice(0, 5);
      if (favItems.length) {
        htmlParts.push('<div class="qs-section-label">已收藏站点</div>');
        favItems.forEach((bm) => {
          const idx = flat.length;
          const item = {
            type: "bm",
            name: bm.name,
            sub: bm.desc || bm.url,
            url: bm.url,
            icon: bm.icon || "link",
            host: getHost(bm.url),
          };
          flat.push(item);
          htmlParts.push(renderQsRowHtml(item, idx));
        });
      }

      return { flat, html: htmlParts.join("") };
    }

    function renderQsRowHtml(item, idx) {
      return `
        <a class="suggestion-item ${idx === qsSelected ? "is-selected" : ""}"
           href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer"
           data-qs-idx="${idx}" data-cursor-hover="true">
          <span class="suggestion-left">
            <span class="suggestion-icon">${item.type === "bm" ? siteIconHtml(item.url, item.icon, 18) : iconSvg(item.icon, 15)}</span>
            <span class="suggestion-meta">
              <div class="suggestion-title">${escapeHtml(item.name)}</div>
              <div class="suggestion-sub">${escapeHtml(item.sub)}</div>
            </span>
          </span>
          <span class="suggestion-host">${escapeHtml(item.host)}</span>
        </a>`;
    }

    function renderQsResults() {
      const q = input.value.trim();
      dialog?.classList.toggle("has-value", Boolean(q));

      if (!q) {
        const built = buildDefaultQsGroups();
        qsItems = built.flat;
        qsSelected = Math.min(qsSelected, Math.max(0, qsItems.length - 1));
        resultsWrap.innerHTML = built.html;
        highlightSelectedRow();
        return;
      }

      const rows = buildSearchRows(q, getEngineById(state.engineId), 8);
      qsItems = rows;
      qsSelected = Math.min(qsSelected, Math.max(0, rows.length - 1));
      resultsWrap.innerHTML = rows.map((item, idx) => renderQsRowHtml(item, idx)).join("");
      highlightSelectedRow();
    }

    function highlightSelectedRow() {
      const els = resultsWrap.querySelectorAll(".suggestion-item");
      els.forEach((el, idx) => {
        const isSel = idx === qsSelected;
        el.classList.toggle("is-selected", isSel);
        if (isSel) el.scrollIntoView({ block: "nearest" });
      });
    }

    function launchQsItem(item) {
      if (!item) return;
      if (item.type === "search") {
        launchEngineSearch(getEngineById(item.engineId), item.queryText);
      } else if (item.url) {
        recordVisit({ name: item.type === "url" ? getHost(item.url) : item.name, url: item.url });
        window.open(item.url, "_blank", "noopener,noreferrer");
      }
      closeQuickSearch();
    }

    openQuickSearch = () => {
      if (backdrop.classList.contains("is-open")) {
        input.focus();
        input.select();
        return;
      }
      qsSelected = 0;
      renderQsEngines();
      renderQsResults();
      backdrop.classList.add("is-open");
      requestAnimationFrame(() => {
        input.focus();
        input.select();
      });
    };

    closeQuickSearch = () => {
      backdrop.classList.remove("is-open");
    };

    enginesWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-qs-engine]");
      if (!btn) return;
      state.engineId = btn.dataset.qsEngine;
      qsSelected = 0;
      saveState();
      renderQsEngines();
      syncHeroEnginePills();
      renderQsResults();
      input.focus();
    });

    input.addEventListener("input", () => {
      qsSelected = 0;
      renderQsResults();
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && qsItems.length) {
        e.preventDefault();
        qsSelected = (qsSelected + 1) % qsItems.length;
        highlightSelectedRow();
      } else if (e.key === "ArrowUp" && qsItems.length) {
        e.preventDefault();
        qsSelected = (qsSelected - 1 + qsItems.length) % qsItems.length;
        highlightSelectedRow();
      } else if (e.key === "Tab") {
        e.preventDefault();
        const engines = window.SUP_DATA.engines;
        const curIdx = engines.findIndex((en) => en.id === state.engineId);
        const nextIdx = (curIdx + (e.shiftKey ? -1 : 1) + engines.length) % engines.length;
        state.engineId = engines[nextIdx].id;
        qsSelected = 0;
        saveState();
        renderQsEngines();
        syncHeroEnginePills();
        renderQsResults();
      } else if (e.key === "Enter") {
        e.preventDefault();
        launchQsItem(qsItems[qsSelected] || qsItems[0]);
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeQuickSearch();
      }
    });

    clearBtn?.addEventListener("click", () => {
      input.value = "";
      qsSelected = 0;
      renderQsResults();
      input.focus();
    });

    closeBtn?.addEventListener("click", closeQuickSearch);

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeQuickSearch();
    });

    resultsWrap.addEventListener("click", (e) => {
      const link = e.target.closest(".suggestion-item");
      if (!link) return;
      e.preventDefault();
      const idx = Number(link.getAttribute("data-qs-idx"));
      launchQsItem(qsItems[idx]);
    });
  }

  /* ------------------------------------------------------------------------
     Section 2: My Spaces — Crisp Deep-Toned Custom Emblems (Zero Blur)
     ------------------------------------------------------------------------ */
  const SPACE_EMBLEMS = {
    // Deep obsidian-amber metallic Bitcoin emblem
    coin: `
      <svg viewBox="0 0 96 96" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="sp-btc-ring" x1="16" y1="12" x2="80" y2="84" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f3c677"/>
            <stop offset="50%" stop-color="#c6832d"/>
            <stop offset="100%" stop-color="#6b4314"/>
          </linearGradient>
          <linearGradient id="sp-btc-face" x1="18" y1="18" x2="78" y2="78" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#1d1812"/>
            <stop offset="100%" stop-color="#0d0b09"/>
          </linearGradient>
          <linearGradient id="sp-btc-glyph" x1="34" y1="24" x2="62" y2="72" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#fbe1a8"/>
            <stop offset="55%" stop-color="#e5a648"/>
            <stop offset="100%" stop-color="#b57122"/>
          </linearGradient>
        </defs>
        <circle cx="48" cy="48" r="42" stroke="rgba(229,166,72,0.16)" stroke-width="1" stroke-dasharray="3 4"/>
        <circle cx="48" cy="48" r="34" fill="url(#sp-btc-face)" stroke="url(#sp-btc-ring)" stroke-width="2"/>
        <circle cx="48" cy="48" r="28.5" stroke="rgba(243,198,119,0.22)" stroke-width="1"/>
        <g transform="rotate(10 48 48)">
          <path d="M44 26v6m7-6v6M44 64v6m7-6v6" stroke="url(#sp-btc-glyph)" stroke-width="3" stroke-linecap="round"/>
          <path d="M38 32h14.5c4.6 0 8 2.7 8 7.1 0 3.3-2 5.7-5 6.6 3.9.8 6.5 3.6 6.5 7.7 0 5.1-3.9 8.6-9.8 8.6H38V32Z" stroke="url(#sp-btc-glyph)" stroke-width="3.2" stroke-linejoin="round"/>
          <path d="M38 46.5h13.5" stroke="url(#sp-btc-glyph)" stroke-width="3" stroke-linecap="round"/>
        </g>
      </svg>`,

    // Authentic BubeiJapanese Android App Icon (exact vector from BubeiJapanese project)
    jp: `
      <svg viewBox="0 0 108 108" fill="none" aria-hidden="true">
        <defs>
          <clipPath id="sp-bubei-clip">
            <rect x="10" y="10" width="88" height="88" rx="22"/>
          </clipPath>
        </defs>
        <rect x="6" y="6" width="96" height="96" rx="25" stroke="rgba(233,161,120,0.18)" stroke-width="1"/>
        <g clip-path="url(#sp-bubei-clip)">
          <rect x="10" y="10" width="88" height="88" fill="#162138"/>
          <path d="M10,60 Q54,46 98,66 L98,98 L10,98 Z" fill="#223456"/>
          <circle cx="54" cy="50" r="19" fill="#E9A178"/>
          <path d="M37,43 h34 v3.4 h-34 z M45.5,36 h3.4 v32 h-3.4 z M59.1,36 h3.4 v32 h-3.4 z M40.5,53.5 h27 v3.4 h-27 z" fill="#F6F1E9"/>
        </g>
        <rect x="10.75" y="10.75" width="86.5" height="86.5" rx="21.25" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>
      </svg>`,

    // Deep dark sci-fi Cyber HUD / Holographic Reticle emblem
    start: `
      <svg viewBox="0 0 96 96" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="sp-tech-ring" x1="14" y1="14" x2="82" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#e2f2ff"/>
            <stop offset="50%" stop-color="#56ccf2"/>
            <stop offset="100%" stop-color="#1e3a5f"/>
          </linearGradient>
        </defs>
        <path d="M16 28V16h12M68 16h12v12M80 68v12H68M28 80H16V68" stroke="rgba(86,204,242,0.55)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="48" cy="48" r="30" fill="#0b1118" stroke="url(#sp-tech-ring)" stroke-width="1.8"/>
        <circle cx="48" cy="48" r="22" stroke="rgba(226,242,255,0.34)" stroke-width="1.2" stroke-dasharray="6 4"/>
        <polygon points="48,31 62,39.5 62,56.5 48,65 34,56.5 34,39.5" fill="rgba(86,204,242,0.08)" stroke="rgba(226,242,255,0.78)" stroke-width="1.4"/>
        <path d="M48 18v6M48 72v6M18 48h6M72 48h6" stroke="rgba(86,204,242,0.65)" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="48" cy="48" r="4.2" fill="#e2f4ff"/>
        <circle cx="48" cy="48" r="9.5" stroke="rgba(86,204,242,0.5)" stroke-width="1.1"/>
      </svg>`,

    // Deep obsidian-silver studio Vinyl / CD Disc emblem
    music: `
      <svg viewBox="0 0 96 96" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="sp-disc-sheen" x1="16" y1="14" x2="80" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#2b2e35"/>
            <stop offset="28%" stop-color="#111216"/>
            <stop offset="50%" stop-color="#484c57"/>
            <stop offset="72%" stop-color="#111216"/>
            <stop offset="100%" stop-color="#26282e"/>
          </linearGradient>
          <linearGradient id="sp-disc-rim" x1="14" y1="14" x2="82" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="rgba(255,255,255,0.62)"/>
            <stop offset="50%" stop-color="rgba(255,255,255,0.16)"/>
            <stop offset="100%" stop-color="rgba(255,255,255,0.48)"/>
          </linearGradient>
        </defs>
        <circle cx="48" cy="48" r="36" fill="url(#sp-disc-sheen)" stroke="url(#sp-disc-rim)" stroke-width="1.6"/>
        <circle cx="48" cy="48" r="30.5" stroke="rgba(255,255,255,0.13)" stroke-width="0.9"/>
        <circle cx="48" cy="48" r="25.5" stroke="rgba(255,255,255,0.1)" stroke-width="0.9"/>
        <circle cx="48" cy="48" r="20.5" stroke="rgba(255,255,255,0.12)" stroke-width="0.9"/>
        <path d="M23 30 A30 30 0 0 1 42 19" stroke="rgba(255,255,255,0.34)" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M73 66 A30 30 0 0 1 54 77" stroke="rgba(255,255,255,0.28)" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="48" cy="48" r="13.5" fill="#18191e" stroke="rgba(255,255,255,0.52)" stroke-width="1.3"/>
        <circle cx="48" cy="48" r="5" fill="#070709" stroke="rgba(255,255,255,0.38)" stroke-width="1.1"/>
      </svg>`,

    // Deep obsidian holographic trading card prism emblem (Slot 7: 我的收藏)
    cards: `
      <svg viewBox="0 0 96 96" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="sp-card-holo" x1="20" y1="14" x2="76" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#f8fafc"/>
            <stop offset="30%" stop-color="#7dd3fc"/>
            <stop offset="56%" stop-color="#c4b5fd"/>
            <stop offset="82%" stop-color="#fde68a"/>
            <stop offset="100%" stop-color="#f8fafc"/>
          </linearGradient>
          <linearGradient id="sp-card-face" x1="22" y1="16" x2="74" y2="80" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#191c28"/>
            <stop offset="55%" stop-color="#0e1017"/>
            <stop offset="100%" stop-color="#171324"/>
          </linearGradient>
        </defs>
        <rect x="29" y="16" width="44" height="62" rx="8" transform="rotate(8 51 47)" fill="#0c0d13" stroke="rgba(255,255,255,0.16)" stroke-width="1.3"/>
        <rect x="23" y="16" width="46" height="64" rx="8.5" transform="rotate(-4 46 48)" fill="url(#sp-card-face)" stroke="url(#sp-card-holo)" stroke-width="1.8"/>
        <rect x="29" y="23" width="34" height="33" rx="4" transform="rotate(-4 46 48)" fill="rgba(255,255,255,0.035)" stroke="rgba(255,255,255,0.14)" stroke-width="1"/>
        <path d="M46 28.5l3.2 8.2 8.2 3.2-8.2 3.2-3.2 8.2-3.2-8.2-8.2-3.2 8.2-3.2 3.2-8.2Z" transform="rotate(-4 46 48)" fill="url(#sp-card-holo)"/>
        <path d="M31 64h20M31 70h12" transform="rotate(-4 46 48)" stroke="rgba(255,255,255,0.42)" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`,

    // Reserved obsidian blueprint slot icon (Slot 8)
    slot08: `
      <svg viewBox="0 0 96 96" fill="none" aria-hidden="true">
        <circle cx="48" cy="48" r="29" stroke="rgba(255,255,255,0.2)" stroke-width="1.5" stroke-dasharray="4 4"/>
        <circle cx="48" cy="48" r="14" stroke="rgba(255,255,255,0.18)" stroke-width="1.2"/>
        <circle cx="48" cy="48" r="3" fill="rgba(255,255,255,0.45)"/>
      </svg>`,
  };

  function renderBlogPreviewRows(posts, baseUrl) {
    const list = (posts || []).slice(0, 3);
    if (!list.length) {
      return `
        <a class="space-post-row" href="${escapeHtml(baseUrl)}/#/write" target="_blank" rel="noopener noreferrer" data-cursor-hover="true">
          <div class="space-post-top">
            <span class="space-post-title">暂无文章，点击发布第一篇 Markdown 博客 →</span>
          </div>
        </a>`;
    }
    const single = list.length === 1;
    return list
      .map(
        (p) => `
        <a class="space-post-row" href="${escapeHtml(baseUrl)}/#/post/${encodeURIComponent(p.slug)}" target="_blank" rel="noopener noreferrer"
           data-space-name="博客 · ${escapeHtml(p.title)}" data-cursor-hover="true">
          <div class="space-post-top">
            <span class="space-post-title">${escapeHtml(p.title)}</span>
            <span class="space-post-date">${escapeHtml(p.date || "")}</span>
          </div>
          ${p.summary ? `<p class="space-post-excerpt">${escapeHtml(p.summary)}</p>` : ""}
          ${
            single
              ? `<div class="space-post-tags">
                  ${p.pinned ? '<span class="space-post-chip space-post-pin">PINNED</span>' : ""}
                  ${(p.tags || []).slice(0, 4).map((t) => `<span class="space-post-chip">#${escapeHtml(t)}</span>`).join("")}
                </div>`
              : ""
          }
        </a>`
      )
      .join("");
  }

  async function hydrateBlogSpacePreview(blogSpace) {
    if (!blogSpace || !blogSpace.apiUrl) return;
    const listEl = document.getElementById("space-blog-posts");
    const countEl = document.getElementById("space-blog-count");
    if (!listEl) return;
    try {
      const res = await fetch(blogSpace.apiUrl, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.posts) && data.posts.length > 0) {
        listEl.innerHTML = renderBlogPreviewRows(data.posts, blogSpace.url);
        if (countEl) {
          countEl.textContent = `共 ${data.total || data.posts.length} 篇文章 · Markdown 拓展语法`;
        }
      }
    } catch {
      // Keep built-in initial preview smoothly on network hiccup
    }
  }

  function renderMySpaces() {
    const grid = document.getElementById("spaces-grid");
    if (!grid) return;

    let blogSpaceRef = null;

    grid.innerHTML = window.SUP_DATA.mySpaces
      .map((sp, i) => {
        if (sp.type === "blog") {
          blogSpaceRef = sp;
          const initial = sp.initialPosts || [];
          return `
          <div class="space-card space-card--blog" data-blog-home="${escapeHtml(sp.url)}" data-cursor-hover="true" style="transition-delay:${i * 70}ms">
            <div class="space-blog-head">
              <div class="space-blog-brand">
                <div class="space-blog-icon" aria-hidden="true">
                  <svg viewBox="0 0 64 64" fill="none">
                    <rect x="10" y="9" width="44" height="46" rx="8" fill="#151820" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
                    <path d="M19 22h18M19 31h26M19 40h16" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
                    <circle cx="44" cy="40" r="3.4" fill="#ffffff"/>
                  </svg>
                </div>
                <div>
                  <div class="space-tag">${escapeHtml(sp.tag)}</div>
                  <div class="space-title"><span>${escapeHtml(sp.title)}</span></div>
                </div>
              </div>
              <div class="space-blog-actions">
                <a class="space-blog-btn" href="${escapeHtml(sp.url)}/#/write" target="_blank" rel="noopener noreferrer" data-space-name="个人博客 · 写文章" data-cursor-hover="true">+ 写文章</a>
                <a class="space-blog-btn space-blog-btn--solid" href="${escapeHtml(sp.url)}" target="_blank" rel="noopener noreferrer" data-space-name="${escapeHtml(sp.title)}" data-cursor-hover="true">进入博客 ↗</a>
              </div>
            </div>

            <div id="space-blog-posts" class="space-blog-list">
              ${renderBlogPreviewRows(initial, sp.url)}
            </div>

            <div class="space-blog-foot">
              <span>${escapeHtml(sp.host)}</span>
              <span id="space-blog-count">共 ${initial.length} 篇文章 · Markdown 拓展语法</span>
            </div>
          </div>`;
        }

        if (sp.type === "placeholder") {
          return `
          <div class="space-card space-card--placeholder" style="transition-delay:${i * 70}ms" aria-label="${escapeHtml(sp.title)}">
            <div class="space-art space-art--${escapeHtml(sp.theme)}">
              <div class="space-emblem">${SPACE_EMBLEMS[sp.theme] || SPACE_EMBLEMS.slot08}</div>
            </div>
            <div class="space-body">
              <div>
                <div class="space-tag">${escapeHtml(sp.tag)}</div>
                <div class="space-title"><span>${escapeHtml(sp.title)}</span></div>
                <p class="space-desc">${escapeHtml(sp.desc)}</p>
              </div>
              <div class="space-host">${escapeHtml(sp.host)}</div>
            </div>
          </div>`;
        }

        return `
      <a class="space-card" href="${escapeHtml(sp.url)}" target="_blank" rel="noopener noreferrer"
         style="transition-delay:${i * 70}ms" data-space-name="${escapeHtml(sp.title)}" data-cursor-hover="true">
        <div class="space-art space-art--${escapeHtml(sp.theme)}">
          <div class="space-emblem">${SPACE_EMBLEMS[sp.theme] || SPACE_EMBLEMS.coin}</div>
        </div>
        <div class="space-body">
          <div>
            <div class="space-tag">${escapeHtml(sp.tag)}</div>
            <div class="space-title">
              <span>${escapeHtml(sp.title)}</span>
              <svg class="space-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg>
            </div>
            <p class="space-desc">${escapeHtml(sp.desc)}</p>
          </div>
          <div class="space-host">${escapeHtml(sp.host)}</div>
        </div>
      </a>`;
      })
      .join("");

    grid.addEventListener("click", (e) => {
      const link = e.target.closest("a[data-space-name]");
      if (link) {
        recordVisit({ name: link.dataset.spaceName, url: link.getAttribute("href") });
        return;
      }
      const blogCard = e.target.closest(".space-card--blog[data-blog-home]");
      if (blogCard) {
        const homeUrl = blogCard.dataset.blogHome;
        recordVisit({ name: "个人博客", url: homeUrl });
        window.open(homeUrl, "_blank", "noopener,noreferrer");
      }
    });

    if (blogSpaceRef) {
      hydrateBlogSpacePreview(blogSpaceRef);
    }
  }

  /* ------------------------------------------------------------------------
     Section 3: Moonshot 3-Slide Vertical Progress Showcase + 3D Tilt Panel
     ------------------------------------------------------------------------ */
  function initShowcase() {
    const slides = window.SUP_DATA.showcaseSlides;
    const indWrap = document.getElementById("showcase-indicators");
    const badgeEl = document.getElementById("showcase-badge");
    const headingEl = document.getElementById("showcase-heading");
    const descEl = document.getElementById("showcase-desc");
    const jumpBtn = document.getElementById("showcase-jump");
    const panelEl = document.getElementById("showcase-panel");
    const panelLabel = document.getElementById("panel-label");
    const panelList = document.getElementById("panel-list");
    const stageEl = document.getElementById("showcase-stage");

    if (!indWrap || !panelList) return;

    function scheduleShowcaseAdvance() {
      clearTimeout(state.showcaseTimer);
      const activeFill = indWrap.querySelector(".indicator-btn.is-active .indicator-fill");
      if (activeFill) {
        activeFill.classList.remove("is-running");
        void activeFill.offsetHeight;
        if (!state.showcasePaused) {
          requestAnimationFrame(() => activeFill.classList.add("is-running"));
        }
      }
      if (!state.showcasePaused) {
        state.showcaseTimer = setTimeout(() => {
          renderSlide((state.showcaseIndex + 1) % slides.length);
        }, 6000);
      }
    }

    function renderSlide(idx) {
      state.showcaseIndex = idx;
      const slide = slides[idx];

      indWrap.innerHTML = slides
        .map(
          (_, i) => `
          <button type="button" class="indicator-btn ${i === idx ? "is-active" : ""}" aria-label="切换到第 ${i + 1} 项" data-slide="${i}" data-cursor-hover="true">
            <span class="indicator-fill"></span>
          </button>`
        )
        .join("");

      badgeEl.textContent = slide.badge;
      headingEl.textContent = slide.title;
      descEl.textContent = slide.desc;
      jumpBtn.dataset.jumpCat = slide.category;
      panelLabel.textContent = `${slide.badge} · ${slide.items.length} LINKS`;

      panelList.innerHTML = slide.items
        .map(
          (item) => `
          <a class="panel-item" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer"
             data-visit-name="${escapeHtml(item.name)}" data-cursor-hover="true">
            <div class="panel-item-head">
              <span class="panel-item-brand">
                <span class="panel-item-icon">${siteIconHtml(item.url, "link", 16)}</span>
                <span class="panel-item-name">${escapeHtml(item.name)}</span>
              </span>
              <span class="panel-item-meta">
                <span class="panel-item-tag">${escapeHtml(item.tag)}</span>
                <svg class="panel-item-arrow" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>
              </span>
            </div>
            <div class="panel-item-sub">${escapeHtml(item.sub)}</div>
          </a>`
        )
        .join("");

      scheduleShowcaseAdvance();
    }

    indWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-slide]");
      if (!btn) return;
      renderSlide(Number(btn.dataset.slide));
    });

    jumpBtn.addEventListener("click", () => {
      const cat = jumpBtn.dataset.jumpCat;
      if (cat) {
        state.category = cat;
        renderCategoryPills();
        renderDirectory();
        document.getElementById("directory")?.scrollIntoView({ behavior: "smooth" });
      }
    });

    // Mouse-tracked spotlight on each right-panel card
    panelList.addEventListener("pointermove", (e) => {
      const item = e.target.closest(".panel-item");
      if (!item) return;
      const r = item.getBoundingClientRect();
      item.style.setProperty("--mx", `${e.clientX - r.left}px`);
      item.style.setProperty("--my", `${e.clientY - r.top}px`);
    });

    panelList.addEventListener("click", (e) => {
      const a = e.target.closest(".panel-item");
      if (!a) return;
      recordVisit({ name: a.dataset.visitName, url: a.getAttribute("href") });
    });

    // Pause auto-advance while user hovers; resume timer on mouseleave WITHOUT rebuilding DOM
    stageEl.addEventListener("mouseenter", () => {
      state.showcasePaused = true;
      clearTimeout(state.showcaseTimer);
      const activeFill = indWrap.querySelector(".indicator-btn.is-active .indicator-fill");
      if (activeFill) activeFill.classList.remove("is-running");
    });
    stageEl.addEventListener("mouseleave", () => {
      state.showcasePaused = false;
      scheduleShowcaseAdvance();
    });

    renderSlide(0);
  }

  /* ------------------------------------------------------------------------
     Section 4: Full Categorized Directory Grid + Favorites + Custom CRUD
     ------------------------------------------------------------------------ */
  function countForCategory(catId) {
    const all = getAllBookmarks();
    if (catId === "all") return all.length;
    if (catId === "fav") return all.filter((b) => state.favs.has(b.id)).length;
    if (catId === "custom") return state.customBookmarks.length;
    return all.filter((b) => b.cat === catId).length;
  }

  function renderCategoryPills() {
    const wrap = document.getElementById("category-pills");
    if (!wrap) return;
    wrap.innerHTML = window.SUP_DATA.categories
      .map((cat) => {
        const cnt = countForCategory(cat.id);
        return `
        <button type="button" class="pill-btn pill-btn--sm ${state.category === cat.id ? "active" : ""}"
                data-cat="${cat.id}" data-cursor-hover="true">
          <span>${escapeHtml(cat.label)}</span>
          <span class="cat-count">${cnt}</span>
        </button>`;
      })
      .join("");
  }

  function renderDirectory() {
    const grid = document.getElementById("directory-grid");
    if (!grid) return;

    const q = state.query.trim();
    let list = q ? filterBookmarksByQuery(q) : getAllBookmarks();

    if (state.category === "fav") {
      list = list.filter((b) => state.favs.has(b.id));
    } else if (state.category === "custom") {
      list = list.filter((b) => b.isCustom);
    } else if (state.category !== "all") {
      list = list.filter((b) => b.cat === state.category);
    }

    if (!list.length) {
      grid.innerHTML = `
        <div class="directory-empty">
          <p>${
            q
              ? `未找到匹配「${escapeHtml(q)}」的书签，你可以直接回车使用外部搜索，或新增自定义书签。`
              : state.category === "custom"
                ? "还没有添加自定义书签，点击下方按钮即可收藏你的专属网址（本地持久化保存）。"
                : "当前分类暂无书签。"
          }</p>
          <button type="button" class="pill-btn pill-btn--sm" id="empty-add-btn" data-cursor-hover="true">+ 新增书签</button>
        </div>`;
      const emptyBtn = document.getElementById("empty-add-btn");
      if (emptyBtn) emptyBtn.addEventListener("click", () => openModal());
      return;
    }

    grid.innerHTML = list
      .map((bm, i) => {
        const isFav = state.favs.has(bm.id);
        const host = getHost(bm.url);
        return `
        <article class="bm-card" data-id="${escapeHtml(bm.id)}" style="transition-delay:${Math.min(i, 11) * 32}ms">
          <div class="bm-top">
            <div class="bm-icon">${siteIconHtml(bm.url, bm.icon || "link", 22)}</div>
            <div class="bm-card-actions">
              ${
                bm.isCustom
                  ? `<button type="button" class="bm-icon-btn" data-action="edit" data-id="${escapeHtml(bm.id)}" title="编辑" aria-label="编辑书签" data-cursor-hover="true">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                    </button>
                    <button type="button" class="bm-icon-btn" data-action="delete" data-id="${escapeHtml(bm.id)}" title="删除" aria-label="删除书签" data-cursor-hover="true">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
                    </button>`
                  : ""
              }
              <button type="button" class="bm-icon-btn ${isFav ? "is-fav" : ""}" data-action="fav" data-id="${escapeHtml(bm.id)}" title="${isFav ? "取消收藏" : "收藏"}" aria-label="收藏" data-cursor-hover="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="${isFav ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/></svg>
              </button>
            </div>
          </div>
          <a class="bm-link-area" href="${escapeHtml(bm.url)}" target="_blank" rel="noopener noreferrer" data-visit-id="${escapeHtml(bm.id)}" data-cursor-hover="true">
            <div class="bm-name">${escapeHtml(bm.name)}</div>
            <p class="bm-desc">${escapeHtml(bm.desc || host)}</p>
          </a>
          <div class="bm-foot">
            <span class="bm-host">${escapeHtml(host)}</span>
            <svg class="bm-ext-arrow" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M7 17 17 7M7 7h10v10"/></svg>
          </div>
        </article>`;
      })
      .join("");

    // Ensure cards become visible immediately after re-render
    grid.classList.add("stagger-visible");
  }

  function initDirectory() {
    const pillsWrap = document.getElementById("category-pills");
    const grid = document.getElementById("directory-grid");

    pillsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      state.category = btn.dataset.cat;
      renderCategoryPills();
      renderDirectory();
    });

    // Spotlight radial hover tracking
    grid.addEventListener("pointermove", (e) => {
      const card = e.target.closest(".bm-card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    });

    grid.addEventListener("click", (e) => {
      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) {
        e.preventDefault();
        const id = actionBtn.dataset.id;
        const action = actionBtn.dataset.action;

        if (action === "fav") {
          if (state.favs.has(id)) {
            state.favs.delete(id);
            showToast("已移出收藏");
          } else {
            state.favs.add(id);
            showToast("已加入收藏");
          }
          saveState();
          renderCategoryPills();
          renderDirectory();
        } else if (action === "delete") {
          state.customBookmarks = state.customBookmarks.filter((b) => b.id !== id);
          state.favs.delete(id);
          saveState();
          renderCategoryPills();
          renderDirectory();
          showToast("已删除自定义书签");
        } else if (action === "edit") {
          const item = state.customBookmarks.find((b) => b.id === id);
          if (item) openModal(item);
        }
        return;
      }

      const link = e.target.closest(".bm-link-area");
      if (link) {
        const bm = getAllBookmarks().find((b) => b.id === link.dataset.visitId);
        if (bm) recordVisit(bm);
      }
    });

    renderCategoryPills();
    renderDirectory();
  }

  /* ------------------------------------------------------------------------
     Modal: Add / Edit Custom Bookmark + Backup Import/Export
     ------------------------------------------------------------------------ */
  function openModal(item = null) {
    const backdrop = document.getElementById("bm-modal");
    const titleEl = document.getElementById("modal-title");
    const nameIn = document.getElementById("bm-field-name");
    const urlIn = document.getElementById("bm-field-url");
    const descIn = document.getElementById("bm-field-desc");
    const catIn = document.getElementById("bm-field-cat");

    state.editingId = item ? item.id : null;
    titleEl.textContent = item ? "编辑书签" : "新增自定义书签";
    nameIn.value = item ? item.name : "";
    urlIn.value = item ? item.url : "";
    descIn.value = item ? item.desc || "" : "";
    catIn.value = item ? item.cat || "custom" : "custom";

    backdrop.classList.add("is-open");
    setTimeout(() => nameIn.focus(), 60);
  }

  function closeModal() {
    document.getElementById("bm-modal")?.classList.remove("is-open");
    state.editingId = null;
  }

  function initModalAndBackup() {
    const backdrop = document.getElementById("bm-modal");
    const form = document.getElementById("bm-form");
    const closeBtn = document.getElementById("modal-close");
    const cancelBtn = document.getElementById("modal-cancel");

    document.querySelectorAll("[data-open-add-modal]").forEach((btn) => {
      btn.addEventListener("click", () => openModal());
    });

    closeBtn.addEventListener("click", closeModal);
    cancelBtn.addEventListener("click", closeModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("bm-field-name").value.trim();
      const urlRaw = document.getElementById("bm-field-url").value.trim();
      const desc = document.getElementById("bm-field-desc").value.trim();
      const cat = document.getElementById("bm-field-cat").value;

      if (!name || !urlRaw) {
        showToast("请填写名称与网址");
        return;
      }

      const url = normalizeUrl(urlRaw);

      if (state.editingId) {
        state.customBookmarks = state.customBookmarks.map((b) =>
          b.id === state.editingId ? { ...b, name, url, desc: desc || getHost(url), cat } : b
        );
        showToast(`已更新「${name}」`);
      } else {
        const newItem = {
          id: "custom-" + Date.now().toString(36),
          name,
          url,
          desc: desc || getHost(url),
          cat,
          icon: "link",
          isCustom: true,
          tags: [name.toLowerCase(), getHost(url)],
        };
        state.customBookmarks.unshift(newItem);
        showToast(`已添加「${name}」`);
      }

      saveState();
      renderCategoryPills();
      renderDirectory();
      closeModal();
    });

    // Export JSON config
    const exportBtn = document.getElementById("export-config-btn");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        const payload = {
          exportedAt: new Date().toISOString(),
          favs: [...state.favs],
          customBookmarks: state.customBookmarks,
          engineId: state.engineId,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "supstealer-nav-backup.json";
        a.click();
        URL.revokeObjectURL(url);
        showToast("已导出导航配置 JSON");
      });
    }

    // Import JSON config
    const importBtn = document.getElementById("import-config-btn");
    const fileInput = document.getElementById("import-file-input");
    if (importBtn && fileInput) {
      importBtn.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", async () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          const data = JSON.parse(text);
          if (Array.isArray(data.favs)) state.favs = new Set(data.favs);
          if (Array.isArray(data.customBookmarks)) {
            state.customBookmarks = data.customBookmarks.map((b) => ({ ...b, isCustom: true }));
          }
          if (typeof data.engineId === "string") state.engineId = data.engineId;
          saveState();
          renderCategoryPills();
          renderDirectory();
          showToast("配置已成功导入");
        } catch {
          showToast("配置文件格式无效");
        } finally {
          fileInput.value = "";
        }
      });
    }

    // Reset defaults
    const resetBtn = document.getElementById("reset-config-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        state.favs = new Set(["b-coin", "b-gemini", "b-deepseek", "b-github", "b-recent"]);
        state.customBookmarks = [];
        state.recent = [];
        state.engineId = "local";
        saveState();
        syncHeroEnginePills();
        renderRecent();
        renderCategoryPills();
        renderDirectory();
        showToast("已恢复默认书签与收藏");
      });
    }
  }

  /* ------------------------------------------------------------------------
     Scroll Reveal, Navbar Frosted State & Global Keyboard Shortcuts
     ------------------------------------------------------------------------ */
  function initScrollAndShortcuts() {
    const navbar = document.getElementById("navbar");
    window.addEventListener(
      "scroll",
      () => {
        navbar.classList.toggle("scrolled", window.scrollY > 24);
      },
      { passive: true }
    );

    // Reveal observer
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (entry.target.classList.contains("stagger-grid")) {
              entry.target.classList.add("stagger-visible");
            } else {
              entry.target.classList.add("is-visible");
            }
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    document.querySelectorAll(".reveal, .stagger-grid").forEach((el) => io.observe(el));

    // Top-right 快速检索 opens floating overlay directly over current scroll position
    const navSearchBtn = document.getElementById("nav-search-btn");
    if (navSearchBtn) {
      navSearchBtn.addEventListener("click", () => {
        openQuickSearch();
      });
    }

    // Click Turing tape doodle opens floating quick search directly
    const tapeCanvas = document.getElementById("doodle-tape");
    if (tapeCanvas) {
      tapeCanvas.addEventListener("click", () => {
        openQuickSearch();
      });
    }

    // Global keyboard shortcuts: / or Cmd/Ctrl+K for floating search, N to add bookmark, 1-6 categories
    window.addEventListener("keydown", (e) => {
      const tag = document.activeElement && document.activeElement.tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      const qsModal = document.getElementById("quick-search-modal");

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (qsModal?.classList.contains("is-open")) {
          closeQuickSearch();
        } else {
          openQuickSearch();
        }
        return;
      }

      if (e.key === "Escape") {
        closeQuickSearch();
        closeModal();
        document.querySelectorAll(".popover-anchor").forEach((a) => {
          a.classList.remove("is-open");
          a.classList.add("is-dismissed");
        });
        return;
      }

      if (isTyping) return;

      if (e.key === "/") {
        e.preventDefault();
        openQuickSearch();
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        openModal();
      } else if (/^[1-6]$/.test(e.key)) {
        const map = ["all", "mine", "ai", "dev", "design", "tools"];
        const cat = map[Number(e.key) - 1];
        if (cat) {
          state.category = cat;
          renderCategoryPills();
          renderDirectory();
          document.getElementById("directory")?.scrollIntoView({ behavior: "smooth" });
        }
      }
    });

    // Footer category shortcut links
    document.querySelectorAll("[data-footer-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.category = btn.dataset.footerCat;
        renderCategoryPills();
        renderDirectory();
        document.getElementById("directory")?.scrollIntoView({ behavior: "smooth" });
      });
    });

    // Touch-friendly popover toggle + clear Escape dismissal on mouseleave
    document.querySelectorAll(".popover-anchor").forEach((anchor) => {
      anchor.addEventListener("pointerleave", () => anchor.classList.remove("is-dismissed"));
      const btn = anchor.querySelector(":scope > button");
      if (!btn) return;
      btn.addEventListener("click", (e) => {
        const wasOpen = anchor.classList.contains("is-open");
        document.querySelectorAll(".popover-anchor").forEach((a) => a.classList.remove("is-open", "is-dismissed"));
        if (!wasOpen) anchor.classList.add("is-open");
        e.stopPropagation();
      });
    });
    document.addEventListener("click", () => {
      document.querySelectorAll(".popover-anchor").forEach((a) => a.classList.remove("is-open"));
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initCustomCursor();
    initHeroTypewriter();
    initCommandBar();
    initQuickSearch();
    renderMySpaces();
    initShowcase();
    initDirectory();
    renderRecent();
    initModalAndBackup();
    initScrollAndShortcuts();
  });
})();
