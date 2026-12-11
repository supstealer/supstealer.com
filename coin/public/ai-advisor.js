/* ==========================================================================
   SUPSTEALER · COIN — Daily AI Trading Coach & Day-over-Day Delta Engine
   Combines pre-authored deep forensic AI briefings (daily-ai-notes.json)
   with a deterministic quantitative behavioral analyzer covering ALL active
   trading days and exact Day-over-Day comparison metrics.
   ========================================================================== */

(function (global) {
  "use strict";

  const HOUR_MS = 3600 * 1000;
  const DAY_MS = 24 * HOUR_MS;
  const OPPOSITE_PAIRS = { SOXLUSDT: "SOXSUSDT", SOXSUSDT: "SOXLUSDT" };

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function fmtSigned(n, dec) {
    const d = dec == null ? 2 : dec;
    const v = Number(n) || 0;
    const abs = Math.abs(v).toLocaleString("en-US", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
    return (v > 0.00001 ? "+" : v < -0.00001 ? "-" : "") + abs;
  }

  function fmtNum(n, dec) {
    const d = dec == null ? 2 : dec;
    return (Number(n) || 0).toLocaleString("en-US", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
  }

  function dayDiffCalendar(dkA, dkB) {
    const a = Date.parse(dkA + "T00:00:00Z");
    const b = Date.parse(dkB + "T00:00:00Z");
    return Math.round((a - b) / DAY_MS);
  }

  /* ------------------------------------------------------------------------
     Compute full single-day profile (metrics, intraday equity, behavioral flags)
     ------------------------------------------------------------------------ */
  function buildDayProfile(dateKey, rows) {
    let gross = 0;
    let fee = 0;
    let vol = 0;
    let makerFills = 0;
    let midnightFills = 0;

    const orderMap = new Map();
    const symMap = new Map();
    const hourBuckets = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      label: `${pad2(h)}:00`,
      net: 0,
      fills: 0,
    }));

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const [ts, timeStr, symbol, side, price, qty, quote, f, feeAsset, pnl, buyer, maker, tradeId, orderId] = r;
      const net = pnl - f;
      gross += pnl;
      fee += f;
      vol += quote;
      if (maker) makerFills++;

      const hr = Number(timeStr.slice(11, 13)) || 0;
      if (hr >= 0 && hr < 5) midnightFills++;
      hourBuckets[hr].net += net;
      hourBuckets[hr].fills++;

      const oid = orderId || tradeId;
      let o = orderMap.get(oid);
      if (!o) {
        o = {
          orderId: oid,
          symbol,
          side,
          firstTs: ts,
          lastTs: ts,
          timeStr,
          pnl: 0,
          fee: 0,
          net: 0,
          quote: 0,
          fills: 0,
          makerFills: 0,
        };
        orderMap.set(oid, o);
      }
      o.pnl += pnl;
      o.fee += f;
      o.net += net;
      o.quote += quote;
      o.fills++;
      if (maker) o.makerFills++;
      if (ts > o.lastTs) {
        o.lastTs = ts;
        o.timeStr = timeStr;
      }

      let s = symMap.get(symbol);
      if (!s) {
        s = { symbol, net: 0, gross: 0, fee: 0, vol: 0, fills: 0 };
        symMap.set(symbol, s);
      }
      s.gross += pnl;
      s.fee += f;
      s.net += net;
      s.vol += quote;
      s.fills++;
    }

    // Build 24-hour cumulative intraday curve (00:00..23:00) for clean Day-over-Day overlay
    const intradayCurve = [];
    let running = 0;
    let peak = 0;
    let maxDd = 0;
    let firstActiveHr = 23;
    let lastActiveHr = 0;
    for (let h = 0; h < 24; h++) {
      if (hourBuckets[h].fills > 0) {
        if (h < firstActiveHr) firstActiveHr = h;
        if (h > lastActiveHr) lastActiveHr = h;
      }
      running += hourBuckets[h].net;
      if (running > peak) peak = running;
      const dd = peak - running;
      if (dd > maxDd) maxDd = dd;
      intradayCurve.push(Number(running.toFixed(2)));
    }

    // Order-level closing stats & behavioral pattern detectors
    const closing = Array.from(orderMap.values())
      .filter((o) => Math.abs(o.pnl) > 1e-9)
      .sort((a, b) => a.lastTs - b.lastTs);

    let wins = 0;
    let losses = 0;
    let winSum = 0;
    let lossSum = 0;
    let maxSingleWin = 0;
    let maxSingleLoss = 0;
    let bestOrder = null;
    let worstOrder = null;
    let maxLossStreak = 0;
    let curLossStreak = 0;
    let rapidLossStreaks = 0; // consecutive losses within 15 min
    let whipsawFlips = 0; // SOXL <-> SOXS rapid switches within 15 min
    let midnightClosing = 0;
    let midnightNet = 0;

    for (let i = 0; i < closing.length; i++) {
      const o = closing[i];
      const hr = Number(o.timeStr.slice(11, 13)) || 0;
      if (hr >= 0 && hr < 5) {
        midnightClosing++;
        midnightNet += o.net;
      }
      if (o.net > 0) {
        wins++;
        winSum += o.net;
        curLossStreak = 0;
        if (o.net > maxSingleWin) {
          maxSingleWin = o.net;
          bestOrder = o;
        }
      } else {
        losses++;
        lossSum += Math.abs(o.net);
        curLossStreak++;
        if (curLossStreak > maxLossStreak) maxLossStreak = curLossStreak;
        if (Math.abs(o.net) > maxSingleLoss) {
          maxSingleLoss = Math.abs(o.net);
          worstOrder = o;
        }
      }

      if (i > 0) {
        const prev = closing[i - 1];
        const gapMin = (o.lastTs - prev.lastTs) / 60000;
        if (gapMin <= 15 && o.net < 0 && prev.net < 0) rapidLossStreaks++;
        if (gapMin <= 15 && OPPOSITE_PAIRS[prev.symbol] === o.symbol) whipsawFlips++;
      }
    }

    const net = gross - fee;
    const winRate = closing.length > 0 ? (wins / closing.length) * 100 : 0;
    const avgWin = wins > 0 ? winSum / wins : 0;
    const avgLoss = losses > 0 ? lossSum / losses : 0;
    const profitFactor = lossSum > 0 ? winSum / lossSum : winSum > 0 ? 9.99 : 0;
    const makerRatio = rows.length > 0 ? (makerFills / rows.length) * 100 : 0;
    const effectiveFeeBps = vol > 0 ? (fee / vol) * 10000 : 0;
    const symbols = Array.from(symMap.values()).sort((a, b) => b.net - a.net);

    // 6-Dimension Trading Habit Radar Scores (0..100 each)
    const radar = {
      winRate: Math.round(Math.min(100, Math.max(0, winRate * 1.35))),
      maker: Math.round(Math.min(100, Math.max(8, makerRatio * 1.65))),
      restraint: Math.round(Math.max(12, Math.min(100, 100 - Math.max(0, closing.length - 5) * 3.1))),
      riskControl: Math.round(Math.max(10, Math.min(100, 100 - maxSingleLoss * 3.8))),
      payoff: Math.round(Math.min(100, Math.max(10, (avgLoss > 0 ? avgWin / avgLoss : wins > 0 ? 2 : 0) * 55))),
      sleepDiscipline: Math.round(
        Math.max(15, Math.min(100, 100 - (closing.length > 0 ? (midnightClosing / closing.length) * 75 : 0) - (midnightNet < -5 ? 18 : 0)))
      ),
    };

    const autoScore = Math.round(
      radar.winRate * 0.2 +
        radar.maker * 0.16 +
        radar.restraint * 0.2 +
        radar.riskControl * 0.22 +
        radar.payoff * 0.12 +
        radar.sleepDiscipline * 0.1
    );

    return {
      dateKey,
      fills: rows.length,
      orders: orderMap.size,
      closingOrders: closing.length,
      wins,
      losses,
      winRate,
      gross,
      fee,
      net,
      vol,
      makerFills,
      makerRatio,
      effectiveFeeBps,
      avgWin,
      avgLoss,
      payoffRatio: avgLoss > 0 ? avgWin / avgLoss : 0,
      profitFactor,
      maxSingleWin,
      maxSingleLoss,
      bestOrder,
      worstOrder,
      maxDrawdown: maxDd,
      maxLossStreak,
      rapidLossStreaks,
      whipsawFlips,
      midnightFills,
      midnightClosing,
      midnightNet,
      symbolCount: symbols.length,
      topWinner: symbols[0] || null,
      topLoser: symbols[symbols.length - 1] || null,
      intradayCurve,
      hourBuckets,
      radar,
      autoScore,
    };
  }

  /* ------------------------------------------------------------------------
     Build All Daily Profiles + Index
     ------------------------------------------------------------------------ */
  function indexAllDays(allRows) {
    const byDay = new Map();
    for (let i = 0; i < allRows.length; i++) {
      const r = allRows[i];
      const dk = r[1].slice(0, 10);
      let arr = byDay.get(dk);
      if (!arr) {
        arr = [];
        byDay.set(dk, arr);
      }
      arr.push(r);
    }
    const keys = Array.from(byDay.keys()).sort();
    const profiles = keys.map((dk) => buildDayProfile(dk, byDay.get(dk)));
    const map = new Map(profiles.map((p, idx) => [p.dateKey, { profile: p, index: idx }]));
    return { keys, profiles, map };
  }

  /* ------------------------------------------------------------------------
     Dynamic Behavioral AI Coach Generator (Fallback for any historical/future day)
     ------------------------------------------------------------------------ */
  function generateDynamicAdvice(cur, prev, calendarGapDays) {
    const improvements = [];
    const watchouts = [];
    const actions = [];

    // Compare vs previous trading day
    if (prev) {
      const pnlDiff = cur.net - prev.net;
      const wrDiff = cur.winRate - prev.winRate;
      const makerDiff = cur.makerRatio - prev.makerRatio;
      const closeDiff = cur.closingOrders - prev.closingOrders;
      const volPct = prev.vol > 0 ? ((cur.vol - prev.vol) / prev.vol) * 100 : 0;
      const ddLossDiff = cur.maxSingleLoss - prev.maxSingleLoss;

      if (pnlDiff >= 5) {
        improvements.push(`当日净盈亏较前一日（${prev.dateKey}）显著改善 ${fmtSigned(pnlDiff)} USDT（${fmtSigned(prev.net)} → ${fmtSigned(cur.net)}）。`);
      } else if (pnlDiff <= -5) {
        watchouts.push(`当日净盈亏较前一日（${prev.dateKey}）走弱 ${fmtSigned(pnlDiff)} USDT（${fmtSigned(prev.net)} → ${fmtSigned(cur.net)}）。`);
      }

      if (wrDiff >= 6 && cur.closingOrders >= 3) {
        improvements.push(`平仓胜率提升 +${wrDiff.toFixed(1)} 个百分点（${prev.winRate.toFixed(1)}% → ${cur.winRate.toFixed(1)}%），入场择时更精准。`);
      } else if (wrDiff <= -8 && cur.closingOrders >= 3) {
        watchouts.push(`平仓胜率较前一日下滑 ${wrDiff.toFixed(1)} 个百分点（${prev.winRate.toFixed(1)}% → ${cur.winRate.toFixed(1)}%）。`);
      }

      if (makerDiff >= 5) {
        improvements.push(`Maker 挂单占比提升 +${makerDiff.toFixed(1)} 个百分点（${prev.makerRatio.toFixed(1)}% → ${cur.makerRatio.toFixed(1)}%），有效压降滑点与费率成本。`);
      } else if (makerDiff <= -8) {
        watchouts.push(`Maker 挂单占比回落 ${makerDiff.toFixed(1)} 个百分点（${prev.makerRatio.toFixed(1)}% → ${cur.makerRatio.toFixed(1)}%），市价 Taker 吃单重新抬头。`);
      }

      if (cur.closingOrders <= prev.closingOrders * 0.7 && prev.closingOrders >= 12) {
        improvements.push(`交易频率较前日降温（平仓 ${prev.closingOrders} 笔 → ${cur.closingOrders} 笔，成交额 ${volPct >= 0 ? "+" : ""}${volPct.toFixed(0)}%），有效减少了无效刷单。`);
      } else if (cur.closingOrders >= Math.max(15, prev.closingOrders * 1.5)) {
        watchouts.push(`出手频次明显过热：平仓单数从前日 ${prev.closingOrders} 笔激增至 ${cur.closingOrders} 笔（成交额 ${fmtNum(cur.vol, 0)} USDT），容易引发疲劳决策。`);
      }

      if (ddLossDiff <= -3 && prev.maxSingleLoss >= 5) {
        improvements.push(`单笔风控收紧：最大单笔亏损从 -${fmtNum(prev.maxSingleLoss)} 压降至 -${fmtNum(cur.maxSingleLoss)} USDT。`);
      } else if (ddLossDiff >= 4 && cur.maxSingleLoss >= 8) {
        watchouts.push(`单笔尾部亏损扩大：最大单笔亏损增至 -${fmtNum(cur.maxSingleLoss)} USDT（前日 -${fmtNum(prev.maxSingleLoss)} USDT）。`);
      }

      if (calendarGapDays > 1) {
        improvements.push(`距离上一交易日间隔 ${calendarGapDays - 1} 天冷静休整，有助于隔离前期情绪惯性。`);
      }
    }

    // Same-day structural diagnostics
    if (cur.whipsawFlips >= 2) {
      watchouts.push(`检测到 ${cur.whipsawFlips} 次 15 分钟内 SOXL ↔ SOXS 正反 ETF 极速反手，极易陷入双向打脸。`);
      actions.push("同板块多空杠杆 ETF 切换间隔不少于 15 分钟，连续 2 笔止损立即离场冷静。");
    }

    if (cur.midnightClosing >= 4 && cur.midnightNet < -2) {
      watchouts.push(`午夜疲劳时段（00:00–04:59）执行 ${cur.midnightClosing} 笔平仓并录得 ${fmtSigned(cur.midnightNet)} USDT 亏损。`);
      actions.push("为自己设定 00:00 午夜交易门禁，避免熬夜盯盘导致的决策质量滑坡。");
    }

    if (cur.fee >= 5 && (cur.gross <= 0 || cur.fee / Math.max(1, Math.abs(cur.gross)) > 0.35)) {
      watchouts.push(`手续费摩擦偏高：当日手续费 ${fmtNum(cur.fee)} USDT（综合费率 ${cur.effectiveFeeBps.toFixed(1)} bps，Maker 占比 ${cur.makerRatio.toFixed(1)}%）。`);
      actions.push("开仓与止盈端优先使用限价单（Post-Only / Limit），目标将 Maker 占比稳定提升至 40% 以上。");
    }

    if (cur.rapidLossStreaks >= 2 || cur.maxLossStreak >= 4) {
      watchouts.push(`盘中出现连续止损链（最长 ${cur.maxLossStreak} 连亏，15 分钟内连续亏损 ${cur.rapidLossStreaks} 次），存在情绪化补单倾向。`);
      actions.push("触发 3 连亏立即触发「30 分钟熔断」离开屏幕，杜绝逆势急于翻本。");
    }

    if (cur.avgLoss > cur.avgWin * 1.25 && cur.closingOrders >= 4) {
      watchouts.push(`单笔盈亏不对称：均盈 +${fmtNum(cur.avgWin)} USDT 低于均亏 -${fmtNum(cur.avgLoss)} USDT，盈利拿不住而亏损略偏宽。`);
      actions.push("将单笔硬止损控制在均盈目标以内，盈利单采用分批止盈或移动止损让利润奔跑。");
    }

    if (cur.topWinner && cur.topWinner.net >= 5) {
      improvements.push(`最佳标的 ${cur.topWinner.symbol} 贡献净盈利 ${fmtSigned(cur.topWinner.net)} USDT，可作为重点跟踪池。`);
    }

    // Ensure non-empty clean fallbacks
    if (!improvements.length) {
      improvements.push(
        cur.net >= 0
          ? `当日守住正收益 ${fmtSigned(cur.net)} USDT，完成 ${cur.closingOrders} 笔平仓。`
          : `当日共执行 ${cur.closingOrders} 笔平仓（胜率 ${cur.winRate.toFixed(1)}%），最大单笔亏损控制在 -${fmtNum(cur.maxSingleLoss)} USDT。`
      );
    }
    if (!watchouts.length) {
      watchouts.push("当日未触发明显过频、大额失控或午夜异常磨损信号，次日需防止盈利后放大仓位导致节奏失衡。");
    }
    if (actions.length < 3) {
      if (cur.closingOrders > 12) {
        actions.push(`将明日平仓笔数控制在 ${Math.max(5, Math.round(cur.closingOrders * 0.6))} 笔以内，只做高盈亏比结构位。`);
      } else {
        actions.push("延续克制出手节奏，单日聚焦 1–3 个熟悉高流动性标的，避免盲目切币。");
      }
      if (cur.worstOrder && cur.worstOrder.net < -3) {
        actions.push(`复盘当日最大亏损单 ${cur.worstOrder.symbol}（${fmtSigned(cur.worstOrder.net)} USDT），下次入场前先标明失效止损位。`);
      }
      if (actions.length < 3) {
        actions.push("保持固定仓位与限价挂单习惯，每周对比 Maker 占比与净值回撤曲线持续迭代。");
      }
    }

    // Status label & headline
    let status = "稳健执行";
    let tone = "neutral";
    if (cur.net > 10 && cur.autoScore >= 72) {
      status = "纪律优良 · 稳健盈利";
      tone = "good";
    } else if (cur.net > 0) {
      status = "录得正收益 · 留意细节";
      tone = "good";
    } else if (cur.autoScore < 45 || cur.net <= -30) {
      status = "高风险回撤 · 强制风控";
      tone = "bad";
    } else {
      status = "警惕磨损 · 收缩频率";
      tone = "warn";
    }

    const prevPhrase = prev
      ? `相较前一日（${prev.dateKey}）净盈亏变化 ${fmtSigned(cur.net - prev.net)} USDT，平仓笔数 ${prev.closingOrders} → ${cur.closingOrders} 笔。`
      : "首个记录交易日，已建立基准行为画像。";

    const headline = `当日净盈亏 ${fmtSigned(cur.net)} USDT（胜率 ${cur.winRate.toFixed(1)}%、手续费 ${fmtNum(cur.fee)} USDT）。${prevPhrase}`;

    return {
      score: cur.autoScore,
      status,
      tone,
      headline,
      improvements: improvements.slice(0, 3),
      watchouts: watchouts.slice(0, 3),
      actions: actions.slice(0, 4),
      isCurated: false,
    };
  }

  /* ------------------------------------------------------------------------
     Public API: Build Complete Daily Briefing + Day-over-Day Comparison Object
     ------------------------------------------------------------------------ */
  function getDailyBriefing(dayIndex, targetDateKey, curatedNotes) {
    if (!dayIndex || !dayIndex.profiles.length) return null;

    const latestKey = dayIndex.keys[dayIndex.keys.length - 1];
    const key = targetDateKey && dayIndex.map.has(targetDateKey) ? targetDateKey : latestKey;
    const entry = dayIndex.map.get(key);
    const cur = entry.profile;
    const prev = entry.index > 0 ? dayIndex.profiles[entry.index - 1] : null;
    const next = entry.index < dayIndex.profiles.length - 1 ? dayIndex.profiles[entry.index + 1] : null;
    const calendarGapDays = prev ? dayDiffCalendar(cur.dateKey, prev.dateKey) : 0;

    // Merge curated AI briefing if available for this date, else use dynamic engine
    const curated = curatedNotes && curatedNotes[cur.dateKey];
    const advice = curated
      ? { ...curated, isCurated: true }
      : generateDynamicAdvice(cur, prev, calendarGapDays);

    // Compute exact Day-over-Day Delta tiles
    const deltas = {
      pnl: prev ? cur.net - prev.net : null,
      winRate: prev ? cur.winRate - prev.winRate : null,
      closingOrders: prev ? cur.closingOrders - prev.closingOrders : null,
      closingPct: prev && prev.closingOrders > 0 ? ((cur.closingOrders - prev.closingOrders) / prev.closingOrders) * 100 : null,
      vol: prev ? cur.vol - prev.vol : null,
      volPct: prev && prev.vol > 0 ? ((cur.vol - prev.vol) / prev.vol) * 100 : null,
      fee: prev ? cur.fee - prev.fee : null,
      makerRatio: prev ? cur.makerRatio - prev.makerRatio : null,
      maxSingleLoss: prev ? cur.maxSingleLoss - prev.maxSingleLoss : null,
    };

    return {
      current: cur,
      previous: prev,
      next,
      calendarGapDays,
      deltas,
      advice,
      allDatesDesc: dayIndex.keys.slice().reverse(),
      recentDays: dayIndex.profiles.slice(-7).reverse().map((p) => {
        const cNote = curatedNotes && curatedNotes[p.dateKey];
        return {
          dateKey: p.dateKey,
          net: p.net,
          closingOrders: p.closingOrders,
          score: cNote ? cNote.score : p.autoScore,
          tone: cNote ? cNote.tone : p.net > 0 ? "good" : p.autoScore < 45 ? "bad" : "warn",
        };
      }),
    };
  }

  global.CoinAiAdvisor = {
    indexAllDays,
    getDailyBriefing,
  };
})(window);
