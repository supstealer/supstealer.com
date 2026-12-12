/* ==========================================================================
   SUPSTEALER BLOG — Full Markdown + Extended Markdown Engine
   Supports:
   - GFM: Headings + TOC, Tables (aligned), Task Lists, Strikethrough, Autolinks
   - Extended: GitHub/Obsidian Callouts ([!NOTE/TIP/IMPORTANT/WARNING/CAUTION]),
     LaTeX Math (inline $...$ & block $$...$$ via KaTeX), Mermaid Diagrams,
     Collapsible ::: details Blocks, ==Highlight==, ^Sup^, ~Sub~, <kbd>,
     Footnotes [^1], Syntax Highlighted Code Blocks + One-Click Copy
   ========================================================================== */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^(https?:|mailto:|\/|#|\.)/i.test(s)) return s;
  if (/^[a-z0-9+.-]+:/i.test(s)) return ""; // block javascript:, vbscript:, data:
  return s;
}

function slugifyHeading(text, used) {
  let base = String(text || "")
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\u4e00-\u9fa5a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
  if (!base) base = "section";
  let slug = base;
  let n = 2;
  while (used.has(slug)) {
    slug = `${base}-${n++}`;
  }
  used.add(slug);
  return slug;
}

/* --------------------------------------------------------------------------
   YAML Frontmatter Parser (for .md import / export)
   -------------------------------------------------------------------------- */
