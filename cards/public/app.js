/* ==========================================================================
   SUPSTEALER CARDS — 3D Spring Foil Physics, Spotlight Inspect & Card Studio
   ========================================================================== */

import { FOIL_TYPES, BUILTIN_CARDS } from "./cards-data.js?v=1";

const TOKEN_KEY = "sup_cards_token_v1";

const FOIL_MAP = Object.fromEntries(FOIL_TYPES.map((f) => [f.id, f]));

const DEFAULT_CUSTOM_ART =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 836"><defs><radialGradient id="g" cx="50%" cy="38%" r="68%"><stop offset="0%" stop-color="#1e293b"/><stop offset="55%" stop-color="#0f172a"/><stop offset="100%" stop-color="#020617"/></radialGradient></defs><rect width="600" height="836" fill="url(#g)"/><circle cx="300" cy="370" r="155" fill="none" stroke="rgba(125,211,252,0.35)" stroke-width="2"/><path d="M300 245l24 64 64 24-64 24-24 64-24-64-64-24 64-24z" fill="rgba(224,242,254,0.82)"/></svg>`
  );

const CUSTOM_CARD_BACK =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 836"><rect width="600" height="836" fill="#080a10"/><rect x="28" y="28" width="544" height="780" rx="28" fill="#0d111b" stroke="rgba(255,255,255,0.2)" stroke-width="3"/><circle cx="300" cy="418" r="130" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2"/><text x="300" y="432" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="36" font-weight="700" letter-spacing="8">SUPSTEALER</text></svg>`
  );

const state = {
  customCards: [],
  filter: "all",
  query: "",
  inspectId: null,
  inspectFlipped: false,
  inspectAuto: false,
  token: localStorage.getItem(TOKEN_KEY) || "",
  pendingAuthAction: null,
  makerDraft: {
    name: "暗影超梦 · 定制闪",
    enName: "Custom Holo Edition",
    set: "SUP CUSTOM #001",
    hp: "320",
    foil: "rainbow",
    glow: "#38bdf8",
    showFrame: true,
    image: DEFAULT_CUSTOM_ART,
  },
};

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2600);
}

function getAllCards() {
  return [...state.customCards, ...BUILTIN_CARDS];
}

function getFilteredCards() {
  const q = state.query.trim().toLowerCase();
  return getAllCards().filter((c) => {
    if (state.filter === "custom" && !c.isCustom) return false;
    if (state.filter === "pokemon" && c.isCustom) return false;
    if (!["all", "custom", "pokemon"].includes(state.filter) && c.foil !== state.filter) return false;
    if (!q) return true;
    const foilLabel = FOIL_MAP[c.foil]?.label || "";
    const hay = `${c.name} ${c.enName || ""} ${c.set || ""} ${c.rarity || ""} ${foilLabel}`.toLowerCase();
    return hay.includes(q);
  });
}

/* --------------------------------------------------------------------------
   Critically-Damped 3D Spring Foil Physics Engine
   -------------------------------------------------------------------------- */
const springRegistry = new Set();
let rafRunning = false;

