/* ==========================================================================
   SUPSTEALER // START �?Cyber-HUD Start Page Controller
   ========================================================================== */

import { CoinFlipStage, SUBJECTS } from "./scene.js?v=4";

const STORAGE = {
  LINKS: "sup_start_links_v1",
  ENGINE: "sup_start_engine_v1",
};

const ENGINES = [
  { id: "google", label: "GOOGLE", url: "https://www.google.com/search?q=" },
  { id: "qwen", label: "千问", url: "https://chat.qwen.ai/?q=" },
  { id: "github", label: "GITHUB", url: "https://github.com/search?q=" },
  { id: "bing", label: "BING", url: "https://www.bing.com/search?q=" },
];

const DEFAULT_LINKS = [
  { id: "l-home", name: "SUPSTEALER", url: "https://supstealer.com" },
  { id: "l-coin", name: "COIN", url: "https://coin.supstealer.com" },
  { id: "l-jp", name: "不背日语", url: "https://jp.supstealer.com" },
  { id: "l-lecture", name: "LEC2.0", url: "https://lecture-2-0.pages.dev" },
  { id: "l-qwen", name: "千问", url: "https://chat.qwen.ai" },
  { id: "l-github", name: "GITHUB", url: "https://github.com/supstealer" },
  { id: "l-cf", name: "CLOUDFLARE", url: "https://dash.cloudflare.com" },
  { id: "l-claude", name: "CLAUDE", url: "https://claude.ai" },
];

