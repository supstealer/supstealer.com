/* ==========================================================================
   SUPSTEALER · COIN — Main Application Controller
   Wires timeframe navigation (24H / Week / Month / Quarter / All),
   cross-filtered ECharts visualizations, ledger pagination, drag-and-drop
   Binance .xlsx/.csv deduplicated import, IndexedDB persistence, and
   light-mode Moonshot ring cursor.
   ========================================================================== */

(function () {
  "use strict";

  const PAGE_SIZE = 20;
  const CURSOR_PREF_KEY = "sup_coin_cursor_enabled";
  const TF_NAMES = {
    "24h": "24小时复盘",
    "7d": "周度复盘",
    "30d": "月度复盘",
    "90d": "季度复盘",
    all: "全周期复盘",
  };
  const GRAN_NAMES = {
    hour: "逐小时",
    day: "逐日",
    week: "逐周",
  };

  const state = {
    dataset: null, // { version, meta, imports: [...], rows: [...] }
    timeframe: "90d",
    periodId: null,
    symbol: "",
    sector: "",
    analysis: null,
    ledgerTab: "orders",
    ledgerOutcome: "all",
    ledgerQuery: "",
    ledgerPage: 1,
    pendingImport: null, // { rows, files: [{name, count, period}], mergeStats }
  };

  let charts = null;
  let toastTimer = null;

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);

  function fmtSigned(n, dec) {
    return window.CoinCharts.fmtSigned(n, dec);
  }

  function fmtNum(n, dec) {
    return window.CoinCharts.fmtNum(n, dec);
  }

  function fmtCompact(n) {
    return window.CoinCharts.fmtCompact(n);
  }

  function escHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-shown");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-shown"), 3200);
  }

  /* ------------------------------------------------------------------------
     Data Loading (IndexedDB first -> Built-in Binance JSON fallback)
     ------------------------------------------------------------------------ */
  async function fetchInitialDataset() {
    const res = await fetch("/data/initial-trades.json?v=1", { cache: "no-cache" });
    if (!res.ok) throw new Error("无法加载初始交易历史数据 (" + res.status + ")");
    const json = await res.json();
    const rows = Array.isArray(json.rows) ? json.rows : [];
    window.CoinParser.sortRows(rows);
    return {
      version: 1,
      isCustom: false,
      meta: json.meta || {},
      imports: [
        {
          name: (json.meta && json.meta.fileName) || "Binance-合约交易历史记录.xlsx",
          count: rows.length,
          period: (json.meta && json.meta.period) || "",
          importedAt: "内置初始数据",
        },
      ],
      rows,
    };
  }

  async function bootData() {
    let saved = await window.CoinParser.loadDatasetFromDb();
    if (saved && Array.isArray(saved.rows) && saved.rows.length > 0) {
      window.CoinParser.sortRows(saved.rows);
      state.dataset = saved;
    } else {
      state.dataset = await fetchInitialDataset();
    }
    recomputeAndRender();
    renderArchiveList();
  }

  /* ------------------------------------------------------------------------
     Core Recompute & UI Synchronization
     ------------------------------------------------------------------------ */
  function recomputeAndRender() {
    if (!state.dataset) return;

    const analysis = window.CoinAnalytics.analyze(state.dataset.rows, {
      timeframe: state.timeframe,
      periodId: state.periodId,
      symbol: state.symbol,
      sector: state.sector,
    });

    state.analysis = analysis;
    state.periodId = analysis.activePeriod ? analysis.activePeriod.id : null;
    state.ledgerPage = 1;

    renderHeaderAndControls(analysis);
    renderInsights(analysis);
    renderKpis(analysis);
    renderChartMeta(analysis);
    if (charts) charts.renderAll(analysis);
    renderLedger();
  }

  function renderHeaderAndControls(data) {
    const meta = state.dataset.meta || {};
    const totalAll = state.dataset.rows.length;
    const firstDate = totalAll ? state.dataset.rows[0][1].slice(0, 10) : "—";
    const lastDate = totalAll ? state.dataset.rows[totalAll - 1][1].slice(0, 10) : "—";
    const uidPart = meta.uidMasked ? `${meta.uidMasked} · ` : "";
    const tag = state.dataset.isCustom ? "本地已合并档案" : "币安合约实盘档案";

    $("dataset-status-text").textContent = `${tag} · ${uidPart}${firstDate} ~ ${lastDate} · ${totalAll.toLocaleString("en-US")} 笔成交`;

    const lastFull = totalAll ? state.dataset.rows[totalAll - 1][1].slice(0, 16) : "—";
    $("dataset-anchor-pill").textContent = `最新成交 ${lastFull} (UTC+8)`;

    // Sync timeframe buttons (desktop + mobile)
    document.querySelectorAll(".tf-btn[data-tf]").forEach((btn) => {
      const active = btn.dataset.tf === state.timeframe;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    // Hero Net PnL Display
    const periodLabel = data.activePeriod ? data.activePeriod.label : "全部周期";
    $("hero-window-label").textContent = `${TF_NAMES[state.timeframe] || "交易复盘"} · ${periodLabel}`;

    const heroEl = $("hero-pnl-value");
    heroEl.textContent = `${fmtSigned(data.kpi.netPnl)} USDT`;
    heroEl.classList.toggle("is-pos", data.kpi.netPnl > 0.001);
    heroEl.classList.toggle("is-neg", data.kpi.netPnl < -0.001);

    $("hero-gross-val").textContent = `${fmtSigned(data.kpi.grossPnl)} USDT`;
    $("hero-fee-val").textContent = `-${fmtNum(data.kpi.totalFees)} USDT`;
    $("hero-sym-count").textContent = String(data.kpi.uniqueSymbols);

    // Populate Period Select & Stepper Buttons
    const periodSelect = $("period-select");
    periodSelect.innerHTML = data.periodOptions
      .map(
        (opt) =>
          `<option value="${escHtml(opt.id)}" ${opt.id === state.periodId ? "selected" : ""}>${escHtml(opt.label)}</option>`
      )
      .join("");

    const curIdx = data.periodOptions.findIndex((o) => o.id === state.periodId);
    // Note: periodOptions are ordered newest-first [0=rolling/latest, 1=newest period, ..., last=oldest period]
    $("period-prev-btn").disabled = curIdx < 0 || curIdx >= data.periodOptions.length - 1;
    $("period-next-btn").disabled = curIdx <= 0;

    // Populate Symbol Select
    const symSelect = $("symbol-select");
    const symOptions = [`<option value="">全部币种 (${data.availableSymbols.length})</option>`];
    for (const s of data.availableSymbols) {
      symOptions.push(`<option value="${escHtml(s)}" ${s === state.symbol ? "selected" : ""}>${escHtml(s)}</option>`);
    }
    symSelect.innerHTML = symOptions.join("");
  }

  function renderInsights(data) {
    const activeWrap = $("active-filters");
    const chips = [];
    if (state.symbol) {
      chips.push(
        `<span class="filter-chip">币种: <strong class="mono">${escHtml(state.symbol)}</strong> <button type="button" data-clear-filter="symbol" aria-label="清除币种筛选">×</button></span>`
      );
    }
    if (state.sector) {
      const secObj = data.sectors.find((s) => s.id === state.sector);
      const secName = secObj ? secObj.label : state.sector;
      chips.push(
        `<span class="filter-chip">板块: <strong>${escHtml(secName)}</strong> <button type="button" data-clear-filter="sector" aria-label="清除板块筛选">×</button></span>`
      );
    }
    activeWrap.innerHTML = chips.join("");

    // Auto Quant Insight Pills
    const insights = [];
    const { kpi } = data;
    if (kpi.fills > 0) {
      if (kpi.makerRatio < 20 && kpi.totalFees >= 5) {
        insights.push(
          `<span class="insight-pill insight-pill--warn">费用提示: Taker 占比 <strong>${(100 - kpi.makerRatio).toFixed(1)}%</strong>，手续费消耗 <strong>${fmtNum(kpi.totalFees)} USDT</strong></span>`
        );
      }

      if (!state.symbol && data.symbols.length > 1) {
        const bestSym = data.symbols[0];
        if (bestSym && bestSym.net > 0) {
          insights.push(
            `<span class="insight-pill">最佳标的: <strong class="is-pos">${escHtml(bestSym.symbol)} ${fmtSigned(bestSym.net)}</strong></span>`
          );
        }
        const worstSym = data.symbols[data.symbols.length - 1];
        if (worstSym && worstSym.net < 0) {
          insights.push(
            `<span class="insight-pill">最大拖累: <strong class="is-neg">${escHtml(worstSym.symbol)} ${fmtSigned(worstSym.net)}</strong></span>`
          );
        }
      }

      if (kpi.bestHour && kpi.bestHour.net > 0) {
        insights.push(
          `<span class="insight-pill">黄金时段: <strong>${kpi.bestHour.label}</strong> (<span class="mono is-pos">${fmtSigned(kpi.bestHour.net, 1)}</span>)</span>`
        );
      }
    }
    $("insight-pills").innerHTML = insights.join("");
  }

  function renderKpis(data) {
    const k = data.kpi;

    // 1. Net PnL
    const netEl = $("kpi-net-pnl");
    netEl.textContent = `${fmtSigned(k.netPnl)}`;
    netEl.classList.toggle("is-pos", k.netPnl > 0.001);
    netEl.classList.toggle("is-neg", k.netPnl < -0.001);
    $("kpi-pnl-tag").textContent = k.grossPnl !== 0 ? `费用 ${fmtNum(k.totalFees, 1)}` : "USDT";
    $("kpi-net-sub").textContent = `毛利润 ${fmtSigned(k.grossPnl)} · 手续费 -${fmtNum(k.totalFees)}`;

    // 2. Win Rate
    $("kpi-win-rate").textContent = k.closingOrders > 0 ? `${k.winRate.toFixed(1)}%` : "—";
    $("kpi-win-bar").style.width = `${k.closingOrders > 0 ? Math.min(100, Math.max(0, k.winRate)) : 0}%`;
    $("kpi-win-sub").textContent = `胜 ${k.winCount} / 负 ${k.lossCount} (共 ${k.closingOrders} 笔平仓)`;

    // 3. Profit Factor & Expectancy
    const pfEl = $("kpi-pf");
    pfEl.textContent = k.closingOrders > 0 ? (k.profitFactor >= 99 ? "∞" : k.profitFactor.toFixed(2)) : "—";
    pfEl.classList.toggle("is-pos", k.profitFactor >= 1.0 && k.closingOrders > 0);
    pfEl.classList.toggle("is-neg", k.profitFactor < 1.0 && k.closingOrders > 0);
    $("kpi-exp-tag").textContent = `单笔期望 ${fmtSigned(k.expectancy, 2)}`;
    $("kpi-pf-sub").textContent = `均盈 +${fmtNum(k.avgWin, 2)} / 均亏 -${fmtNum(k.avgLoss, 2)}`;

    // 4. Max Drawdown & Streaks
    $("kpi-dd").textContent = k.maxDrawdown > 0 ? `-${fmtNum(k.maxDrawdown, 2)}` : "0.00";
    $("kpi-streak-tag").textContent = `连胜 ${k.maxWinStreak} / 连亏 ${k.maxLossStreak}`;
    $("kpi-dd-sub").textContent = `活跃 ${k.activeDays} 天 · 盈利日 ${k.profitableDays} / 亏损日 ${k.losingDays}`;

    // 5. Volume & Effective Fee Rate
    $("kpi-volume").textContent = fmtCompact(k.totalVolume);
    $("kpi-maker-tag").textContent = `Maker ${k.makerRatio.toFixed(1)}%`;
    $("kpi-vol-sub").textContent = `费率 ${k.effectiveFeeBps.toFixed(2)} bps · ${k.fills.toLocaleString("en-US")} 笔成交`;
  }

  function renderChartMeta(data) {
    const k = data.kpi;
    const granLabel = GRAN_NAMES[data.bucketGranularity] || "分时段";
    $("period-chart-title").textContent = `${granLabel}净盈亏与成交额`;
    $("period-granularity-badge").textContent = `${granLabel} · ${data.periodBuckets.length} 个区间`;

    if (k.bestHour && k.worstHour) {
      $("hourly-subtitle").textContent = `最佳 ${k.bestHour.label} (${fmtSigned(k.bestHour.net, 1)} USDT) · 最弱 ${k.worstHour.label} (${fmtSigned(k.worstHour.net, 1)} USDT)`;
    } else {
      $("hourly-subtitle").textContent = "识别你的高胜率黄金时段与疲劳回撤时段";
    }

    $("calendar-summary-badge").textContent = `盈利 ${k.profitableDays} 天 · 亏损 ${k.losingDays} 天`;
    $("fee-total-badge").textContent = `总费用 -${fmtNum(k.totalFees)} USDT`;
    $("hist-count-badge").textContent = `${k.closingOrders} 笔平仓订单`;

    // Fee Diagnostic Callout
    const feeAssetsTxt = Object.entries(k.feeAssetBreakdown)
      .map(([asset, val]) => `${fmtNum(val, 2)} ${asset}`)
      .join(" + ");
    $("fee-callout").innerHTML = `
      <span>费用构成：<strong>${escHtml(feeAssetsTxt || "0.00 USDT")}</strong>（综合费率 <strong>${k.effectiveFeeBps.toFixed(2)} bps</strong>）</span>
      <span>若 50% 改为限价挂单约可省 <strong class="is-pos">~${fmtNum(k.estimatedHalfMakerSavings, 2)} USDT</strong></span>
    `;

    // Best & Worst Single Order Callout
    const best = k.bestOrder;
    const worst = k.worstOrder;
    $("extremes-callout").innerHTML = `
      <div class="extreme-box">
        <span class="extreme-label">单笔最大盈利订单</span>
        <span class="extreme-val is-pos">${best ? `${escHtml(best.symbol)} ${fmtSigned(best.net)} USDT (${best.timeStr.slice(5, 16)})` : "—"}</span>
      </div>
      <div class="extreme-box">
        <span class="extreme-label">单笔最大亏损订单</span>
        <span class="extreme-val is-neg">${worst ? `${escHtml(worst.symbol)} ${fmtSigned(worst.net)} USDT (${worst.timeStr.slice(5, 16)})` : "—"}</span>
      </div>
    `;
  }

  /* ------------------------------------------------------------------------
     Searchable & Paginated Ledger Table
     ------------------------------------------------------------------------ */
  function getFilteredLedgerItems() {
    if (!state.analysis) return [];
    const q = state.ledgerQuery.trim().toLowerCase();
    const outcome = state.ledgerOutcome;

    if (state.ledgerTab === "orders") {
      // Latest orders first
      return state.analysis.closingOrders
        .slice()
        .reverse()
        .filter((o) => {
          if (outcome === "win" && o.net <= 0) return false;
          if (outcome === "loss" && o.net > 0) return false;
          if (q && !o.symbol.toLowerCase().includes(q) && !String(o.orderId).toLowerCase().includes(q)) {
            return false;
          }
          return true;
        });
    }

    // Raw fills (latest first)
    return state.analysis.rows
      .slice()
      .reverse()
      .filter((r) => {
        const net = r[9] - r[7];
        if (outcome === "win" && net <= 0) return false;
        if (outcome === "loss" && net > 0) return false;
        if (
          q &&
          !r[2].toLowerCase().includes(q) &&
          !String(r[13]).toLowerCase().includes(q) &&
          !String(r[12]).toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }

  function renderLedger() {
    const items = getFilteredLedgerItems();
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.ledgerPage > totalPages) state.ledgerPage = totalPages;

    const start = (state.ledgerPage - 1) * PAGE_SIZE;
    const slice = items.slice(start, start + PAGE_SIZE);

    const thead = $("ledger-thead");
    const tbody = $("ledger-tbody");

    if (state.ledgerTab === "orders") {
      thead.innerHTML = `
        <tr>
          <th>平仓时间 (UTC+8)</th>
          <th>币种</th>
          <th>仓位方向</th>
          <th class="is-num">成交均价</th>
          <th class="is-num">成交额 (USDT)</th>
          <th class="is-num">毛盈亏</th>
          <th class="is-num">手续费</th>
          <th class="is-num">净盈亏</th>
          <th class="is-num">拆单数</th>
        </tr>
      `;
      if (!slice.length) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:28px;">暂无匹配的平仓订单记录</td></tr>`;
      } else {
        tbody.innerHTML = slice
          .map((o) => {
            const cls = o.net >= 0 ? "is-pos" : "is-neg";
            const dirBadge =
              o.positionBias === "LONG"
                ? `<span class="side-badge side-badge--buy">平多 LONG</span>`
                : `<span class="side-badge side-badge--sell">平空 SHORT</span>`;
            const priceDec = o.avgPrice < 1 ? 5 : o.avgPrice < 50 ? 4 : 2;
            return `
              <tr>
                <td class="mono">${escHtml(o.timeStr)}</td>
                <td><span class="sym-pill" data-pick-symbol="${escHtml(o.symbol)}">${escHtml(o.symbol)}</span></td>
                <td>${dirBadge}</td>
                <td class="is-num mono">${fmtNum(o.avgPrice, priceDec)}</td>
                <td class="is-num mono">${fmtNum(o.quote, 2)}</td>
                <td class="is-num mono ${o.pnl >= 0 ? "is-pos" : "is-neg"}">${fmtSigned(o.pnl, 2)}</td>
                <td class="is-num mono">-${fmtNum(o.fee, 3)}</td>
                <td class="is-num mono ${cls}"><strong>${fmtSigned(o.net, 2)}</strong></td>
                <td class="is-num mono">${o.fills}</td>
              </tr>
            `;
          })
          .join("");
      }
    } else {
      thead.innerHTML = `
        <tr>
          <th>成交时间 (UTC+8)</th>
          <th>币种</th>
          <th>方向</th>
          <th>角色</th>
          <th class="is-num">价格</th>
          <th class="is-num">数量</th>
          <th class="is-num">金额</th>
          <th class="is-num">手续费</th>
          <th class="is-num">已实现盈亏</th>
        </tr>
      `;
      if (!slice.length) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:28px;">暂无匹配的原始成交记录</td></tr>`;
      } else {
        tbody.innerHTML = slice
          .map((r) => {
            const priceDec = r[4] < 1 ? 5 : r[4] < 50 ? 4 : 2;
            const sideBadge =
              r[3] === "BUY"
                ? `<span class="side-badge side-badge--buy">BUY</span>`
                : `<span class="side-badge side-badge--sell">SELL</span>`;
            const roleBadge = r[11]
              ? `<span class="side-badge side-badge--buy">Maker</span>`
              : `<span class="side-badge side-badge--maker">Taker</span>`;
            const pnlCls = r[9] > 0 ? "is-pos" : r[9] < 0 ? "is-neg" : "";
            return `
              <tr>
                <td class="mono">${escHtml(r[1])}</td>
                <td><span class="sym-pill" data-pick-symbol="${escHtml(r[2])}">${escHtml(r[2])}</span></td>
                <td>${sideBadge}</td>
                <td>${roleBadge}</td>
                <td class="is-num mono">${fmtNum(r[4], priceDec)}</td>
                <td class="is-num mono">${fmtNum(r[5], 3)}</td>
                <td class="is-num mono">${fmtNum(r[6], 2)}</td>
                <td class="is-num mono">-${fmtNum(r[7], 4)} ${escHtml(r[8])}</td>
                <td class="is-num mono ${pnlCls}">${r[9] === 0 ? "0.00" : fmtSigned(r[9], 2)}</td>
              </tr>
            `;
          })
          .join("");
      }
    }

    const label = state.ledgerTab === "orders" ? "笔平仓订单" : "笔原始成交";
    $("ledger-info").textContent = `共 ${total.toLocaleString("en-US")} ${label} · 当前显示第 ${total ? start + 1 : 0}–${Math.min(total, start + PAGE_SIZE)} 条`;
    $("pager-num").textContent = `${state.ledgerPage} / ${totalPages}`;
    $("pager-prev").disabled = state.ledgerPage <= 1;
    $("pager-next").disabled = state.ledgerPage >= totalPages;
  }

  function exportFilteredCsv() {
    const items = getFilteredLedgerItems();
    if (!items.length) {
      showToast("当前没有可导出的记录");
      return;
    }

    const lines = [];
    if (state.ledgerTab === "orders") {
      lines.push("Time(UTC+8),Symbol,PositionBias,AvgPrice,QuoteUSDT,GrossPnL,Fee,NetPnL,Fills,OrderID");
      for (const o of items) {
        lines.push(
          [o.timeStr, o.symbol, o.positionBias, o.avgPrice.toFixed(6), o.quote.toFixed(4), o.pnl.toFixed(4), o.fee.toFixed(6), o.net.toFixed(4), o.fills, o.orderId].join(",")
        );
      }
    } else {
      lines.push("Time(UTC+8),Symbol,Side,Role,Price,Qty,QuoteUSDT,Fee,FeeAsset,RealizedPnL,TradeID,OrderID");
      for (const r of items) {
        lines.push([r[1], r[2], r[3], r[11] ? "Maker" : "Taker", r[4], r[5], r[6], r[7], r[8], r[9], r[12], r[13]].join(","));
      }
    }

    downloadBlob(
      new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" }),
      `supstealer-coin-${state.ledgerTab}-${state.timeframe}.csv`
    );
    showToast(`已导出 ${items.length} 条记录到 CSV`);
  }

  function downloadBlob(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ------------------------------------------------------------------------
     Upload Modal & Binance Multi-File Deduplicated Import
     ------------------------------------------------------------------------ */
  function openUploadModal() {
    $("upload-modal").hidden = false;
    resetImportPreview();
    renderArchiveList();
  }

  function closeUploadModal() {
    $("upload-modal").hidden = true;
    resetImportPreview();
  }

  function resetImportPreview() {
    state.pendingImport = null;
    $("import-preview").hidden = true;
    $("import-error").hidden = true;
    $("import-error").textContent = "";
    $("file-input").value = "";
  }

  function renderArchiveList() {
    if (!state.dataset) return;
    const list = state.dataset.imports || [];
    $("archive-count").textContent = `总计 ${state.dataset.rows.length.toLocaleString("en-US")} 笔成交`;
    $("archive-files").innerHTML = list
      .map(
        (item) => `
        <li>
          <span title="${escHtml(item.name)}">${escHtml(item.name)}</span>
          <span class="mono">${item.count.toLocaleString("en-US")} 笔 · ${escHtml(item.importedAt || "")}</span>
        </li>
      `
      )
      .join("");
  }

  async function handleFilesSelected(fileList) {
    if (!fileList || !fileList.length) return;
    // Snapshot FileList BEFORE resetting input.value (FileList is a live reference!)
    const files = Array.from(fileList);
    resetImportPreview();

    try {
      let combinedRows = [];
      const fileMetas = [];
      let detectedUid = "";

      for (const f of files) {
        const parsed = await window.CoinParser.parseUploadedFile(f);
        if (parsed.meta.uidMasked && !detectedUid) detectedUid = parsed.meta.uidMasked;
        const stepMerge = window.CoinParser.mergeDatasets(combinedRows, parsed.rows);
        combinedRows = stepMerge.rows;
        fileMetas.push({
          name: f.name,
          count: parsed.rows.length,
          period: parsed.meta.period,
        });
      }

      if (!combinedRows.length) {
        throw new Error("未在所选文件中解析出有效的币安成交记录。");
      }

      const existingRows = state.dataset ? state.dataset.rows : [];
      const mergeStats = window.CoinParser.mergeDatasets(existingRows, combinedRows);

      state.pendingImport = {
        rows: combinedRows,
        files: fileMetas,
        detectedUid,
        mergeStats,
      };

      const rangeStr = `${combinedRows[0][1].slice(0, 10)} ~ ${combinedRows[combinedRows.length - 1][1].slice(0, 10)}`;
      $("preview-summary").innerHTML = `
        已解析 <strong>${files.length}</strong> 个文件，共 <strong>${combinedRows.length.toLocaleString("en-US")}</strong> 笔成交（周期 ${escHtml(rangeStr)}）。<br/>
        与当前数据比对：可增量新增 <strong class="is-pos">+${mergeStats.added.toLocaleString("en-US")}</strong> 笔，自动去重跳过 <strong>${mergeStats.duplicates.toLocaleString("en-US")}</strong> 笔重复交易 ID。
      `;
      $("import-preview").hidden = false;
    } catch (err) {
      $("import-error").textContent = err.message || "文件解析失败，请确认这是币安导出的合约或现货交易历史文件。";
      $("import-error").hidden = false;
    }
  }

  async function commitPendingImport() {
    if (!state.pendingImport) return;
    const modeRadio = document.querySelector('input[name="import-mode"]:checked');
    const mode = modeRadio ? modeRadio.value : "merge";

    const nowStamp = window.CoinParser.formatUtc8(Date.now()).slice(5, 16);
    const { rows, files, detectedUid, mergeStats } = state.pendingImport;

    let finalRows;
    let finalImports;
    if (mode === "replace") {
      finalRows = rows;
      finalImports = files.map((f) => ({ ...f, importedAt: nowStamp }));
    } else {
      finalRows = mergeStats.rows;
      finalImports = [
        ...(state.dataset.imports || []),
        ...files.map((f) => ({ ...f, importedAt: nowStamp })),
      ];
    }

    const updatedDataset = {
      version: 1,
      isCustom: true,
      meta: {
        ...(state.dataset.meta || {}),
        uidMasked: detectedUid || (state.dataset.meta && state.dataset.meta.uidMasked) || "",
        firstTradeAt: finalRows[0][1],
        lastTradeAt: finalRows[finalRows.length - 1][1],
        totalFills: finalRows.length,
      },
      imports: finalImports,
      rows: finalRows,
    };

    state.dataset = updatedDataset;
    state.periodId = null; // Re-anchor to newest trade in merged dataset
    await window.CoinParser.saveDatasetToDb(updatedDataset);

    closeUploadModal();
    recomputeAndRender();

    if (mode === "replace") {
      showToast(`已导入 ${finalRows.length.toLocaleString("en-US")} 笔交易记录并保存到本地`);
    } else {
      showToast(`已合并新增 ${mergeStats.added.toLocaleString("en-US")} 笔记录（去重 ${mergeStats.duplicates} 笔）`);
    }
  }

  async function resetToDefaultDataset() {
    await window.CoinParser.clearDatasetDb();
    state.dataset = await fetchInitialDataset();
    state.periodId = null;
    state.symbol = "";
    state.sector = "";
    closeUploadModal();
    recomputeAndRender();
    showToast("已恢复默认内置币安合约数据 (4,899 笔)");
  }

  function exportJsonBackup() {
    if (!state.dataset) return;
    const payload = {
      version: 1,
      meta: state.dataset.meta,
      fields: ["ts", "timeStr", "symbol", "side", "price", "qty", "quote", "fee", "feeAsset", "pnl", "buyer", "maker", "tradeId", "orderId"],
      rows: state.dataset.rows,
    };
    const stamp = window.CoinParser.formatUtc8(Date.now()).slice(0, 10);
    downloadBlob(
      new Blob([JSON.stringify(payload)], { type: "application/json;charset=utf-8;" }),
      `supstealer-coin-backup-${stamp}.json`
    );
    showToast("已导出本地 JSON 完整备份");
  }

  /* ------------------------------------------------------------------------
     Light-Mode Moonshot Ring Cursor
     ------------------------------------------------------------------------ */
  function initMoonCursor() {
    const cursorEl = $("moon-cursor");
    const toggleBtn = $("cursor-toggle-btn");
    const isFinePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
    if (!cursorEl || !isFinePointer) {
      if (toggleBtn) toggleBtn.style.display = "none";
      return;
    }

    let enabled = localStorage.getItem(CURSOR_PREF_KEY) !== "0";
    let mx = -100;
    let my = -100;
    let rx = -100;
    let ry = -100;
    let rafId = null;

    function applyState() {
      document.body.classList.toggle("custom-cursor-active", enabled);
      if (toggleBtn) toggleBtn.textContent = enabled ? "关闭光环光标" : "开启光环光标";
      if (!enabled) {
        cursorEl.classList.remove("is-visible");
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!rafId) {
        loop();
      }
    }

    function loop() {
      rx += (mx - rx) * 0.22;
      ry += (my - ry) * 0.22;
      const w = cursorEl.offsetWidth || 32;
      cursorEl.style.transform = `translate3d(${rx - w / 2}px, ${ry - w / 2}px, 0)`;
      rafId = requestAnimationFrame(loop);
    }

    window.addEventListener(
      "pointermove",
      (e) => {
        if (!enabled) return;
        mx = e.clientX;
        my = e.clientY;
        cursorEl.classList.add("is-visible");

        const overChart = !!(e.target && e.target.closest && e.target.closest(".chart-canvas"));
        cursorEl.classList.toggle("is-chart-hidden", overChart);

        const hoverTarget = e.target && e.target.closest && e.target.closest('[data-cursor-hover="true"], a, button, select');
        cursorEl.classList.toggle("is-hover", !!hoverTarget && !overChart);
      },
      { passive: true }
    );

    window.addEventListener("pointerdown", () => enabled && cursorEl.classList.add("is-pressed"), { passive: true });
    window.addEventListener("pointerup", () => cursorEl.classList.remove("is-pressed"), { passive: true });
    document.addEventListener("mouseleave", () => cursorEl.classList.remove("is-visible"));

    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        enabled = !enabled;
        localStorage.setItem(CURSOR_PREF_KEY, enabled ? "1" : "0");
        applyState();
      });
    }

    applyState();
  }

  /* ------------------------------------------------------------------------
     Event Wiring & Initialization
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Scroll glass navbar elevation
    const navbar = $("navbar");
    window.addEventListener(
      "scroll",
      () => {
        navbar.classList.toggle("scrolled", window.scrollY > 12);
      },
      { passive: true }
    );

    // Timeframe segmented buttons (desktop + mobile)
    document.querySelectorAll(".tf-btn[data-tf]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tf = btn.dataset.tf;
        if (tf === state.timeframe) return;
        state.timeframe = tf;
        state.periodId = null;
        recomputeAndRender();
      });
    });

    // Period select & stepper buttons
    $("period-select").addEventListener("change", (e) => {
      state.periodId = e.target.value;
      recomputeAndRender();
    });

    $("period-prev-btn").addEventListener("click", () => {
      if (!state.analysis) return;
      const opts = state.analysis.periodOptions;
      const idx = opts.findIndex((o) => o.id === state.periodId);
      if (idx >= 0 && idx < opts.length - 1) {
        state.periodId = opts[idx + 1].id;
        recomputeAndRender();
      }
    });

    $("period-next-btn").addEventListener("click", () => {
      if (!state.analysis) return;
      const opts = state.analysis.periodOptions;
      const idx = opts.findIndex((o) => o.id === state.periodId);
      if (idx > 0) {
        state.periodId = opts[idx - 1].id;
        recomputeAndRender();
      }
    });

    // Symbol select
    $("symbol-select").addEventListener("change", (e) => {
      state.symbol = e.target.value;
      recomputeAndRender();
    });

    // Active filter chip clear buttons
    $("active-filters").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-clear-filter]");
      if (!btn) return;
      if (btn.dataset.clearFilter === "symbol") state.symbol = "";
      if (btn.dataset.clearFilter === "sector") state.sector = "";
      recomputeAndRender();
    });

    // Chart internal mode toggles
    document.querySelectorAll("[data-chart-toggle]").forEach((group) => {
      const chartKey = group.dataset.chartToggle;
      group.addEventListener("click", (e) => {
        const btn = e.target.closest(".seg-btn[data-mode]");
        if (!btn) return;
        group.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
        if (charts) charts.setMode(chartKey, btn.dataset.mode, state.analysis);
      });
    });

    // Ledger tabs & outcome filters
    $("ledger-tab-toggle").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ledger-tab]");
      if (!btn) return;
      state.ledgerTab = btn.dataset.ledgerTab;
      state.ledgerPage = 1;
      $("ledger-tab-toggle")
        .querySelectorAll(".seg-btn")
        .forEach((b) => b.classList.toggle("is-active", b === btn));
      renderLedger();
    });

    $("ledger-outcome-toggle").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-outcome]");
      if (!btn) return;
      state.ledgerOutcome = btn.dataset.outcome;
      state.ledgerPage = 1;
      $("ledger-outcome-toggle")
        .querySelectorAll(".seg-btn")
        .forEach((b) => b.classList.toggle("is-active", b === btn));
      renderLedger();
    });

    $("ledger-search").addEventListener("input", (e) => {
      state.ledgerQuery = e.target.value;
      state.ledgerPage = 1;
      renderLedger();
    });

    // Click symbol inside ledger table to filter dashboard
    $("ledger-tbody").addEventListener("click", (e) => {
      const symEl = e.target.closest("[data-pick-symbol]");
      if (!symEl) return;
      const sym = symEl.dataset.pickSymbol;
      state.symbol = state.symbol === sym ? "" : sym;
      recomputeAndRender();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    $("pager-prev").addEventListener("click", () => {
      if (state.ledgerPage > 1) {
        state.ledgerPage--;
        renderLedger();
      }
    });

    $("pager-next").addEventListener("click", () => {
      state.ledgerPage++;
      renderLedger();
    });

    $("export-csv-btn").addEventListener("click", exportFilteredCsv);

    // Upload modal triggers
    $("open-upload-btn").addEventListener("click", openUploadModal);
    $("footer-upload-btn").addEventListener("click", openUploadModal);
    $("close-upload-btn").addEventListener("click", closeUploadModal);
    $("upload-modal").addEventListener("click", (e) => {
      if (e.target === $("upload-modal")) closeUploadModal();
    });

    const dropzone = $("dropzone");
    const fileInput = $("file-input");

    dropzone.addEventListener("click", () => fileInput.click());
    dropzone.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fileInput.click();
      }
    });

    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      handleFilesSelected(e.dataTransfer.files);
    });

    fileInput.addEventListener("change", (e) => handleFilesSelected(e.target.files));
    $("cancel-preview-btn").addEventListener("click", resetImportPreview);
    $("confirm-import-btn").addEventListener("click", commitPendingImport);
    $("export-json-btn").addEventListener("click", exportJsonBackup);
    $("reset-initial-btn").addEventListener("click", resetToDefaultDataset);

    // Keyboard shortcuts (1-5 timeframes, U upload modal, Escape close)
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("upload-modal").hidden) {
        closeUploadModal();
        return;
      }
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const tfMap = { "1": "24h", "2": "7d", "3": "30d", "4": "90d", "5": "all" };
      if (tfMap[e.key]) {
        state.timeframe = tfMap[e.key];
        state.periodId = null;
        recomputeAndRender();
      } else if (e.key === "u" || e.key === "U") {
        e.preventDefault();
        openUploadModal();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    charts = new window.CoinCharts.ChartSuite({
      onSymbolClick: (sym) => {
        state.symbol = state.symbol === sym ? "" : sym;
        recomputeAndRender();
        showToast(state.symbol ? `已聚焦筛选币种 ${state.symbol}` : "已恢复全部币种视图");
      },
      onSectorClick: (sectorId) => {
        state.sector = state.sector === sectorId ? "" : sectorId;
        recomputeAndRender();
      },
      onDateClick: (dateKey) => {
        state.timeframe = "24h";
        state.periodId = `day:${dateKey}`;
        recomputeAndRender();
        showToast(`已切换至 ${dateKey} 的 24 小时逐时复盘`);
        window.scrollTo({ top: 0, behavior: "smooth" });
      },
    });
    charts.init();
    bindEvents();
    initMoonCursor();

    bootData().catch((err) => {
      console.error(err);
      $("dataset-status-text").textContent = "加载数据失败，请点击右上角手动上传币安记录";
      showToast(err.message || "初始化加载失败");
    });
  });
})();