function ensureSpringLoop() {
  if (rafRunning) return;
  rafRunning = true;
  let lastTime = performance.now();

  function tick(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (springRegistry.size === 0) {
      rafRunning = false;
      return;
    }

    const damp = 1 - Math.exp(-11 * dt);
    const flipDamp = 1 - Math.exp(-8.5 * dt);

    springRegistry.forEach((ctrl) => {
      if (!ctrl.el.isConnected) {
        springRegistry.delete(ctrl);
        return;
      }

      if (ctrl.autoShowcase) {
        const t = now * 0.0012;
        const px = 50 + Math.sin(t) * 34;
        const py = 50 + Math.sin(t * 1.6) * 28;
        ctrl.target.px = px;
        ctrl.target.py = py;
        ctrl.target.rx = -(px - 50) / 2.2;
        ctrl.target.ry = (py - 50) / 2.2;
        ctrl.target.bgx = 50 + (px - 50) * 0.28;
        ctrl.target.bgy = 50 + (py - 50) * 0.28;
        ctrl.target.op = 1;
      }

      ctrl.cur.px += (ctrl.target.px - ctrl.cur.px) * damp;
      ctrl.cur.py += (ctrl.target.py - ctrl.cur.py) * damp;
      ctrl.cur.rx += (ctrl.target.rx - ctrl.cur.rx) * damp;
      ctrl.cur.ry += (ctrl.target.ry - ctrl.cur.ry) * damp;
      ctrl.cur.bgx += (ctrl.target.bgx - ctrl.cur.bgx) * damp;
      ctrl.cur.bgy += (ctrl.target.bgy - ctrl.cur.bgy) * damp;
      ctrl.cur.op += (ctrl.target.op - ctrl.cur.op) * damp;
      ctrl.cur.flip += (ctrl.target.flip - ctrl.cur.flip) * flipDamp;

      const distCenter = Math.min(1, Math.hypot(ctrl.cur.px - 50, ctrl.cur.py - 50) / 50);
      const s = ctrl.el.style;
      s.setProperty("--pointer-x", `${ctrl.cur.px.toFixed(2)}%`);
      s.setProperty("--pointer-y", `${ctrl.cur.py.toFixed(2)}%`);
      s.setProperty("--pointer-from-center", distCenter.toFixed(3));
      s.setProperty("--pointer-from-top", (ctrl.cur.py / 100).toFixed(3));
      s.setProperty("--pointer-from-left", (ctrl.cur.px / 100).toFixed(3));
      s.setProperty("--rotate-x", `${ctrl.cur.rx.toFixed(2)}deg`);
      s.setProperty("--rotate-y", `${ctrl.cur.ry.toFixed(2)}deg`);
      s.setProperty("--background-x", `${ctrl.cur.bgx.toFixed(2)}%`);
      s.setProperty("--background-y", `${ctrl.cur.bgy.toFixed(2)}%`);
      s.setProperty("--card-opacity", ctrl.cur.op.toFixed(3));
      s.setProperty("--flip-y", `${ctrl.cur.flip.toFixed(2)}deg`);

      const settled =
        !ctrl.active &&
        !ctrl.autoShowcase &&
        Math.abs(ctrl.cur.rx - ctrl.target.rx) < 0.04 &&
        Math.abs(ctrl.cur.ry - ctrl.target.ry) < 0.04 &&
        Math.abs(ctrl.cur.op - ctrl.target.op) < 0.005 &&
        Math.abs(ctrl.cur.flip - ctrl.target.flip) < 0.1;

      if (settled) {
        springRegistry.delete(ctrl);
      }
    });

    if (springRegistry.size > 0) {
      requestAnimationFrame(tick);
    } else {
      rafRunning = false;
    }
  }

  requestAnimationFrame(tick);
}