function safeParse(raw, fallback) {
  try {
    const v = JSON.parse(raw);
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizeUrl(raw) {
  const t = raw.trim();
  if (!t) return "";
  if (/^https?:\/\//i.test(t)) return t;
  return "https://" + t;
}

function looksLikeUrl(s) {
  const t = s.trim();
  if (!t || /\s/.test(t)) return false;
  if (/^https?:\/\//i.test(t)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(t);
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2200);
}

function startTelemetryClock() {
  const el = document.getElementById("telemetry-clock");
  if (!el) return;
  const pad = (n, l = 2) => String(n).padStart(l, "0");
  const tick = () => {
    const d = new Date();
    el.textContent = `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} // ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(Math.floor(d.getMilliseconds() / 10))}`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

document.addEventListener("DOMContentLoaded", () => {
  startTelemetryClock();

  const rawEng = localStorage.getItem(STORAGE.ENGINE) || "google";
  const rawLinks = safeParse(localStorage.getItem(STORAGE.LINKS), DEFAULT_LINKS);
  const migratedLinks = rawLinks.map((l) => {
    if (l.id === "l-kimi") return { id: "l-qwen", name: "千问", url: "https://chat.qwen.ai" };
    if (l.id === "l-jp") return { id: "l-jp", name: "不背日语", url: "https://jp.supstealer.com" };
    if (l.id === "l-lecture") return { id: "l-lecture", name: "LEC2.0", url: "https://lecture-2-0.pages.dev" };
    if (l.id === "l-recent") return { id: "l-coin", name: "COIN", url: "https://coin.supstealer.com" };
    return l;
  });
  const state = {
    engineId: rawEng === "kimi" ? "qwen" : rawEng,
    links: migratedLinks,
  };

  function save() {
    localStorage.setItem(STORAGE.ENGINE, state.engineId);
    localStorage.setItem(STORAGE.LINKS, JSON.stringify(state.links));
  }

  // 1. Mount 3D Stage + Subject HUD Sync + Interactive 3D CD Collection Controls
  const tabsWrap = document.getElementById("subject-tabs");
  const metaName = document.getElementById("meta-subject");
  const metaSub = document.getElementById("meta-sub");
  const metaStatus = document.getElementById("meta-status");
  const metaMotion = document.getElementById("meta-motion");
  const cdControls = document.getElementById("cd-controls");
  const cdLayoutBar = document.getElementById("cd-layout-bar");
  const cdBackBtn = document.getElementById("cd-back-btn");

  function renderTabs(activeIdx) {
    tabsWrap.innerHTML = SUBJECTS.map(
      (s, i) =>
        `<button type="button" class="hud-btn ${i === activeIdx ? "is-active" : ""}" data-subj="${i}">${s.code} ${s.name}</button>`
    ).join("");
  }

  function syncCDControls(cdState) {
    if (!cdControls || !cdLayoutBar || !cdBackBtn) return;
    const inspecting = cdState.inspectedIndex >= 0;
    cdLayoutBar.hidden = inspecting;
    cdBackBtn.hidden = !inspecting;
    cdLayoutBar.querySelectorAll("[data-cd-layout]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.cdLayout === cdState.layout);
    });
    if (stage && stage.isCDMode()) {
      if (inspecting && cdState.inspectedAlbum) {
        if (metaName) metaName.textContent = `05 // ${cdState.inspectedAlbum.title}`;
        if (metaSub) metaSub.textContent = `${cdState.inspectedAlbum.artist} · ${cdState.inspectedAlbum.year}`;
        if (metaStatus) metaStatus.textContent = "CASE OPEN · 360° ORBIT";
        if (metaMotion) metaMotion.textContent = "DRAG TO INSPECT BACK SHADER";
      } else {
        if (metaName) metaName.textContent = "05 // CD-VAULT";
        if (metaSub) metaSub.textContent = `LAYOUT // ${cdState.layout.toUpperCase()} (9 DISCS)`;
        if (metaStatus) metaStatus.textContent = "COLLECTION ACTIVE";
        if (metaMotion) metaMotion.textContent = "SCROLL TO BROWSE · CLICK TO OPEN";
      }
    }
  }

  let stage = null;
  stage = new CoinFlipStage(
    document.getElementById("stage-canvas"),
    document.getElementById("hud-canvas"),
    (subj, idx) => {
      renderTabs(idx);
      const isCD = subj.id === "cdvault";
      if (cdControls) cdControls.hidden = !isCD;
      if (!isCD) {
        if (metaName) metaName.textContent = `${subj.code} // ${subj.name}`;
        if (metaSub) metaSub.textContent = subj.subtitle;
        if (metaStatus) metaStatus.textContent = subj.status;
        if (metaMotion) metaMotion.textContent = "DRAG TO ORBIT · CLICK TO FLIP";
      }
    },
    syncCDControls
  );

  if (cdLayoutBar) {
    cdLayoutBar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cd-layout]");
      if (!btn) return;
      stage.setCDLayout(btn.dataset.cdLayout);
    });
  }

  if (cdBackBtn) {
    cdBackBtn.addEventListener("click", () => {
      stage.exitCDInspect();
    });
  }

  tabsWrap.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-subj]");
    if (!btn) return;
    stage.setSubject(Number(btn.dataset.subj), true);
  });

  // Top-right stage controls
  const autoBtn = document.getElementById("btn-auto");
  const glitchBtn = document.getElementById("btn-glitch");
  const flipBtn = document.getElementById("btn-flip");

  autoBtn.addEventListener("click", () => {
    const on = stage.toggleAuto();
    autoBtn.textContent = on ? "AUTO: ON" : "AUTO: OFF";
    autoBtn.classList.toggle("is-active", on);
    showToast(on ? "SEQUENCE AUTO-CYCLE ENABLED" : "SUBJECT LOCKED");
  });

  glitchBtn.addEventListener("click", () => {
    stage.triggerGlitch(1.0, 0.96, 0.25);
  });

  flipBtn.addEventListener("click", () => {
    stage.flipNext();
  });

  // 2. Command / Search Bar
  const cmdInput = document.getElementById("cmd-input");
  const engGroup = document.getElementById("engine-group");
  const cmdGo = document.getElementById("cmd-go");

  function renderEngines() {
    engGroup.innerHTML = ENGINES.map(
      (eng) =>
        `<button type="button" class="eng-btn ${eng.id === state.engineId ? "is-active" : ""}" data-eng="${eng.id}">${eng.label}</button>`
    ).join("");
  }

  function launchQuery() {
    const q = cmdInput.value.trim();
    if (!q) {
      cmdInput.focus();
      return;
    }
    stage.triggerGlitch(0.65, 0.75, 0.18);
    if (looksLikeUrl(q)) {
      window.open(normalizeUrl(q), "_blank", "noopener,noreferrer");
      return;
    }
    const eng = ENGINES.find((e) => e.id === state.engineId) || ENGINES[0];
    window.open(eng.url + encodeURIComponent(q), "_blank", "noopener,noreferrer");
  }

  engGroup.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-eng]");
    if (!btn) return;
    state.engineId = btn.dataset.eng;
    save();
    renderEngines();
    cmdInput.focus();
  });

  cmdGo.addEventListener("click", launchQuery);
  cmdInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      launchQuery();
    } else if (e.key === "Escape") {
      cmdInput.value = "";
      cmdInput.blur();
    }
  });

  renderEngines();

  // 3. Customizable Quick Launch Links
  const linksRow = document.getElementById("links-row");
  const modal = document.getElementById("link-modal");
  const form = document.getElementById("link-form");
  const nameIn = document.getElementById("f-name");
  const urlIn = document.getElementById("f-url");

  function openModal() {
    nameIn.value = "";
    urlIn.value = "";
    modal.classList.add("is-open");
    setTimeout(() => nameIn.focus(), 50);
  }

  function closeModal() {
    modal.classList.remove("is-open");
  }

  function renderLinks() {
    linksRow.innerHTML =
      state.links
        .map(
          (item, i) => `
        <a class="quick-link" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
          <span class="quick-link-idx">${String(i + 1).padStart(2, "0")}</span>
          <span>${escapeHtml(item.name)}</span>
          ${
            item.custom
              ? `<button type="button" class="quick-link-del" data-del="${escapeHtml(item.id)}" title="移除" aria-label="移除">×</button>`
              : ""
          }
        </a>`
        )
        .join("") +
      `<button type="button" class="quick-link quick-add-btn" id="open-add-link">+ ADD</button>`;

    document.getElementById("open-add-link")?.addEventListener("click", openModal);
  }

  linksRow.addEventListener("click", (e) => {
    const del = e.target.closest("[data-del]");
    if (!del) return;
    e.preventDefault();
    e.stopPropagation();
    const id = del.dataset.del;
    state.links = state.links.filter((x) => x.id !== id);
    save();
    renderLinks();
    showToast("LINK REMOVED");
  });

  document.getElementById("modal-close")?.addEventListener("click", closeModal);
  document.getElementById("modal-cancel")?.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameIn.value.trim();
    const rawUrl = urlIn.value.trim();
    if (!name || !rawUrl) return;
    state.links.push({
      id: "c-" + Date.now().toString(36),
      name: name.toUpperCase(),
      url: normalizeUrl(rawUrl),
      custom: true,
    });
    save();
    renderLinks();
    closeModal();
    stage.triggerGlitch(0.6, 0.8, 0.12);
    showToast(`NODE ADDED: ${name.toUpperCase()}`);
  });

  renderLinks();

  // 4. Global Keyboard Shortcuts
  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === "INPUT" || tag === "TEXTAREA";

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      cmdInput.focus();
      return;
    }

    if (e.key === "Escape") {
      if (modal.classList.contains("is-open")) {
        closeModal();
      } else if (stage.isCDMode()) {
        stage.exitCDInspect();
      }
      return;
    }

    if (typing) return;

    if (e.key === "/") {
      e.preventDefault();
      cmdInput.focus();
    } else if (e.code === "Space") {
      e.preventDefault();
      stage.flipNext();
    } else if (e.key.toLowerCase() === "g") {
      stage.triggerGlitch(1.0, 0.96, 0.25);
    } else if (/^[1-5]$/.test(e.key)) {
      stage.setSubject(Number(e.key) - 1, true);
    }
  });
});