export function parseFrontmatter(raw) {
  const src = String(raw || "").replace(/\r\n/g, "\n");
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: src };

  const meta = {};
  const lines = m[1].split("\n");
  let currentArrayKey = null;

  for (const line of lines) {
    const arrItem = line.match(/^\s*-\s+(.*)$/);
    if (arrItem && currentArrayKey) {
      meta[currentArrayKey].push(arrItem[1].trim().replace(/^["']|["']$/g, ""));
      continue;
    }
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1].trim();
    const val = kv[2].trim();
    if (!val) {
      meta[key] = [];
      currentArrayKey = key;
    } else if (val.startsWith("[") && val.endsWith("]")) {
      meta[key] = val
        .slice(1, -1)
        .split(",")
        .map((x) => x.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
      currentArrayKey = null;
    } else if (val === "true" || val === "false") {
      meta[key] = val === "true";
      currentArrayKey = null;
    } else {
      meta[key] = val.replace(/^["']|["']$/g, "");
      currentArrayKey = null;
    }
  }
  return { meta, body: m[2].trimStart() };
}

export function serializeFrontmatter(post) {
  const tags = Array.isArray(post.tags) ? post.tags : [];
  const lines = [
    "---",
    `slug: ${post.slug || ""}`,
    `title: ${post.title || ""}`,
    `date: ${post.date || ""}`,
    `summary: ${(post.summary || "").replace(/\n/g, " ")}`,
    `tags: [${tags.map((t) => `"${String(t).replace(/"/g, '\\"')}"`).join(", ")}]`,
    `pinned: ${post.pinned ? "true" : "false"}`,
    "---",
    "",
    post.markdown || "",
  ];
  return lines.join("\n");
}

/* --------------------------------------------------------------------------
   Lightweight Multi-Language Syntax Highlighter (Zero External Dependencies)
   -------------------------------------------------------------------------- */
function highlightCode(code, lang) {
  const l = (lang || "").toLowerCase();
  const escaped = escapeHtml(code);
  if (!l || l === "text" || l === "txt" || l === "plain") return escaped;

  const tokens = [];
  const stash = (html) => {
    const idx = tokens.length;
    tokens.push(html);
    return `\uE000T${idx}\uE001`;
  };

  let s = escaped;

  // Comments
  if (["js", "jsx", "ts", "tsx", "javascript", "typescript", "c", "cpp", "java", "go", "rust", "rs", "css", "scss", "swift", "kotlin"].includes(l)) {
    s = s.replace(/\/\*[\s\S]*?\*\//g, (m) => stash(`<span class="tok-cmt">${m}</span>`));
    s = s.replace(/(^|[^:])\/\/[^\n]*/g, (m, pre) => `${pre}${stash(`<span class="tok-cmt">${m.slice(pre.length)}</span>`)}`);
  } else if (["py", "python", "sh", "bash", "zsh", "shell", "yaml", "yml", "toml", "rb"].includes(l)) {
    s = s.replace(/#[^\n]*/g, (m) => stash(`<span class="tok-cmt">${m}</span>`));
  } else if (["sql"].includes(l)) {
    s = s.replace(/--[^\n]*/g, (m) => stash(`<span class="tok-cmt">${m}</span>`));
  } else if (["html", "xml", "svg"].includes(l)) {
    s = s.replace(/&lt;!--[\s\S]*?--&gt;/g, (m) => stash(`<span class="tok-cmt">${m}</span>`));
  }

  // Strings (double, single, template)
  s = s.replace(/`(?:\\.|[^`\\])*`/g, (m) => stash(`<span class="tok-str">${m}</span>`));
  s = s.replace(/&quot;(?:\\.|[^&]|&(?!quot;))*?&quot;/g, (m) => stash(`<span class="tok-str">${m}</span>`));
  s = s.replace(/&#39;(?:\\.|[^&]|&(?!#39;))*?&#39;/g, (m) => stash(`<span class="tok-str">${m}</span>`));

  // HTML/XML Tags
  if (["html", "xml", "svg", "jsx", "tsx"].includes(l)) {
    s = s.replace(/(&lt;\/?)([a-zA-Z][a-zA-Z0-9-]*)/g, (_, pre, tag) => `${pre}${stash(`<span class="tok-tag">${tag}</span>`)}`);
  }

  // Keywords
  const kwPattern =
    /\b(async|await|break|case|catch|class|const|continue|default|delete|do|else|enum|export|extends|false|finally|fn|for|from|func|function|if|impl|import|in|interface|let|match|module|mut|new|null|of|package|private|pub|public|return|self|static|struct|super|switch|this|throw|true|try|type|typeof|undefined|use|var|void|while|yield|def|elif|except|lambda|None|True|False|pass|raise|with|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|ORDER|BY|LIMIT|JOIN|ON|AND|OR|AS)\b/g;
  s = s.replace(kwPattern, (m) => stash(`<span class="tok-kw">${m}</span>`));

  // Numbers
  s = s.replace(/\b(0x[0-9a-fA-F]+|\d+(?:\.\d+)?)\b/g, (m) => stash(`<span class="tok-num">${m}</span>`));

  // Function calls
  s = s.replace(/\b([a-zA-Z_$][a-zA-Z0-9_$]*)(?=\s*\()/g, (m) => stash(`<span class="tok-fn">${m}</span>`));

  return s.replace(/\uE000T(\d+)\uE001/g, (_, idx) => tokens[Number(idx)]);
}

/* --------------------------------------------------------------------------
   Callout Definitions (GitHub / Obsidian Style)
   -------------------------------------------------------------------------- */
const CALLOUT_META = {
  note: {
    label: "NOTE",
    icon: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  },
  tip: {
    label: "TIP",
    icon: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2Z"/>',
  },
  important: {
    label: "IMPORTANT",
    icon: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v5M12 17h.01"/>',
  },
  warning: {
    label: "WARNING",
    icon: '<path d="m10.3 3.6-8 14A2 2 0 0 0 4 20.5h16a2 2 0 0 0 1.7-2.9l-8-14a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  },
  caution: {
    label: "CAUTION",
    icon: '<polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><path d="M12 8v4M12 16h.01"/>',
  },
};

/* --------------------------------------------------------------------------
   Inline Parser
   -------------------------------------------------------------------------- */
function renderInline(raw, ctx) {
  const placeholders = [];
  const stash = (html) => {
    const id = placeholders.length;
    placeholders.push(html);
    return `\uE002I${id}\uE003`;
  };

  let s = String(raw || "");

  // 1. Inline code spans (`code` or ``code``)
  s = s.replace(/(`+)([^`]+?)\1/g, (_, _ticks, code) => stash(`<code class="md-inline-code">${escapeHtml(code)}</code>`));

  // 2. Inline LaTeX math ($...$, avoiding escaped \$ and empty/space-bounded currency)
  s = s.replace(/(^|[^\\$])\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\$)/g, (_, pre, tex) => {
    ctx.hasMath = true;
    return `${pre}${stash(`<span class="md-math-inline" data-tex="${encodeURIComponent(tex)}">${escapeHtml(tex)}</span>`)}`;
  });

  // 3. Explicit safe <kbd>...</kbd> & <br> tags before HTML escaping
  s = s.replace(/<kbd>([^<]{1,40})<\/kbd>/gi, (_, inner) => stash(`<kbd class="md-kbd">${escapeHtml(inner)}</kbd>`));
  s = s.replace(/<br\s*\/?>/gi, () => stash("<br>"));

  // 4. Escape remaining HTML
  s = escapeHtml(s);

  // Restore escaped dollars (\$)
  s = s.replace(/\\\$/g, "$");

  // 5. Images ![alt](url "title")
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, alt, url, title) => {
    const safe = sanitizeUrl(url);
    if (!safe) return "";
    const cap = alt.trim();
    const titleAttr = title ? ` title="${title}"` : "";
    return stash(
      `<figure class="md-figure"><img src="${escapeHtml(safe)}" alt="${cap}"${titleAttr} loading="lazy" decoding="async" />${
        cap ? `<figcaption>${cap}</figcaption>` : ""
      }</figure>`
    );
  });

  // 6. Links [text](url)
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const safe = sanitizeUrl(url);
    if (!safe) return label;
    const isExt = /^https?:\/\//i.test(safe);
    const attrs = isExt ? ' target="_blank" rel="noopener noreferrer"' : "";
    return stash(`<a class="md-link" href="${escapeHtml(safe)}"${attrs}>${label}</a>`);
  });

  // 7. Footnote references [^id]
  s = s.replace(/\[\^([a-zA-Z0-9_-]+)\]/g, (_, fid) => {
    if (!ctx.footnotes.has(fid)) return `[^${fid}]`;
    if (!ctx.footnoteOrder.includes(fid)) ctx.footnoteOrder.push(fid);
    const num = ctx.footnoteOrder.indexOf(fid) + 1;
    return stash(`<sup class="md-fn-ref" id="fnref-${fid}"><a href="#fn-${fid}">[${num}]</a></sup>`);
  });

  // 8. Bare autolinks https://...
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_, pre, url) => {
    const clean = url.replace(/[.,;!?]+$/, "");
    const tail = url.slice(clean.length);
    return `${pre}${stash(`<a class="md-link" href="${clean}" target="_blank" rel="noopener noreferrer">${clean}</a>`)}${tail}`;
  });

  // 9. Extended inline syntax: ==mark==, ~~del~~, ***bold+italic***, **bold**, *italic*, ^sup^, ~sub~
  s = s.replace(/==([^=\n]+)==/g, '<mark class="md-mark">$1</mark>');
  s = s.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
  s = s.replace(/\*\*\*([^*\n]+)\*\*\*/g, "<strong><em>$1</em></strong>");
  s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
  s = s.replace(/\^([^\s^\n]+)\^/g, "<sup>$1</sup>");
  s = s.replace(/(^|[^~])~([^\s~\n]+)~(?!~)/g, "$1<sub>$2</sub>");

  // Restore placeholders (may be nested once, e.g., inline code inside link text)
  for (let pass = 0; pass < 2; pass++) {
    s = s.replace(/\uE002I(\d+)\uE003/g, (_, id) => placeholders[Number(id)]);
  }
  return s;
}

/* --------------------------------------------------------------------------
   Block-Level Parser
   -------------------------------------------------------------------------- */
function parseTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map((c) => c.trim());
}

function isTableSeparator(line) {
  const cells = parseTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function parseBlocks(lines, ctx) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines
    if (!line.trim()) {
      i++;
      continue;
    }

    // 1. Fenced code block (``` or ~~~)
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})\s*([a-zA-Z0-9_+-]*)\s*$/);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      const fenceChar = fence[0];
      const lang = (fenceMatch[2] || "").toLowerCase();
      const body = [];
      i++;
      while (i < lines.length && !new RegExp(`^\\s*${fenceChar}{${fence.length},}\\s*$`).test(lines[i])) {
        body.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const codeText = body.join("\n");

      if (lang === "mermaid") {
        ctx.hasMermaid = true;
        out.push(
          `<div class="md-mermaid-wrap"><div class="md-mermaid" data-mermaid="${encodeURIComponent(codeText)}"><pre class="md-mermaid-fallback">${escapeHtml(codeText)}</pre></div></div>`
        );
      } else if (lang === "math" || lang === "latex") {
        ctx.hasMath = true;
        out.push(`<div class="md-math-block" data-tex="${encodeURIComponent(codeText)}">${escapeHtml(codeText)}</div>`);
      } else {
        const displayLang = lang || "code";
        const highlighted = highlightCode(codeText, lang);
        out.push(
          `<div class="md-code-wrap"><div class="md-code-head"><span class="md-code-lang">${escapeHtml(displayLang)}</span><button type="button" class="md-copy-btn" data-copy-code="${encodeURIComponent(codeText)}">复制</button></div><pre class="md-pre"><code>${highlighted}</code></pre></div>`
        );
      }
      continue;
    }

    // 2. Display Math block ($$ ... $$)
    if (/^\s*\$\$/.test(line)) {
      const single = line.trim().match(/^\$\$(.+)\$\$$/);
      if (single) {
        ctx.hasMath = true;
        out.push(`<div class="md-math-block" data-tex="${encodeURIComponent(single[1].trim())}">${escapeHtml(single[1].trim())}</div>`);
        i++;
        continue;
      }
      const mathLines = [];
      i++;
      while (i < lines.length && !/^\s*\$\$\s*$/.test(lines[i])) {
        mathLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const tex = mathLines.join("\n").trim();
      ctx.hasMath = true;
      out.push(`<div class="md-math-block" data-tex="${encodeURIComponent(tex)}">${escapeHtml(tex)}</div>`);
      continue;
    }

    // 3. Collapsible Details Container (::: details Title ... :::)
    const detMatch = line.match(/^\s*:::\s*details(?:\s+(.*))?$/i);
    if (detMatch) {
      const summary = (detMatch[1] || "查看详情").trim();
      const inner = [];
      i++;
      while (i < lines.length && !/^\s*:::\s*$/.test(lines[i])) {
        inner.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      out.push(
        `<details class="md-details"><summary>${renderInline(summary, ctx)}</summary><div class="md-details-body">${parseBlocks(inner, ctx)}</div></details>`
      );
      continue;
    }

    // 4. Headings (# .. ######)
    const headMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (headMatch) {
      const level = headMatch[1].length;
      const rawText = headMatch[2].trim();
      const id = slugifyHeading(rawText, ctx.usedSlugs);
      if (level >= 2 && level <= 4 && !ctx.inNested) {
        ctx.toc.push({ level, id, text: rawText.replace(/[*`~=]/g, "") });
      }
      out.push(
        `<h${level} id="${id}" class="md-h md-h${level}"><a class="md-anchor" href="#${id}" aria-hidden="true">#</a>${renderInline(rawText, ctx)}</h${level}>`
      );
      i++;
      continue;
    }

    // 5. Horizontal Rule
    if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
      out.push('<hr class="md-hr" />');
      i++;
      continue;
    }

    // 6. Blockquote & GitHub/Obsidian Callout (> [!NOTE|TIP|IMPORTANT|WARNING|CAUTION])
    if (/^\s*>/.test(line)) {
      const qLines = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      const first = qLines[0] || "";
      const calloutMatch = first.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\s+(.*))?$/i);
      if (calloutMatch) {
        const type = calloutMatch[1].toLowerCase();
        const meta = CALLOUT_META[type] || CALLOUT_META.note;
        const title = (calloutMatch[2] || "").trim() || meta.label;
        const bodyLines = qLines.slice(1);
        const nestedCtx = { ...ctx, inNested: true };
        const bodyHtml = parseBlocks(bodyLines, nestedCtx);
        ctx.hasMath = ctx.hasMath || nestedCtx.hasMath;
        ctx.hasMermaid = ctx.hasMermaid || nestedCtx.hasMermaid;
        out.push(
          `<div class="md-callout md-callout--${type}"><div class="md-callout-title"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${meta.icon}</svg><span>${renderInline(title, ctx)}</span></div><div class="md-callout-body">${bodyHtml}</div></div>`
        );
      } else {
        const nestedCtx = { ...ctx, inNested: true };
        const innerHtml = parseBlocks(qLines, nestedCtx);
        ctx.hasMath = ctx.hasMath || nestedCtx.hasMath;
        ctx.hasMermaid = ctx.hasMermaid || nestedCtx.hasMermaid;
        out.push(`<blockquote class="md-quote">${innerHtml}</blockquote>`);
      }
      continue;
    }

    // 7. GFM Table
    if (line.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = parseTableRow(line);
      const aligns = parseTableRow(lines[i + 1]).map((sep) => {
        if (sep.startsWith(":") && sep.endsWith(":")) return "center";
        if (sep.endsWith(":")) return "right";
        return "left";
      });
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        rows.push(parseTableRow(lines[i]));
        i++;
      }
      const thead = headers
        .map((h, idx) => `<th style="text-align:${aligns[idx] || "left"}">${renderInline(h, ctx)}</th>`)
        .join("");
      const tbody = rows
        .map(
          (r) =>
            `<tr>${headers
              .map((_, idx) => `<td style="text-align:${aligns[idx] || "left"}">${renderInline(r[idx] || "", ctx)}</td>`)
              .join("")}</tr>`
        )
        .join("");
      out.push(`<div class="md-table-wrap"><table class="md-table"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`);
      continue;
    }

    // 8. Lists (Unordered, Ordered & Task Lists)
    const listStart = line.match(/^(\s*)([-*+]|\d+\.)\s+(.*)$/);
    if (listStart) {
      const ordered = /^\d+\./.test(listStart[2]);
      const baseIndent = listStart[1].length;
      const items = [];
      while (i < lines.length) {
        const cur = lines[i];
        const lm = cur.match(/^(\s*)([-*+]|\d+\.)\s+(.*)$/);
        if (!lm) break;
        const curOrdered = /^\d+\./.test(lm[2]);
        if (lm[1].length < baseIndent) break;
        if (lm[1].length === baseIndent && curOrdered !== ordered) break;
        const itemText = lm[3];
        const taskMatch = itemText.match(/^\[( |x|X)\]\s+(.*)$/);
        if (taskMatch) {
          const checked = taskMatch[1].toLowerCase() === "x";
          items.push(
            `<li class="md-task-item ${checked ? "is-done" : ""}"><span class="md-checkbox ${checked ? "is-checked" : ""}" aria-hidden="true">${
              checked ? "✓" : ""
            }</span><span>${renderInline(taskMatch[2], ctx)}</span></li>`
          );
        } else {
          items.push(`<li>${renderInline(itemText, ctx)}</li>`);
        }
        i++;
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag} class="md-list md-${tag}">${items.join("")}</${tag}>`);
      continue;
    }

    // 9. Paragraph (collect contiguous lines until blank or block starter)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*(`{3,}|~{3,})/.test(lines[i]) &&
      !/^\s*\$\$/.test(lines[i]) &&
      !/^\s*:::\s*details/i.test(lines[i]) &&
      !/^#{1,6}\s+/.test(lines[i]) &&
      !/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(lines[i]) &&
      !/^\s*>/.test(lines[i]) &&
      !/^\s*([-*+]|\d+\.)\s+/.test(lines[i]) &&
      !(lines[i].includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    const paraHtml = renderInline(paraLines.join("\n"), ctx).replace(/\n/g, "<br>");
    out.push(`<p class="md-p">${paraHtml}</p>`);
  }

  return out.join("\n");
}

export function renderMarkdown(markdownSrc) {
  const raw = String(markdownSrc || "").replace(/\r\n/g, "\n");
  const rawLines = raw.split("\n");

  // Pre-extract footnote definitions [^id]: text
  const footnotes = new Map();
  const bodyLines = [];
  for (let i = 0; i < rawLines.length; i++) {
    const fnMatch = rawLines[i].match(/^\[\^([a-zA-Z0-9_-]+)\]:\s*(.*)$/);
    if (fnMatch) {
      footnotes.set(fnMatch[1], fnMatch[2].trim());
    } else {
      bodyLines.push(rawLines[i]);
    }
  }

  const ctx = {
    toc: [],
    usedSlugs: new Set(),
    footnotes,
    footnoteOrder: [],
    hasMath: false,
    hasMermaid: false,
    inNested: false,
  };

  let html = parseBlocks(bodyLines, ctx);

  // Append Footnotes section if referenced
  if (ctx.footnoteOrder.length > 0) {
    const items = ctx.footnoteOrder
      .map((fid, idx) => {
        const text = footnotes.get(fid) || "";
        return `<li id="fn-${fid}"><span class="md-fn-num">${idx + 1}.</span><span>${renderInline(text, ctx)} <a class="md-fn-back" href="#fnref-${fid}" title="返回正文">↩</a></span></li>`;
      })
      .join("");
    html += `<section class="md-footnotes" aria-label="脚注"><div class="md-fn-title">FOOTNOTES</div><ol>${items}</ol></section>`;
  }

  return {
    html,
    toc: ctx.toc,
    hasMath: ctx.hasMath,
    hasMermaid: ctx.hasMermaid,
  };
}

/* --------------------------------------------------------------------------
   Lazy Rich Enhancers (KaTeX Math + Mermaid Diagrams + Code Copy Buttons)
   Served same-origin from /vendor/* via Cloudflare Edge Cache
   -------------------------------------------------------------------------- */
let katexPromise = null;
function loadKaTeX() {
  if (window.katex) return Promise.resolve(window.katex);
  if (katexPromise) return katexPromise;
  katexPromise = new Promise((resolve) => {
    if (!document.querySelector('link[data-katex-css]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = "/vendor/katex/katex.min.css";
      link.setAttribute("data-katex-css", "1");
      document.head.appendChild(link);
    }
    const script = document.createElement("script");
    script.src = "/vendor/katex/katex.min.js";
    script.async = true;
    script.onload = () => resolve(window.katex || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
  return katexPromise;
}

let mermaidPromise = null;
let mermaidInited = false;
function loadMermaid() {
  if (window.mermaid) return Promise.resolve(window.mermaid);
  if (mermaidPromise) return mermaidPromise;
  mermaidPromise = new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "/vendor/mermaid.min.js";
    script.async = true;
    script.onload = () => resolve(window.mermaid || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
  return mermaidPromise;
}

let mermaidRenderSeq = 0;

export async function hydrateRichBlocks(container) {
  if (!container) return;

  // 1. Wire up Code Copy Buttons
  container.querySelectorAll("[data-copy-code]").forEach((btn) => {
    if (btn.dataset.boundCopy) return;
    btn.dataset.boundCopy = "1";
    btn.addEventListener("click", async () => {
      const code = decodeURIComponent(btn.dataset.copyCode || "");
      try {
        await navigator.clipboard.writeText(code);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = code;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      const prev = btn.textContent;
      btn.textContent = "已复制";
      btn.classList.add("is-copied");
      setTimeout(() => {
        btn.textContent = prev;
        btn.classList.remove("is-copied");
      }, 1500);
    });
  });

  // 2. Render LaTeX Math via KaTeX
  const mathNodes = container.querySelectorAll("[data-tex]");
  if (mathNodes.length > 0) {
    const katex = await loadKaTeX();
    if (katex) {
      mathNodes.forEach((el) => {
        const tex = decodeURIComponent(el.getAttribute("data-tex") || "");
        const displayMode = el.classList.contains("md-math-block");
        try {
          katex.render(tex, el, { displayMode, throwOnError: false, strict: false });
        } catch {
          // keep plain text fallback
        }
      });
    }
  }

  // 3. Render Mermaid Diagrams in Dark Obsidian Theme
  const mermaidNodes = container.querySelectorAll("[data-mermaid]");
  if (mermaidNodes.length > 0) {
    const mermaid = await loadMermaid();
    if (mermaid) {
      if (!mermaidInited) {
        mermaid.initialize({
          startOnLoad: false,
          theme: "dark",
          securityLevel: "strict",
          themeVariables: {
            darkMode: true,
            background: "#0b0c10",
            primaryColor: "#161922",
            primaryTextColor: "#f3f4f6",
            primaryBorderColor: "rgba(255,255,255,0.28)",
            lineColor: "#94a3b8",
            secondaryColor: "#111319",
            tertiaryColor: "#0e1015",
            fontFamily: '"M PLUS 1", "Noto Sans SC", sans-serif',
          },
        });
        mermaidInited = true;
      }

      for (const el of mermaidNodes) {
        const def = decodeURIComponent(el.getAttribute("data-mermaid") || "");
        try {
          const id = `sup-mmd-${++mermaidRenderSeq}`;
          const { svg } = await mermaid.render(id, def);
          el.innerHTML = svg;
          el.classList.add("is-rendered");
        } catch {
          // keep clean code fallback
        }
      }
    }
  }
}

export function estimateReadingMinutes(md) {
  const clean = String(md || "").replace(/```[\s\S]*?```/g, " ");
  const cjk = (clean.match(/[\u4e00-\u9fa5]/g) || []).length;
  const words = (clean.replace(/[\u4e00-\u9fa5]/g, " ").match(/[a-zA-Z0-9]+/g) || []).length;
  return Math.max(1, Math.ceil((cjk + words * 1.4) / 360));
}
