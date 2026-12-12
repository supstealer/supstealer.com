/* ==========================================================================
   SUPSTEALER BLOG — SPA Controller, Reader, TOC & Split-Pane Markdown Studio
   ========================================================================== */

import {
  renderMarkdown,
  hydrateRichBlocks,
  parseFrontmatter,
  serializeFrontmatter,
  estimateReadingMinutes,
} from "./markdown.js?v=1";

const TOKEN_KEY = "sup_blog_token_v1";
const DRAFT_KEY = "sup_blog_draft_v1";

const state = {
  posts: [],
  activeTag: "all",
  searchQuery: "",
  currentPost: null,
  editingSlug: null,
  token: localStorage.getItem(TOKEN_KEY) || "",
  pendingAuthAction: null,
};

function escapeHtml(str) {
  return String(str || "")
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

function todayStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function generateSlug(title) {
  const ascii = String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 48);
  if (ascii.length >= 3) return ascii;
  return `post-${Date.now().toString(36)}`;
}

/* --------------------------------------------------------------------------
   API Client
   -------------------------------------------------------------------------- */
async function apiFetchPosts() {
  const res = await fetch("/api/posts", { cache: "no-store" });
  if (!res.ok) throw new Error("无法加载文章列表");
  const data = await res.json();
  state.posts = Array.isArray(data.posts) ? data.posts : [];
  return state.posts;
}

async function apiFetchPost(slug) {
  const res = await fetch(`/api/posts/${encodeURIComponent(slug)}`, { cache: "no-store" });
  if (!res.ok) return null;
  const data = await res.json();
  return data.post || null;
}

async function apiAuthStatus() {
  const res = await fetch("/api/auth/status", { cache: "no-store" });
  if (!res.ok) return { initialized: true };
  return res.json();
}

async function apiPublishPost(payload) {
  const res = await fetch("/api/posts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw Object.assign(new Error(data.error || "需要身份验证"), { status: 401 });
  if (!res.ok) throw new Error(data.error || "发布失败");
  return data.post;
}

async function apiDeletePost(slug) {
  const res = await fetch(`/api/posts/${encodeURIComponent(slug)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${state.token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw Object.assign(new Error(data.error || "需要身份验证"), { status: 401 });
  if (!res.ok) throw new Error(data.error || "删除失败");
  return data;
}

/* --------------------------------------------------------------------------
   Views & Router
   -------------------------------------------------------------------------- */
const views = {
  list: document.getElementById("view-list"),
  post: document.getElementById("view-post"),
  editor: document.getElementById("view-editor"),
};

function showView(name) {
  Object.entries(views).forEach(([k, el]) => {
    if (el) el.hidden = k !== name;
  });
  const progressEl = document.getElementById("read-progress");
  if (progressEl && name !== "post") progressEl.style.width = "0%";

  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.nav === (name === "editor" ? "write" : "list"));
  });
  window.scrollTo({ top: 0, behavior: "instant" });
}

async function handleRoute() {
  let hash = location.hash || "#/";
  if (!hash.startsWith("#/")) {
    // Allow clean paths like /post/hello-world
    if (location.pathname.startsWith("/post/")) {
      const slug = location.pathname.slice("/post/".length).replace(/\/+$/, "");
      location.replace(`#/post/${slug}`);
      return;
    }
    hash = "#/";
  }

  if (!state.posts.length) {
    try {
      await apiFetchPosts();
    } catch {
      showToast("文章列表加载失败，请刷新重试");
    }
  }

  if (hash === "#/" || hash === "#") {
    showView("list");
    document.title = "博客 · supstealer";
    renderListView();
    return;
  }

  if (hash === "#/write") {
    showView("editor");
    document.title = "写文章 · supstealer 博客";
    loadEditorForNew();
    return;
  }

  if (hash.startsWith("#/edit/")) {
    const slug = decodeURIComponent(hash.slice("#/edit/".length));
    showView("editor");
    document.title = "编辑文章 · supstealer 博客";
    await loadEditorForSlug(slug);
    return;
  }

  if (hash.startsWith("#/post/")) {
    const slug = decodeURIComponent(hash.slice("#/post/".length));
    showView("post");
    await renderPostView(slug);
    return;
  }

  location.hash = "#/";
}

/* --------------------------------------------------------------------------
   VIEW 1: Post Feed List + Tag Filter + Instant Search
   -------------------------------------------------------------------------- */