function attachHoloPhysics(cardEl, { maxTilt = 19, restOpacity = 0 } = {}) {
  const ctrl = {
    el: cardEl,
    active: false,
    autoShowcase: false,
    cur: { px: 50, py: 50, rx: 0, ry: 0, bgx: 50, bgy: 50, op: restOpacity, flip: 0 },
    target: { px: 50, py: 50, rx: 0, ry: 0, bgx: 50, bgy: 50, op: restOpacity, flip: 0 },
  };

  function updateFromPointer(clientX, clientY) {
    const rect = cardEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const py = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    const dx = px - 50;
    const dy = py - 50;
    ctrl.active = true;
    cardEl.classList.add("is-interacting");
    ctrl.target.px = px;
    ctrl.target.py = py;
    ctrl.target.rx = -(dx / 50) * maxTilt;
    ctrl.target.ry = (dy / 50) * maxTilt;
    ctrl.target.bgx = 50 + dx * 0.28;
    ctrl.target.bgy = 50 + dy * 0.28;
    ctrl.target.op = 1;
    springRegistry.add(ctrl);
    ensureSpringLoop();
  }

  function resetPointer() {
    ctrl.active = false;
    cardEl.classList.remove("is-interacting");
    ctrl.target.px = 50;
    ctrl.target.py = 50;
    ctrl.target.rx = 0;
    ctrl.target.ry = 0;
    ctrl.target.bgx = 50;
    ctrl.target.bgy = 50;
    ctrl.target.op = restOpacity;
    springRegistry.add(ctrl);
    ensureSpringLoop();
  }

  cardEl.addEventListener("pointermove", (e) => {
    if (ctrl.autoShowcase) return;
    updateFromPointer(e.clientX, e.clientY);
  });
  cardEl.addEventListener("pointerleave", () => {
    if (ctrl.autoShowcase) return;
    resetPointer();
  });

  ctrl.setFlipped = (flipped) => {
    ctrl.target.flip = flipped ? 180 : 0;
    springRegistry.add(ctrl);
    ensureSpringLoop();
  };

  ctrl.setAuto = (enabled) => {
    ctrl.autoShowcase = enabled;
    if (enabled) {
      cardEl.classList.add("is-interacting");
      springRegistry.add(ctrl);
      ensureSpringLoop();
    } else {
      resetPointer();
    }
  };

  return ctrl;
}

function buildCardElement(card, { isHero = false } = {}) {
  const el = document.createElement("div");
  el.className = `holo-card${isHero ? " is-hero" : ""}`;
  el.dataset.foil = card.foil || "vmax-alt";
  el.dataset.cardId = card.id || "preview";
  el.style.setProperty("--card-glow", card.glow || FOIL_MAP[card.foil]?.accent || "#60a5fa");

  const backSrc = card.isCustom ? CUSTOM_CARD_BACK : "/api/img/card-back";
  const frameHtml = card.showFrame
    ? `
      <div class="holo-card__custom-frame">
        <div class="custom-frame-top">
          <span class="custom-frame-name">${escapeHtml(card.name)}</span>
          ${card.hp ? `<span class="custom-frame-hp">HP ${escapeHtml(card.hp)}</span>` : ""}
        </div>
        <div class="custom-frame-bot">
          <span class="custom-frame-sub">${escapeHtml(card.set || card.enName || "CUSTOM")}</span>
          <span class="custom-frame-badge">${escapeHtml(FOIL_MAP[card.foil]?.en || "HOLO")}</span>
        </div>
      </div>`
    : "";

  el.innerHTML = `
    <div class="holo-card__translater">
      <div class="holo-card__rotator">
        <div class="holo-card__front">
          <img class="holo-card__art" src="${escapeHtml(card.image)}" alt="${escapeHtml(card.name)}" loading="${isHero ? "eager" : "lazy"}" decoding="async" />
          ${frameHtml}
          <div class="holo-card__shine"></div>
          <div class="holo-card__glare"></div>
        </div>
        <div class="holo-card__back">
          <img src="${escapeHtml(backSrc)}" alt="Card Back" loading="lazy" />
        </div>
      </div>
    </div>`;

  return el;
}

/* --------------------------------------------------------------------------
   Render Filters & Gallery Grid
   -------------------------------------------------------------------------- */
function renderFilters() {
  const wrap = document.getElementById("filter-pills");
  const countEl = document.getElementById("card-total-count");
  const all = getAllCards();
  if (countEl) countEl.textContent = `${all.length} CARDS`;
  if (!wrap) return;

  const tabs = [
    { id: "all", label: `全部 (${all.length})` },
    { id: "pokemon", label: `宝可梦精选 (${BUILTIN_CARDS.length})` },
    { id: "custom", label: `我的自制闪卡 (${state.customCards.length})` },
    ...FOIL_TYPES.map((f) => ({ id: f.id, label: f.label })),
  ];

  wrap.innerHTML = tabs
    .map(
      (t) =>
        `<button type="button" class="filter-pill ${state.filter === t.id ? "is-active" : ""}" data-filter="${t.id}">${escapeHtml(t.label)}</button>`
    )
    .join("");
}

