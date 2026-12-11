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
  const initialEngine = rawEngine === "kimi" ? "qwen" : rawEngine;

  const rawFavs = safeJsonParse(localStorage.getItem(STORAGE_KEYS.FAVS), ["b-coin", "b-qwen", "b-github", "b-recent"]);
  const migratedFavs = rawFavs
    .map((id) => (id === "b-kimi" ? "b-qwen" : id))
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

  function initCommandBar() {
    const box = document.getElementById("command-box");
    const input = document.getElementById("command-input");
    const clearBtn = document.getElementById("command-clear");
    const sendBtn = document.getElementById("command-send");
    const hintEl = document.getElementById("command-hint-text");
    const suggEl = document.getElementById("command-suggestions");
    const pillsWrap = document.getElementById("engine-pills");

    function currentEngine() {
      return window.SUP_DATA.engines.find((e) => e.id === state.engineId) || window.SUP_DATA.engines[0];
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

    function updateHint() {
      const q = input.value.trim();
      const eng = currentEngine();
      if (!q) {
        hintEl.textContent =
          eng.id === "local"
            ? "按 / 快速聚焦 · 支持站内书签模糊检索与网址直达"
            : `当前引擎：${eng.label} · 按 Enter 立即检索`;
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
          : `站内未找到「${q}」· 按 Enter 将使用 Google 搜索`;
      } else {
        hintEl.textContent = matches.length
          ? `站内匹配 ${matches.length} 项 · Enter 直接在 ${eng.label} 中搜索`
          : `按 Enter 在 ${eng.label} 中搜索「${q}」`;
      }
    }

    function renderSuggestions() {
      const q = input.value.trim();
      if (!q) {
        suggEl.classList.remove("is-open");
        suggEl.innerHTML = "";
        return;
      }

      const matches = filterBookmarksByQuery(q).slice(0, 6);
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

      matches.forEach((bm) => {
        rows.push({
          type: "bm",
          name: bm.name,
          sub: bm.desc || bm.url,
          url: bm.url,
          icon: bm.icon || "link",
          host: getHost(bm.url),
        });
      });

      const eng = currentEngine();
      const fallbackEngine = eng.url ? eng : window.SUP_DATA.engines[1];
      rows.push({
        type: "search",
        name: `在 ${fallbackEngine.label} 中搜索「${q}」`,
        sub: fallbackEngine.url + q,
        url: fallbackEngine.url + encodeURIComponent(q),
        icon: "search",
        host: fallbackEngine.label,
      });

      state.selectedSuggestion = Math.min(state.selectedSuggestion, rows.length - 1);
      suggEl.innerHTML = rows
        .map(
          (item, i) => `
          <a class="suggestion-item ${i === state.selectedSuggestion ? "is-selected" : ""}"
             href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer"
             data-sugg-idx="${i}" data-sugg-name="${escapeHtml(item.name)}" data-cursor-hover="true">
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

    function executeLaunch() {
      const q = input.value.trim();
      if (!q) {
        input.focus();
        return;
      }

      // If user explicitly navigated suggestion dropdown or is in local mode
      const eng = currentEngine();
      if (looksLikeUrl(q)) {
        const url = normalizeUrl(q);
        recordVisit({ name: getHost(url), url });
        window.open(url, "_blank", "noopener,noreferrer");
        return;
      }

      if (eng.id !== "local" && state.selectedSuggestion === 0) {
        // Check if first suggestion is a bookmark or search; for explicit search engine launch directly
        const targetUrl = eng.url + encodeURIComponent(q);
        window.open(targetUrl, "_blank", "noopener,noreferrer");
        return;
      }

      const activeLink = suggEl.querySelector(`.suggestion-item[data-sugg-idx="${state.selectedSuggestion}"]`);
      if (activeLink) {
        const url = activeLink.getAttribute("href");
        const name = activeLink.getAttribute("data-sugg-name");
        if (url && !name.startsWith("在 ")) {
          recordVisit({ name, url });
        }
        window.open(url, "_blank", "noopener,noreferrer");
      }
    }

    pillsWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-engine]");
      if (!btn) return;
      state.engineId = btn.dataset.engine;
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
      const items = suggEl.querySelectorAll(".suggestion-item");
      if (e.key === "ArrowDown" && items.length) {
        e.preventDefault();
        state.selectedSuggestion = (state.selectedSuggestion + 1) % items.length;
        renderSuggestions();
      } else if (e.key === "ArrowUp" && items.length) {
        e.preventDefault();
        state.selectedSuggestion = (state.selectedSuggestion - 1 + items.length) % items.length;
        renderSuggestions();
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        executeLaunch();
      } else if (e.key === "Escape") {
        input.value = "";
        state.query = "";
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
      box.classList.remove("has-value");
      suggEl.classList.remove("is-open");
      updateHint();
      renderDirectory();
      input.focus();
    });

    sendBtn.addEventListener("click", executeLaunch);

    suggEl.addEventListener("mousedown", (e) => {
      const link = e.target.closest(".suggestion-item");
      if (!link) return;
      const name = link.getAttribute("data-sugg-name");
      const url = link.getAttribute("href");
      if (url && name && !name.startsWith("在 ")) {
        recordVisit({ name, url });
      }
    });

    renderEnginePills();
  }

  /* ------------------------------------------------------------------------
     Section 2: My Spaces (Cloudflare Services Showcase)
     ------------------------------------------------------------------------ */
  function renderMySpaces() {
    const grid = document.getElementById("spaces-grid");
    if (!grid) return;
    grid.innerHTML = window.SUP_DATA.mySpaces
      .map(
        (sp, i) => `
      <a class="space-card" href="${escapeHtml(sp.url)}" target="_blank" rel="noopener noreferrer"
         style="transition-delay:${i * 70}ms" data-space-name="${escapeHtml(sp.title)}" data-cursor-hover="true">
        <div class="space-art space-art--${escapeHtml(sp.theme)}"></div>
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
      </a>`
      )
      .join("");

    grid.addEventListener("click", (e) => {
      const card = e.target.closest(".space-card");
      if (!card) return;
      recordVisit({ name: card.dataset.spaceName, url: card.getAttribute("href") });
    });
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
        state.favs = new Set(["b-coin", "b-qwen", "b-github", "b-recent"]);
        state.customBookmarks = [];
        state.recent = [];
        state.engineId = "local";
        saveState();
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

    // Top search pill focuses hero input smoothly
    const navSearchBtn = document.getElementById("nav-search-btn");
    const cmdInput = document.getElementById("command-input");
    if (navSearchBtn && cmdInput) {
      navSearchBtn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
        setTimeout(() => cmdInput.focus(), 220);
      });
    }

    // Click Turing tape doodle to jump to command input
    const tapeCanvas = document.getElementById("doodle-tape");
    if (tapeCanvas && cmdInput) {
      tapeCanvas.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
        setTimeout(() => cmdInput.focus(), 240);
      });
    }

    // Global keyboard shortcuts: / or Cmd/Ctrl+K to search, N to add bookmark, 1-6 categories
    window.addEventListener("keydown", (e) => {
      const tag = document.activeElement && document.activeElement.tagName;
      const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
        setTimeout(() => cmdInput && cmdInput.focus(), 160);
        return;
      }

      if (e.key === "Escape") {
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
        window.scrollTo({ top: 0, behavior: "smooth" });
        setTimeout(() => cmdInput && cmdInput.focus(), 160);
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
    renderMySpaces();
    initShowcase();
    initDirectory();
    renderRecent();
    initModalAndBackup();
    initScrollAndShortcuts();
  });
})();