function renderListView() {
  const countEl = document.getElementById("stat-count");
  const tagBar = document.getElementById("tag-bar");
  const listEl = document.getElementById("posts-list");

  if (countEl) countEl.textContent = `${state.posts.length} 篇文章`;

  // Collect tags
  const tagCounts = new Map();
  state.posts.forEach((p) => {
    (p.tags || []).forEach((t) => tagCounts.set(t, (tagCounts.get(t) || 0) + 1));
  });

  if (tagBar) {
    const pills = [
      `<button type="button" class="tag-pill ${state.activeTag === "all" ? "is-active" : ""}" data-tag="all">全部 (${state.posts.length})</button>`,
      ...[...tagCounts.entries()].map(
        ([tag, cnt]) =>
          `<button type="button" class="tag-pill ${state.activeTag === tag ? "is-active" : ""}" data-tag="${escapeHtml(tag)}">#${escapeHtml(tag)} (${cnt})</button>`
      ),
    ];
    tagBar.innerHTML = pills.join("");
  }

  const q = state.searchQuery.trim().toLowerCase();
  const filtered = state.posts.filter((p) => {
    if (state.activeTag !== "all" && !(p.tags || []).includes(state.activeTag)) return false;
    if (!q) return true;
    const hay = `${p.title} ${p.summary || ""} ${(p.tags || []).join(" ")} ${p.slug}`.toLowerCase();
    return hay.includes(q);
  });

  if (!listEl) return;
  if (!filtered.length) {
    listEl.innerHTML = `<div class="empty-state"><p>${q ? `未找到匹配「${escapeHtml(q)}」的文章` : "暂无文章，点击右上角「+ 写文章」发布你的第一篇笔记。"}</p></div>`;
    return;
  }

  listEl.innerHTML = filtered
    .map(
      (p) => `
      <a class="post-card" href="#/post/${encodeURIComponent(p.slug)}">
        <div class="post-card-meta">
          ${p.pinned ? '<span class="pin-badge">PINNED</span>' : ""}
          <span>${escapeHtml(p.date || "")}</span>
          <span>·</span>
          <span>约 ${p.readingMinutes || 1} 分钟阅读</span>
        </div>
        <div class="post-card-title">
          <span>${escapeHtml(p.title)}</span>
          <svg class="post-card-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg>
        </div>
        <p class="post-card-summary">${escapeHtml(p.summary || "")}</p>
        <div class="post-card-tags">
          ${(p.tags || []).map((t) => `<span class="post-tag-chip">#${escapeHtml(t)}</span>`).join("")}
        </div>
      </a>`
    )
    .join("");
}

/* --------------------------------------------------------------------------
   VIEW 2: Article Reader + Sticky TOC + Progress Bar
   -------------------------------------------------------------------------- */
async function renderPostView(slug) {
  const titleEl = document.getElementById("article-title");
  const summaryEl = document.getElementById("article-summary");
  const metaEl = document.getElementById("article-meta");
  const tagsEl = document.getElementById("article-tags");
  const bodyEl = document.getElementById("article-body");
  const tocEl = document.getElementById("toc-list");
  const tocAside = document.getElementById("toc-aside");
  const navEl = document.getElementById("article-nav");

  if (bodyEl) bodyEl.innerHTML = '<p class="md-p" style="color:rgba(255,255,255,0.45)">正在加载文章内容...</p>';

  const post = await apiFetchPost(slug);
  if (!post) {
    if (titleEl) titleEl.textContent = "未找到该文章";
    if (summaryEl) summaryEl.textContent = "";
    if (bodyEl) bodyEl.innerHTML = '<p class="md-p">文章可能已被删除或链接有误。<a class="md-link" href="#/">返回文章列表</a></p>';
    return;
  }

  state.currentPost = post;
  document.title = `${post.title} · supstealer 博客`;

  const mins = post.readingMinutes || estimateReadingMinutes(post.markdown);
  const chars = (post.markdown || "").replace(/\s+/g, "").length;
  if (metaEl) {
    metaEl.innerHTML = `
      ${post.pinned ? '<span class="pin-badge">PINNED</span>' : ""}
      <span>${escapeHtml(post.date || "")}</span>
      <span>·</span>
      <span>约 ${mins} 分钟</span>
      <span>·</span>
      <span>${chars} 字</span>`;
  }
  if (titleEl) titleEl.textContent = post.title;
  if (summaryEl) {
    summaryEl.textContent = post.summary || "";
    summaryEl.hidden = !post.summary;
  }
  if (tagsEl) {
    tagsEl.innerHTML = (post.tags || []).map((t) => `<span class="post-tag-chip">#${escapeHtml(t)}</span>`).join("");
  }

  const rendered = renderMarkdown(post.markdown || "");
  if (bodyEl) {
    bodyEl.innerHTML = rendered.html;
    // Prevent internal #anchor clicks from overriding SPA hash route
    bodyEl.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener("click", (e) => {
        const targetId = a.getAttribute("href").slice(1);
        const target = document.getElementById(targetId);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
    await hydrateRichBlocks(bodyEl);
  }

  // Render TOC
  if (tocEl && tocAside) {
    if (rendered.toc.length >= 2) {
      tocAside.hidden = false;
      tocEl.innerHTML = rendered.toc
        .map(
          (item) =>
            `<a class="toc-link toc-link--l${item.level}" data-toc-id="${escapeHtml(item.id)}" href="#${escapeHtml(item.id)}">${escapeHtml(item.text)}</a>`
        )
        .join("");
      tocEl.querySelectorAll("[data-toc-id]").forEach((a) => {
        a.addEventListener("click", (e) => {
          e.preventDefault();
          const target = document.getElementById(a.dataset.tocId);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
    } else {
      tocAside.hidden = true;
    }
  }

  // Prev / Next post cards
  if (navEl) {
    const idx = state.posts.findIndex((p) => p.slug === post.slug);
    const prev = idx > 0 ? state.posts[idx - 1] : null;
    const next = idx >= 0 && idx < state.posts.length - 1 ? state.posts[idx + 1] : null;
    navEl.innerHTML = `
      ${
        prev
          ? `<a class="article-nav-card" href="#/post/${encodeURIComponent(prev.slug)}"><span class="article-nav-dir">← 上一篇</span><span class="article-nav-title">${escapeHtml(prev.title)}</span></a>`
          : "<div></div>"
      }
      ${
        next
          ? `<a class="article-nav-card article-nav-card--next" href="#/post/${encodeURIComponent(next.slug)}"><span class="article-nav-dir">下一篇 →</span><span class="article-nav-title">${escapeHtml(next.title)}</span></a>`
          : "<div></div>"
      }`;
  }
}

/* --------------------------------------------------------------------------
   VIEW 3: Split-Pane Extended Markdown Editor & Publisher
   -------------------------------------------------------------------------- */
const SNIPPETS = {
  h2: "\n## 二级标题\n\n",
  bold: "**加粗重点**",
  mark: "==高亮内容==",
  code: '\n```js\nconsole.log("hello supstealer");\n```\n',
  table: "\n| 列一 | 列二 | 列三 |\n| :--- | :---: | ---: |\n| 内容 A | 内容 B | 100 |\n",
  task: "\n- [x] 已完成事项\n- [ ] 待办事项\n",
  callout: "\n> [!TIP] 小贴士\n> 在这里输入高亮提示内容。\n",
  math: "\n$$\nE = mc^2\n$$\n",
  mermaid: '\n```mermaid\nflowchart LR\n  A["开始"] --> B["处理"] --> C["完成"]\n```\n',
  details: "\n::: details 点击展开详细内容\n这里是折叠区域内的 Markdown 内容。\n:::\n",
  footnote: "正文引用[^1]\n\n[^1]: 这里是脚注详细说明。\n",
};

let previewTimer = null;

function refreshLivePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(async () => {
    const md = document.getElementById("ed-markdown")?.value || "";
    const previewEl = document.getElementById("ed-preview");
    if (!previewEl) return;
    if (!md.trim()) {
      previewEl.innerHTML = '<p class="md-p" style="color:rgba(255,255,255,0.34)">在左侧输入 Markdown 内容，这里将实时渲染拓展语法预览...</p>';
      return;
    }
    const { html } = renderMarkdown(md);
    previewEl.innerHTML = html;
    await hydrateRichBlocks(previewEl);
  }, 180);
}

function saveDraftLocal() {
  if (state.editingSlug) return;
  const draft = collectEditorPayload();
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

function collectEditorPayload() {
  const title = (document.getElementById("ed-title")?.value || "").trim();
  const rawSlug = (document.getElementById("ed-slug")?.value || "").trim();
  const date = (document.getElementById("ed-date")?.value || "").trim() || todayStr();
  const summary = (document.getElementById("ed-summary")?.value || "").trim();
  const tagsRaw = (document.getElementById("ed-tags")?.value || "").trim();
  const pinned = Boolean(document.getElementById("ed-pinned")?.checked);
  const markdown = document.getElementById("ed-markdown")?.value || "";

  const tags = tagsRaw
    .split(/[,，\s]+/)
    .map((x) => x.trim().replace(/^#/, ""))
    .filter(Boolean);

  return {
    slug: rawSlug || state.editingSlug || generateSlug(title),
    title,
    date,
    summary: summary || markdown.replace(/[#>*`~\[\]()]/g, "").replace(/\s+/g, " ").trim().slice(0, 110),
    tags,
    pinned,
    markdown,
  };
}

function populateEditor(post, isEdit) {
  state.editingSlug = isEdit ? post.slug : null;
  const badge = document.getElementById("editor-mode-badge");
  const delBtn = document.getElementById("btn-delete-post");
  const slugEl = document.getElementById("ed-slug");

  if (badge) badge.textContent = isEdit ? `编辑：${post.slug}` : "新建文章";
  if (delBtn) delBtn.hidden = !isEdit;
  if (slugEl) slugEl.disabled = Boolean(isEdit);

  document.getElementById("ed-title").value = post.title || "";
  document.getElementById("ed-slug").value = post.slug || "";
  document.getElementById("ed-date").value = post.date || todayStr();
  document.getElementById("ed-summary").value = post.summary || "";
  document.getElementById("ed-tags").value = (post.tags || []).join(", ");
  document.getElementById("ed-pinned").checked = Boolean(post.pinned);
  document.getElementById("ed-markdown").value = post.markdown || "";
  refreshLivePreview();
}

function loadEditorForNew() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
  } catch {}
  populateEditor(
    saved || {
      title: "",
      slug: "",
      date: todayStr(),
      summary: "",
      tags: ["随笔"],
      pinned: false,
      markdown: "",
    },
    false
  );
}

async function loadEditorForSlug(slug) {
  const post = await apiFetchPost(slug);
  if (!post) {
    showToast("未找到需要编辑的文章");
    location.hash = "#/";
    return;
  }
  populateEditor(post, true);
}

/* --------------------------------------------------------------------------
   Auth Passphrase Modal (First-Time Init or Login)
   -------------------------------------------------------------------------- */
async function ensureAuthAndRun(actionFn) {
  if (state.token) {
    try {
      await actionFn();
      return;
    } catch (err) {
      if (err.status !== 401) {
        showToast(err.message || "操作失败");
        return;
      }
      state.token = "";
      localStorage.removeItem(TOKEN_KEY);
    }
  }

  state.pendingAuthAction = actionFn;
  const { initialized } = await apiAuthStatus();
  const modal = document.getElementById("auth-modal");
  const titleEl = document.getElementById("auth-modal-title");
  const descEl = document.getElementById("auth-desc");
  const confirmWrap = document.getElementById("auth-confirm-wrap");
  const submitBtn = document.getElementById("auth-submit");
  const passIn = document.getElementById("auth-pass");
  const confirmIn = document.getElementById("auth-pass-confirm");

  modal.dataset.mode = initialized ? "login" : "setup";
  titleEl.textContent = initialized ? "输入发布密码" : "首次设置博客发布密码";
  descEl.textContent = initialized
    ? "为保护线上文章安全，发布、编辑或删除文章需要验证你的发布密码（本机验证后会自动记住）。"
    : "检测到这是你首次在线发布文章，请设置一个专属发布密码（仅保存加盐哈希到 Cloudflare KV，后续仅凭此密码发布与管理）。";
  confirmWrap.hidden = initialized;
  confirmIn.required = !initialized;
  submitBtn.textContent = initialized ? "验证并发布" : "设置密码并发布";
  passIn.value = "";
  confirmIn.value = "";
  modal.classList.add("is-open");
  setTimeout(() => passIn.focus(), 60);
}

function closeAuthModal() {
  document.getElementById("auth-modal")?.classList.remove("is-open");
  state.pendingAuthAction = null;
}

function downloadMdFile(post) {
  const text = serializeFrontmatter(post);
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${post.slug || "post"}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

/* --------------------------------------------------------------------------
   Wire Up Events & Boot
   -------------------------------------------------------------------------- */
function initEvents() {
  // Search input in navbar
  const searchInput = document.getElementById("blog-search");
  searchInput?.addEventListener("input", () => {
    state.searchQuery = searchInput.value;
    if (location.hash !== "#/" && location.hash !== "") {
      location.hash = "#/";
    } else {
      renderListView();
    }
  });

  // Tag bar click
  document.getElementById("tag-bar")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tag]");
    if (!btn) return;
    state.activeTag = btn.dataset.tag;
    renderListView();
  });

  // Reader toolbar actions
  document.getElementById("btn-copy-link")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      showToast("文章链接已复制");
    } catch {
      showToast("复制失败，请手动复制地址栏");
    }
  });

  document.getElementById("btn-export-post")?.addEventListener("click", () => {
    if (state.currentPost) downloadMdFile(state.currentPost);
  });

  document.getElementById("btn-edit-post")?.addEventListener("click", () => {
    if (state.currentPost) {
      location.hash = `#/edit/${encodeURIComponent(state.currentPost.slug)}`;
    }
  });

  // Reading progress & TOC active link
  window.addEventListener(
    "scroll",
    () => {
      if (views.post?.hidden) return;
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
      const bar = document.getElementById("read-progress");
      if (bar) bar.style.width = `${pct}%`;

      const headings = document.querySelectorAll("#article-body .md-h[id]");
      let activeId = "";
      headings.forEach((h) => {
        if (h.getBoundingClientRect().top <= 130) activeId = h.id;
      });
      document.querySelectorAll("#toc-list .toc-link").forEach((link) => {
        link.classList.toggle("is-active", link.dataset.tocId === activeId);
      });
    },
    { passive: true }
  );

  // Editor live preview & local auto-save
  ["ed-title", "ed-slug", "ed-date", "ed-summary", "ed-tags", "ed-pinned", "ed-markdown"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      if (id === "ed-markdown") refreshLivePreview();
      saveDraftLocal();
    });
  });

  // Pane switch (split / edit / preview)
  document.querySelectorAll(".pane-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ws = document.getElementById("editor-workspace");
      if (ws) ws.dataset.pane = btn.dataset.pane;
      document.querySelectorAll(".pane-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
    });
  });

  // Quick syntax insert toolbar
  document.getElementById("md-toolbar")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-insert]");
    if (!btn) return;
    const snippet = SNIPPETS[btn.dataset.insert];
    const ta = document.getElementById("ed-markdown");
    if (!snippet || !ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(end);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = start + snippet.length;
    refreshLivePreview();
    saveDraftLocal();
  });

  // Import .md file
  document.getElementById("md-import-input")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const raw = await file.text();
    const { meta, body } = parseFrontmatter(raw);
    const fallbackTitle = file.name.replace(/\.(md|markdown|txt)$/i, "");
    populateEditor(
      {
        title: meta.title || fallbackTitle,
        slug: state.editingSlug || meta.slug || generateSlug(meta.title || fallbackTitle),
        date: meta.date || todayStr(),
        summary: meta.summary || "",
        tags: Array.isArray(meta.tags) ? meta.tags : [],
        pinned: Boolean(meta.pinned),
        markdown: body,
      },
      Boolean(state.editingSlug)
    );
    showToast(`已导入 ${file.name}`);
    e.target.value = "";
  });

  // Export draft .md
  document.getElementById("btn-export-draft")?.addEventListener("click", () => {
    downloadMdFile(collectEditorPayload());
    showToast("已导出 Markdown 文件");
  });

  // Publish button
  document.getElementById("btn-publish")?.addEventListener("click", () => {
    const payload = collectEditorPayload();
    if (!payload.title) {
      showToast("请先填写文章标题");
      document.getElementById("ed-title")?.focus();
      return;
    }
    if (!payload.markdown.trim()) {
      showToast("请先填写正文内容");
      document.getElementById("ed-markdown")?.focus();
      return;
    }

    ensureAuthAndRun(async () => {
      const saved = await apiPublishPost(payload);
      if (!state.editingSlug) localStorage.removeItem(DRAFT_KEY);
      await apiFetchPosts();
      showToast(`已发布《${saved.title}》`);
      location.hash = `#/post/${encodeURIComponent(saved.slug)}`;
    });
  });

  // Delete button
  document.getElementById("btn-delete-post")?.addEventListener("click", () => {
    if (!state.editingSlug) return;
    if (!confirm(`确定删除文章「${state.editingSlug}」吗？`)) return;
    const targetSlug = state.editingSlug;
    ensureAuthAndRun(async () => {
      await apiDeletePost(targetSlug);
      await apiFetchPosts();
      showToast("文章已删除");
      location.hash = "#/";
    });
  });

  // Auth modal form submit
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

    try {
      const endpoint = mode === "setup" ? "/api/auth/setup" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passphrase: pass }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        showToast(data.error || "密码校验失败");
        return;
      }
      state.token = data.token;
      localStorage.setItem(TOKEN_KEY, data.token);
      const action = state.pendingAuthAction;
      closeAuthModal();
      if (action) await action();
    } catch {
      showToast("网络请求失败，请重试");
    }
  });

  document.getElementById("auth-close")?.addEventListener("click", closeAuthModal);
  document.getElementById("auth-cancel")?.addEventListener("click", closeAuthModal);
  document.getElementById("auth-modal")?.addEventListener("click", (e) => {
    if (e.target.id === "auth-modal") closeAuthModal();
  });

  window.addEventListener("hashchange", handleRoute);
}

document.addEventListener("DOMContentLoaded", () => {
  initEvents();
  handleRoute();
});