function renderGallery() {
  const grid = document.getElementById("cards-grid");
  if (!grid) return;
  const cards = getFilteredCards();

  grid.innerHTML = "";
  if (!cards.length) {
    grid.innerHTML = `
      <div class="empty-vault">
        <p style="margin-bottom:14px">${
          state.filter === "custom"
            ? "还没有自制闪卡，点击右上角「+ 自制闪卡」上传图片制作你的第一张专属全息闪卡。"
            : "未找到匹配的闪卡。"
        }</p>
        <button type="button" class="nav-pill nav-pill--primary" id="empty-maker-btn">+ 自制闪卡</button>
      </div>`;
    document.getElementById("empty-maker-btn")?.addEventListener("click", openMakerModal);
    return;
  }

  cards.forEach((card) => {
    const slot = document.createElement("article");
    slot.className = "card-slot";

    const holoEl = buildCardElement(card);
    attachHoloPhysics(holoEl, { maxTilt: 19, restOpacity: 0 });
    holoEl.addEventListener("click", () => openInspect(card.id));

    const cap = document.createElement("div");
    cap.className = "card-caption";
    cap.innerHTML = `
      <div class="card-caption-main">
        <div class="card-caption-name">${escapeHtml(card.name)}</div>
        <div class="card-caption-set">${escapeHtml(card.set || card.enName || "")}</div>
      </div>
      <span class="card-foil-tag">${escapeHtml(FOIL_MAP[card.foil]?.label || card.foil)}</span>`;

    slot.appendChild(holoEl);
    slot.appendChild(cap);
    grid.appendChild(slot);
  });
}

/* --------------------------------------------------------------------------
   Spotlight Hero Inspection Stage
   -------------------------------------------------------------------------- */
let inspectCtrl = null;
let inspectCardEl = null;

function openInspect(cardId) {
  const card = getAllCards().find((c) => c.id === cardId);
  if (!card) return;

  state.inspectId = cardId;
  state.inspectFlipped = false;
  state.inspectAuto = false;

  const modal = document.getElementById("inspect-modal");
  const mount = document.getElementById("inspect-card-mount");
  mount.innerHTML = "";

  inspectCardEl = buildCardElement(card, { isHero: true });
  mount.appendChild(inspectCardEl);
  inspectCtrl = attachHoloPhysics(inspectCardEl, { maxTilt: 28, restOpacity: 0.42 });

  document.getElementById("insp-rarity").textContent = card.rarity || FOIL_MAP[card.foil]?.en || "HOLO";
  document.getElementById("insp-name").textContent = card.name;
  document.getElementById("insp-en").textContent = card.enName || "";
  document.getElementById("insp-set").textContent = card.set || "—";
  document.getElementById("insp-hp").textContent = card.hp ? `HP ${card.hp}` : card.number || "—";

  const delBtn = document.getElementById("insp-delete");
  if (delBtn) delBtn.hidden = !card.isCustom;

  const autoBtn = document.getElementById("insp-auto");
  autoBtn?.classList.remove("is-active");

  renderInspectFoilPills(card.foil);
  modal.classList.add("is-open");
}

function renderInspectFoilPills(activeFoil) {
  const wrap = document.getElementById("insp-foil-pills");
  if (!wrap) return;
  wrap.innerHTML = FOIL_TYPES.map(
    (f) =>
      `<button type="button" class="foil-choice ${f.id === activeFoil ? "is-active" : ""}" data-try-foil="${f.id}">${escapeHtml(f.label)}</button>`
  ).join("");
}

function closeInspect() {
  if (inspectCtrl) inspectCtrl.setAuto(false);
  state.inspectId = null;
  document.getElementById("inspect-modal")?.classList.remove("is-open");
}

function stepInspect(delta) {
  if (!state.inspectId) return;
  const list = getFilteredCards();
  if (!list.length) return;
  const idx = list.findIndex((c) => c.id === state.inspectId);
  const next = list[(idx + delta + list.length) % list.length];
  if (next) openInspect(next.id);
}

/* --------------------------------------------------------------------------
   Custom Holo Card Maker Studio (with 5:7 Canvas Crop + Live 3D Preview)
   -------------------------------------------------------------------------- */
function renderMakerPreview() {
  const mount = document.getElementById("maker-card-mount");
  if (!mount) return;
  mount.innerHTML = "";
  const previewCard = {
    ...state.makerDraft,
    id: "maker-preview",
    isCustom: true,
  };
  const el = buildCardElement(previewCard, { isHero: true });
  mount.appendChild(el);
  const ctrl = attachHoloPhysics(el, { maxTilt: 24, restOpacity: 0.45 });
  // Trigger subtle initial tilt gleam
  ctrl.target.px = 68;
  ctrl.target.py = 34;
  ctrl.target.rx = -8;
  ctrl.target.ry = -6;
  ctrl.target.op = 0.85;
  springRegistry.add(ctrl);
  ensureSpringLoop();
}

function renderMakerFoilGrid() {
  const wrap = document.getElementById("mk-foil-grid");
  if (!wrap) return;
  wrap.innerHTML = FOIL_TYPES.map(
    (f) =>
      `<button type="button" class="foil-choice ${f.id === state.makerDraft.foil ? "is-active" : ""}" data-mk-foil="${f.id}">${escapeHtml(f.label)}</button>`
  ).join("");
}

function openMakerModal() {
  document.getElementById("mk-name").value = state.makerDraft.name;
  document.getElementById("mk-en").value = state.makerDraft.enName;
  document.getElementById("mk-set").value = state.makerDraft.set;
  document.getElementById("mk-hp").value = state.makerDraft.hp;
  document.getElementById("mk-frame").checked = state.makerDraft.showFrame;
  document.getElementById("mk-glow").value = state.makerDraft.glow;
  document.getElementById("mk-url").value = state.makerDraft.image.startsWith("http") ? state.makerDraft.image : "";
  renderMakerFoilGrid();
  renderMakerPreview();
  document.getElementById("maker-modal").classList.add("is-open");
}

function closeMakerModal() {
  document.getElementById("maker-modal")?.classList.remove("is-open");
}

function compressFileToCardDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const W = 580;
        const H = 808;
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const ctx = c.getContext("2d");
        const scale = Math.max(W / img.width, H / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
        resolve(c.toDataURL("image/jpeg", 0.84));
      };
      img.onerror = () => reject(new Error("图片解析失败"));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("文件读取失败"));
    reader.readAsDataURL(file);
  });
}

/* --------------------------------------------------------------------------
   Cloudflare KV Custom Cards API & Passphrase Auth
   -------------------------------------------------------------------------- */
async function fetchCustomCards() {
  try {
    const res = await fetch("/api/cards", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    state.customCards = Array.isArray(data.cards) ? data.cards : [];
  } catch {}
}

async function ensureAuthAndRun(actionFn) {
  if (state.token) {
    try {
      await actionFn();
      return;
    } catch (err) {
      if (err.status !== 401) {
        showToast(err.message || "保存失败");
        return;
      }
      state.token = "";
      localStorage.removeItem(TOKEN_KEY);
    }
  }

  state.pendingAuthAction = actionFn;
  const stRes = await fetch("/api/auth/status", { cache: "no-store" }).then((r) => r.json()).catch(() => ({ initialized: true }));
  const initialized = Boolean(stRes.initialized);
  const modal = document.getElementById("auth-modal");
  modal.dataset.mode = initialized ? "login" : "setup";
  document.getElementById("auth-title").textContent = initialized ? "输入收藏馆管理密码" : "首次设置收藏馆管理密码";
  document.getElementById("auth-desc").textContent = initialized
    ? "发布或删除云端自制闪卡需要验证你的管理密码（本机验证后将自动记住）。"
    : "首次向云端保存自制闪卡，请设置专属管理密码（仅存加盐 SHA-256 哈希到 Cloudflare KV）。";
  document.getElementById("auth-confirm-wrap").hidden = initialized;
  document.getElementById("auth-pass-confirm").required = !initialized;
  document.getElementById("auth-submit").textContent = initialized ? "验证并保存" : "设置密码并保存";
  document.getElementById("auth-pass").value = "";
  document.getElementById("auth-pass-confirm").value = "";
  modal.classList.add("is-open");
  setTimeout(() => document.getElementById("auth-pass")?.focus(), 60);
}

function closeAuthModal() {
  document.getElementById("auth-modal")?.classList.remove("is-open");
  state.pendingAuthAction = null;
}

/* --------------------------------------------------------------------------
   Events & Boot
   -------------------------------------------------------------------------- */
function initEvents() {
  document.getElementById("filter-pills")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    state.filter = btn.dataset.filter;
    renderFilters();
    renderGallery();
  });

  document.getElementById("card-search")?.addEventListener("input", (e) => {
    state.query = e.target.value;
    renderGallery();
  });

  // Inspect Stage controls
  document.getElementById("insp-close")?.addEventListener("click", closeInspect);
  document.getElementById("inspect-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "inspect-modal") closeInspect();
  });

  document.getElementById("insp-flip")?.addEventListener("click", () => {
    state.inspectFlipped = !state.inspectFlipped;
    inspectCtrl?.setFlipped(state.inspectFlipped);
  });

  document.getElementById("insp-auto")?.addEventListener("click", (e) => {
    state.inspectAuto = !state.inspectAuto;
    e.currentTarget.classList.toggle("is-active", state.inspectAuto);
    inspectCtrl?.setAuto(state.inspectAuto);
  });

  document.getElementById("insp-foil-pills")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-try-foil]");
    if (!btn || !inspectCardEl) return;
    const foil = btn.dataset.tryFoil;
    inspectCardEl.dataset.foil = foil;
    inspectCardEl.style.setProperty("--card-glow", FOIL_MAP[foil]?.accent || "#60a5fa");
    renderInspectFoilPills(foil);
  });

  document.getElementById("insp-prev")?.addEventListener("click", () => stepInspect(-1));
  document.getElementById("insp-next")?.addEventListener("click", () => stepInspect(1));

  document.getElementById("insp-delete")?.addEventListener("click", () => {
    const targetId = state.inspectId;
    if (!targetId || !confirm("确定删除这张自制闪卡吗？")) return;
    ensureAuthAndRun(async () => {
      const res = await fetch(`/api/cards/${encodeURIComponent(targetId)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${state.token}` },
      });
      if (res.status === 401) throw Object.assign(new Error("需要身份验证"), { status: 401 });
      if (!res.ok) throw new Error("删除失败");
      await fetchCustomCards();
      closeInspect();
      renderFilters();
      renderGallery();
      showToast("已删除自制闪卡");
    });
  });

  // Maker Studio controls
  document.getElementById("btn-open-maker")?.addEventListener("click", openMakerModal);
  document.getElementById("maker-close")?.addEventListener("click", closeMakerModal);
  document.getElementById("maker-cancel")?.addEventListener("click", closeMakerModal);
  document.getElementById("maker-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "maker-modal") closeMakerModal();
  });

  document.getElementById("mk-file")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.makerDraft.image = await compressFileToCardDataUrl(file);
      document.getElementById("mk-url").value = "";
      renderMakerPreview();
      showToast("图片已裁切为标准卡面比例");
    } catch (err) {
      showToast(err.message);
    } finally {
      e.target.value = "";
    }
  });

  document.getElementById("mk-url")?.addEventListener("change", (e) => {
    const u = e.target.value.trim();
    if (/^https?:\/\//i.test(u)) {
      state.makerDraft.image = u;
      renderMakerPreview();
    }
  });

  ["mk-name", "mk-en", "mk-set", "mk-hp"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      state.makerDraft.name = document.getElementById("mk-name").value;
      state.makerDraft.enName = document.getElementById("mk-en").value;
      state.makerDraft.set = document.getElementById("mk-set").value;
      state.makerDraft.hp = document.getElementById("mk-hp").value;
      renderMakerPreview();
    });
  });

  document.getElementById("mk-frame")?.addEventListener("change", (e) => {
    state.makerDraft.showFrame = e.target.checked;
    renderMakerPreview();
  });

  document.getElementById("mk-glow")?.addEventListener("input", (e) => {
    state.makerDraft.glow = e.target.value;
    renderMakerPreview();
  });

  document.getElementById("mk-foil-grid")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-mk-foil]");
    if (!btn) return;
    state.makerDraft.foil = btn.dataset.mkFoil;
    renderMakerFoilGrid();
    renderMakerPreview();
  });

  document.getElementById("maker-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const payload = {
      name: state.makerDraft.name.trim(),
      enName: state.makerDraft.enName.trim(),
      set: state.makerDraft.set.trim() || "SUP CUSTOM",
      hp: state.makerDraft.hp.trim(),
      foil: state.makerDraft.foil,
      glow: state.makerDraft.glow,
      showFrame: state.makerDraft.showFrame,
      image: state.makerDraft.image,
      rarity: `Custom · ${FOIL_MAP[state.makerDraft.foil]?.en || "Holo"}`,
    };
    if (!payload.name || !payload.image) {
      showToast("请填写名称并选择卡面图片");
      return;
    }

    ensureAuthAndRun(async () => {
      const res = await fetch("/api/cards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${state.token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) throw Object.assign(new Error(data.error || "需要身份验证"), { status: 401 });
      if (!res.ok) throw new Error(data.error || "保存失败");
      await fetchCustomCards();
      closeMakerModal();
      state.filter = "all";
      renderFilters();
      renderGallery();
      showToast(`已将《${payload.name}》收入我的收藏`);
    });
  });

  // Auth modal submit
  document.getElementById("auth-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const modal = document.getElementById("auth-modal");
    const mode = modal.dataset.mode;
    const pass = document.getElementById("auth-pass").value;
    const confirmPass = document.getElementById("auth-pass-confirm").value;
    if (mode === "setup" && pass !== confirmPass) {
      showToast("两次输入的密码不一致");
      return;
    }
    const endpoint = mode === "setup" ? "/api/auth/setup" : "/api/auth/login";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passphrase: pass }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.token) {
      showToast(data.error || "密码验证失败");
      return;
    }
    state.token = data.token;
    localStorage.setItem(TOKEN_KEY, data.token);
    const fn = state.pendingAuthAction;
    closeAuthModal();
    if (fn) await fn();
  });

  document.getElementById("auth-close")?.addEventListener("click", closeAuthModal);
  document.getElementById("auth-cancel")?.addEventListener("click", closeAuthModal);

  // Global keyboard shortcuts inside inspect stage
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAuthModal();
      closeMakerModal();
      closeInspect();
      return;
    }
    if (!state.inspectId) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepInspect(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      stepInspect(1);
    } else if (e.code === "Space") {
      e.preventDefault();
      state.inspectFlipped = !state.inspectFlipped;
      inspectCtrl?.setFlipped(state.inspectFlipped);
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  initEvents();
  renderFilters();
  renderGallery();
  await fetchCustomCards();
  if (state.customCards.length) {
    renderFilters();
    renderGallery();
  }
});
