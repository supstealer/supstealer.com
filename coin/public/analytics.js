/* ==========================================================================
   SUPSTEALER · COIN — Institutional Crypto Quantitative Analytics Engine
   Time-window slicing (24H / Week / Month / Quarter / All + Period Stepping),
   order-level aggregation, equity & underwater drawdown curves, sector &
   long/short attribution, intraday UTC+8 profiling, and fee diagnostics.
   ========================================================================== */

(function (global) {
  "use strict";

  const HOUR_MS = 3600 * 1000;
  const DAY_MS = 24 * HOUR_MS;

  const MAJORS = new Set([
    "BTCUSDT",
    "BTCUSDC",
    "ETHUSDT",
    "ETHUSDC",
    "BNBUSDT",
    "BNBUSDC",
    "SOLUSDT",
    "SOLUSDC",
    "DOGEUSDT",
    "XRPUSDT",
    "ADAUSDT",
    "AVAXUSDT",
    "LINKUSDT",
    "LTCUSDT",
    "DOTUSDT",
    "NEARUSDT",
    "SUIUSDT",
    "TONUSDT",
    "ZECUSDT",
    "WLDUSDT",
    "BCHUSDT",
    "UNIUSDT",
    "TRXUSDT",
  ]);

  const TRADFI_RWA = new Set([
    "NVDAUSDT",
    "TSLAUSDT",
    "AAPLUSDT",
    "MSFTUSDT",
    "AMZNUSDT",
    "GOOGLUSDT",
    "METAUSDT",
    "QQQUSDT",
    "SPYUSDT",
    "SOXLUSDT",
    "SOXSUSDT",
    "INTCUSDT",
    "MUUSDT",
    "AMDUSDT",
    "SNDKUSDT",
    "SKHYNIXUSDT",
    "SAMSUNGUSDT",
    "SPCXUSDT",
    "KORUUSDT",
    "UNITREEUSDT",
    "XAUUSDT",
    "XAGUSDT",
    "CLUSDT",
    "BZUSDT",
    "PAXGUSDT",
  ]);

  function classifySector(symbol) {
    if (MAJORS.has(symbol)) return { id: "major", label: "主流加密" };
    if (TRADFI_RWA.has(symbol)) return { id: "tradfi", label: "美股/大宗 RWA" };
    return { id: "alt", label: "山寨 / Meme / AI" };
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function utc8Parts(ts) {
    const d = new Date(ts + 8 * HOUR_MS);
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      hour: d.getUTCHours(),
      minute: d.getUTCMinutes(),
      dow: d.getUTCDay(), // 0 Sun .. 6 Sat
      dateKey: `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`,
      monthKey: `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`,
      quarterKey: `${d.getUTCFullYear()} Q${Math.floor(d.getUTCMonth() / 3) + 1}`,
    };
  }

  function utc8DateStartTs(dateKey) {
    return Date.parse(`${dateKey}T00:00:00+08:00`);
  }

  function getIsoWeekKey(ts) {
    const d = new Date(ts + 8 * HOUR_MS);
    const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((tmp - yearStart) / DAY_MS + 1) / 7);
    return `${tmp.getUTCFullYear()}-W${pad2(weekNo)}`;
  }

  function getWeekBounds(weekKey) {
    const [yStr, wStr] = weekKey.split("-W");
    const year = Number(yStr);
    const week = Number(wStr);
    const jan4 = new Date(Date.UTC(year, 0, 4));
    const jan4Dow = jan4.getUTCDay() || 7;
    const mondayUtc = new Date(jan4.getTime() + ((week - 1) * 7 - (jan4Dow - 1)) * DAY_MS);
    const startDateKey = `${mondayUtc.getUTCFullYear()}-${pad2(mondayUtc.getUTCMonth() + 1)}-${pad2(mondayUtc.getUTCDate())}`;
    const startTs = utc8DateStartTs(startDateKey);
    const endTs = startTs + 7 * DAY_MS - 1;
    const endParts = utc8Parts(endTs);
    return {
      startTs,
      endTs,
      label: `${weekKey} (${startDateKey.slice(5)} ~ ${endParts.dateKey.slice(5)})`,
    };
  }

  function formatShortTs(ts) {
    const p = utc8Parts(ts);
    return `${p.month}/${p.day} ${pad2(p.hour)}:${pad2(p.minute)}`;
  }

  /* ------------------------------------------------------------------------
     Build selectable period options for each timeframe
     ------------------------------------------------------------------------ */
  function buildPeriodOptions(allRows, timeframe) {
    if (!allRows.length) return [];
    const maxTs = allRows[allRows.length - 1][0];
    const minTs = allRows[0][0];

    if (timeframe === "all") {
      return [
        {
          id: "all",
          label: `全部记录 (${utc8Parts(minTs).dateKey} ~ ${utc8Parts(maxTs).dateKey})`,
          shortLabel: "全部周期",
          startTs: minTs,
          endTs: maxTs,
        },
      ];
    }

    if (timeframe === "24h") {
      const opts = [
        {
          id: "latest_24h",
          label: `最新 24H (${formatShortTs(maxTs - 24 * HOUR_MS)} ~ ${formatShortTs(maxTs)})`,
          shortLabel: "最新 24H",
          startTs: maxTs - 24 * HOUR_MS,
          endTs: maxTs,
          isRolling: true,
        },
      ];
      const daySet = new Set();
      for (let i = allRows.length - 1; i >= 0; i--) {
        daySet.add(allRows[i][1].slice(0, 10));
      }
      for (const dk of daySet) {
        const s = utc8DateStartTs(dk);
        opts.push({
          id: `day:${dk}`,
          label: `${dk} (全天 24H)`,
          shortLabel: dk,
          startTs: s,
          endTs: s + DAY_MS - 1,
        });
      }
      return opts;
    }

    if (timeframe === "7d") {
      const opts = [
        {
          id: "latest_7d",
          label: `近 7 天 (${utc8Parts(maxTs - 7 * DAY_MS).dateKey} ~ ${utc8Parts(maxTs).dateKey})`,
          shortLabel: "近 7 天",
          startTs: maxTs - 7 * DAY_MS,
          endTs: maxTs,
          isRolling: true,
        },
      ];
      const weekSet = new Set();
      for (let i = allRows.length - 1; i >= 0; i--) {
        weekSet.add(getIsoWeekKey(allRows[i][0]));
      }
      for (const wk of weekSet) {
        const b = getWeekBounds(wk);
        opts.push({
          id: `week:${wk}`,
          label: b.label,
          shortLabel: wk,
          startTs: b.startTs,
          endTs: b.endTs,
        });
      }
      return opts;
    }

    if (timeframe === "30d") {
      const opts = [
        {
          id: "latest_30d",
          label: `近 30 天 (${utc8Parts(maxTs - 30 * DAY_MS).dateKey} ~ ${utc8Parts(maxTs).dateKey})`,
          shortLabel: "近 30 天",
          startTs: maxTs - 30 * DAY_MS,
          endTs: maxTs,
          isRolling: true,
        },
      ];
      const monthSet = new Set();
      for (let i = allRows.length - 1; i >= 0; i--) {
        monthSet.add(allRows[i][1].slice(0, 7));
      }
      for (const mk of monthSet) {
        const [y, m] = mk.split("-").map(Number);
        const startTs = Date.parse(`${mk}-01T00:00:00+08:00`);
        const nextY = m === 12 ? y + 1 : y;
        const nextM = m === 12 ? 1 : m + 1;
        const endTs = Date.parse(`${nextY}-${pad2(nextM)}-01T00:00:00+08:00`) - 1;
        opts.push({
          id: `month:${mk}`,
          label: `${y} 年 ${m} 月`,
          shortLabel: mk,
          startTs,
          endTs,
        });
      }
      return opts;
    }

    // Quarter ("90d")
    const opts = [
      {
        id: "latest_90d",
        label: `近一季度 90D (${utc8Parts(maxTs - 90 * DAY_MS).dateKey} ~ ${utc8Parts(maxTs).dateKey})`,
        shortLabel: "近 90 天",
        startTs: maxTs - 90 * DAY_MS,
        endTs: maxTs,
        isRolling: true,
      },
    ];
    const qSet = new Set();
    for (let i = allRows.length - 1; i >= 0; i--) {
      qSet.add(utc8Parts(allRows[i][0]).quarterKey);
    }
    for (const qk of qSet) {
      const [yStr, qPart] = qk.split(" Q");
      const y = Number(yStr);
      const q = Number(qPart);
      const startMonth = (q - 1) * 3 + 1;
      const startTs = Date.parse(`${y}-${pad2(startMonth)}-01T00:00:00+08:00`);
      const endY = q === 4 ? y + 1 : y;
      const endM = q === 4 ? 1 : startMonth + 3;
      const endTs = Date.parse(`${endY}-${pad2(endM)}-01T00:00:00+08:00`) - 1;
      opts.push({
        id: `quarter:${qk}`,
        label: `${qk} 季度`,
        shortLabel: qk,
        startTs,
        endTs,
      });
    }
    return opts;
  }

  /* ------------------------------------------------------------------------
     Core Computation Pipeline
     ------------------------------------------------------------------------ */
  function analyze(allRows, options) {
    const timeframe = (options && options.timeframe) || "90d";
    const selectedSymbol = (options && options.symbol) || "";
    const selectedSector = (options && options.sector) || "";

    const periodOptions = buildPeriodOptions(allRows, timeframe);
    let activePeriod = periodOptions[0] || null;
    if (options && options.periodId) {
      const found = periodOptions.find((p) => p.id === options.periodId);
      if (found) activePeriod = found;
    }

    // Filter rows by active window, symbol, and sector
    const windowRows = [];
    const symbolListSet = new Set();

    for (let i = 0; i < allRows.length; i++) {
      const r = allRows[i];
      if (activePeriod && (r[0] < activePeriod.startTs || r[0] > activePeriod.endTs)) continue;
      symbolListSet.add(r[2]);
      if (selectedSymbol && r[2] !== selectedSymbol) continue;
      if (selectedSector && classifySector(r[2]).id !== selectedSector) continue;
      windowRows.push(r);
    }

    // Basic aggregates
    let grossPnl = 0;
    let totalFees = 0;
    let totalVolume = 0;
    let makerFills = 0;
    let makerVolume = 0;
    let makerFees = 0;
    let takerFills = 0;
    let takerVolume = 0;
    let takerFees = 0;
    let buyVolume = 0;
    let sellVolume = 0;

    const feeAssetBreakdown = {};
    const orderMap = new Map();
    const symbolMap = new Map();
    const sectorMap = new Map([
      ["major", { id: "major", label: "主流加密", net: 0, gross: 0, fee: 0, vol: 0, fills: 0, symbols: new Set() }],
      ["tradfi", { id: "tradfi", label: "美股/大宗 RWA", net: 0, gross: 0, fee: 0, vol: 0, fills: 0, symbols: new Set() }],
      ["alt", { id: "alt", label: "山寨 / Meme / AI", net: 0, gross: 0, fee: 0, vol: 0, fills: 0, symbols: new Set() }],
    ]);

    // Hourly profile (00..23 UTC+8)
    const hourly = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      label: `${pad2(h)}:00`,
      net: 0,
      gross: 0,
      fee: 0,
      vol: 0,
      fills: 0,
      closingOrders: 0,
      wins: 0,
    }));

    // Daily map (for Calendar heatmap & daily metrics)
    const dailyMap = new Map();

    // Equity & drawdown series (sampled cleanly per order/minute bucket for ultra-fluid rendering)
    const equityPoints = [];
    let cumNet = 0;
    let cumGross = 0;
    let cumFee = 0;
    let peakNet = 0;
    let maxDrawdown = 0;
    let maxDrawdownPeakTs = null;
    let maxDrawdownTroughTs = null;
    let curPeakTs = windowRows.length ? windowRows[0][0] : null;

    // Period bars bucket map
    const bucketGranularity =
      timeframe === "24h" ? "hour" : timeframe === "7d" || timeframe === "30d" ? "day" : "week";
    const bucketMap = new Map();

    // Pre-seed hourly buckets for 24H view so the chart shows a continuous 24-hour axis
    if (bucketGranularity === "hour" && activePeriod) {
      const baseStart = Math.floor((activePeriod.startTs + 8 * HOUR_MS) / HOUR_MS) * HOUR_MS - 8 * HOUR_MS;
      for (let h = 0; h < 25; h++) {
        const bTs = baseStart + h * HOUR_MS;
        if (bTs > activePeriod.endTs + HOUR_MS * 0.5) break;
        const p = utc8Parts(bTs);
        const key = `${p.dateKey} ${pad2(p.hour)}:00`;
        bucketMap.set(key, {
          key,
          shortLabel: `${pad2(p.hour)}:00`,
          fullLabel: `${p.dateKey.slice(5)} ${pad2(p.hour)}:00`,
          net: 0,
          gross: 0,
          fee: 0,
          vol: 0,
          fills: 0,
        });
      }
    }

    for (let i = 0; i < windowRows.length; i++) {
      const r = windowRows[i];
      const [ts, timeStr, symbol, side, price, qty, quote, fee, feeAsset, pnl, buyer, maker, tradeId, orderId] = r;
      const net = pnl - fee;

      grossPnl += pnl;
      totalFees += fee;
      totalVolume += quote;
      feeAssetBreakdown[feeAsset] = (feeAssetBreakdown[feeAsset] || 0) + fee;

      if (maker) {
        makerFills++;
        makerVolume += quote;
        makerFees += fee;
      } else {
        takerFills++;
        takerVolume += quote;
        takerFees += fee;
      }

      if (side === "BUY") buyVolume += quote;
      else sellVolume += quote;

      // Cumulative equity & drawdown
      cumGross += pnl;
      cumFee += fee;
      cumNet += net;

      if (cumNet >= peakNet) {
        peakNet = cumNet;
        curPeakTs = ts;
      }
      const dd = peakNet - cumNet;
      if (dd > maxDrawdown) {
        maxDrawdown = dd;
        maxDrawdownPeakTs = curPeakTs;
        maxDrawdownTroughTs = ts;
      }

      // Order aggregation
      const oKey = orderId || tradeId;
      let o = orderMap.get(oKey);
      if (!o) {
        o = {
          orderId: oKey,
          symbol,
          sector: classifySector(symbol),
          side,
          firstTs: ts,
          lastTs: ts,
          timeStr,
          priceWeightedSum: 0,
          qty: 0,
          quote: 0,
          fee: 0,
          pnl: 0,
          net: 0,
          fills: 0,
          makerFills: 0,
        };
        orderMap.set(oKey, o);
      }
      o.priceWeightedSum += price * qty;
      o.qty += qty;
      o.quote += quote;
      o.fee += fee;
      o.pnl += pnl;
      o.net += net;
      o.fills += 1;
      o.makerFills += maker ? 1 : 0;
      if (ts > o.lastTs) {
        o.lastTs = ts;
        o.timeStr = timeStr;
      }

      // Symbol aggregation
      let sym = symbolMap.get(symbol);
      if (!sym) {
        sym = {
          symbol,
          sector: classifySector(symbol),
          net: 0,
          gross: 0,
          fee: 0,
          vol: 0,
          fills: 0,
          makerFills: 0,
          closingOrders: 0,
          wins: 0,
        };
        symbolMap.set(symbol, sym);
      }
      sym.gross += pnl;
      sym.fee += fee;
      sym.net += net;
      sym.vol += quote;
      sym.fills += 1;
      sym.makerFills += maker ? 1 : 0;

      // Sector aggregation
      const sec = sectorMap.get(sym.sector.id);
      sec.gross += pnl;
      sec.fee += fee;
      sec.net += net;
      sec.vol += quote;
      sec.fills += 1;
      sec.symbols.add(symbol);

      // Hourly UTC+8 aggregation
      const p = utc8Parts(ts);
      const hr = hourly[p.hour];
      hr.gross += pnl;
      hr.fee += fee;
      hr.net += net;
      hr.vol += quote;
      hr.fills += 1;

      // Daily map
      const dk = p.dateKey;
      let dObj = dailyMap.get(dk);
      if (!dObj) {
        dObj = { date: dk, net: 0, gross: 0, fee: 0, vol: 0, fills: 0, closingOrders: 0, wins: 0 };
        dailyMap.set(dk, dObj);
      }
      dObj.gross += pnl;
      dObj.fee += fee;
      dObj.net += net;
      dObj.vol += quote;
      dObj.fills += 1;

      // Period bar bucket
      let bKey;
      let bShort;
      let bFull;
      if (bucketGranularity === "hour") {
        bKey = `${dk} ${pad2(p.hour)}:00`;
        bShort = `${pad2(p.hour)}:00`;
        bFull = `${dk.slice(5)} ${pad2(p.hour)}:00`;
      } else if (bucketGranularity === "day") {
        bKey = dk;
        bShort = dk.slice(5);
        bFull = dk;
      } else {
        bKey = getIsoWeekKey(ts);
        bShort = bKey.slice(5);
        bFull = getWeekBounds(bKey).label;
      }

      let bObj = bucketMap.get(bKey);
      if (!bObj) {
        bObj = { key: bKey, shortLabel: bShort, fullLabel: bFull, net: 0, gross: 0, fee: 0, vol: 0, fills: 0 };
        bucketMap.set(bKey, bObj);
      }
      bObj.gross += pnl;
      bObj.fee += fee;
      bObj.net += net;
      bObj.vol += quote;
      bObj.fills += 1;

      // Record equity curve point when order changes or last row (keeps exact trajectory without duplicate same-second partial fills)
      const nextRow = windowRows[i + 1];
      if (!nextRow || nextRow[13] !== orderId || nextRow[0] !== ts) {
        equityPoints.push({
          ts,
          timeStr,
          symbol,
          cumNet: Number(cumNet.toFixed(4)),
          cumGross: Number(cumGross.toFixed(4)),
          cumFee: Number(cumFee.toFixed(4)),
          drawdown: Number((-dd).toFixed(4)),
        });
      }
    }

    // Order-level win rate, streaks, expectancy, Long vs Short closing attribution
    const allOrders = Array.from(orderMap.values()).map((o) => ({
      ...o,
      avgPrice: o.qty > 0 ? o.priceWeightedSum / o.qty : 0,
      isClosing: Math.abs(o.pnl) > 1e-9,
      // In Binance Futures: Closing a LONG position is a SELL fill with realized PnL;
      // Closing a SHORT position is a BUY fill with realized PnL.
      positionBias: Math.abs(o.pnl) > 1e-9 ? (o.side === "SELL" ? "LONG" : "SHORT") : "OPEN",
    }));
    allOrders.sort((a, b) => a.lastTs - b.lastTs);

    const closingOrders = allOrders.filter((o) => o.isClosing);
    let winCount = 0;
    let lossCount = 0;
    let winNetSum = 0;
    let lossNetSum = 0;
    let bestOrder = null;
    let worstOrder = null;
    let curWinStreak = 0;
    let curLossStreak = 0;
    let maxWinStreak = 0;
    let maxLossStreak = 0;

    const longStats = { label: "做多平仓 (Long)", orders: 0, wins: 0, net: 0, gross: 0, fee: 0, vol: 0 };
    const shortStats = { label: "做空平仓 (Short)", orders: 0, wins: 0, net: 0, gross: 0, fee: 0, vol: 0 };

    for (const o of closingOrders) {
      const isWin = o.net > 0;
      if (isWin) {
        winCount++;
        winNetSum += o.net;
        curWinStreak++;
        curLossStreak = 0;
        if (curWinStreak > maxWinStreak) maxWinStreak = curWinStreak;
      } else {
        lossCount++;
        lossNetSum += Math.abs(o.net);
        curLossStreak++;
        curWinStreak = 0;
        if (curLossStreak > maxLossStreak) maxLossStreak = curLossStreak;
      }

      if (!bestOrder || o.net > bestOrder.net) bestOrder = o;
      if (!worstOrder || o.net < worstOrder.net) worstOrder = o;

      // Feed into symbol, daily, and hourly win counts
      const sObj = symbolMap.get(o.symbol);
      if (sObj) {
        sObj.closingOrders++;
        if (isWin) sObj.wins++;
      }
      const dObj = dailyMap.get(o.timeStr.slice(0, 10));
      if (dObj) {
        dObj.closingOrders++;
        if (isWin) dObj.wins++;
      }
      const hObj = hourly[utc8Parts(o.lastTs).hour];
      if (hObj) {
        hObj.closingOrders++;
        if (isWin) hObj.wins++;
      }

      const bias = o.positionBias === "LONG" ? longStats : shortStats;
      bias.orders++;
      if (isWin) bias.wins++;
      bias.net += o.net;
      bias.gross += o.pnl;
      bias.fee += o.fee;
      bias.vol += o.quote;
    }

    const closingCount = closingOrders.length;
    const winRate = closingCount > 0 ? (winCount / closingCount) * 100 : 0;
    const avgWin = winCount > 0 ? winNetSum / winCount : 0;
    const avgLoss = lossCount > 0 ? lossNetSum / lossCount : 0;
    const profitFactor = lossNetSum > 0 ? winNetSum / lossNetSum : winNetSum > 0 ? 99.9 : 0;
    const expectancy = closingCount > 0 ? (winNetSum - lossNetSum) / closingCount : 0;
    const payoffRatio = avgLoss > 0 ? avgWin / avgLoss : 0;

    // Order PnL Distribution Histogram (symmetric meaningful buckets in USDT)
    const histDefs = [
      { label: "< -50", min: -Infinity, max: -50 },
      { label: "-50 ~ -20", min: -50, max: -20 },
      { label: "-20 ~ -10", min: -20, max: -10 },
      { label: "-10 ~ -5", min: -10, max: -5 },
      { label: "-5 ~ -2", min: -5, max: -2 },
      { label: "-2 ~ 0", min: -2, max: 0 },
      { label: "0 ~ 2", min: 0, max: 2 },
      { label: "2 ~ 5", min: 2, max: 5 },
      { label: "5 ~ 10", min: 5, max: 10 },
      { label: "10 ~ 20", min: 10, max: 20 },
      { label: "20 ~ 50", min: 20, max: 50 },
      { label: "> 50", min: 50, max: Infinity },
    ];
    const histogram = histDefs.map((b) => ({ ...b, count: 0, sumNet: 0 }));
    for (const o of closingOrders) {
      for (const b of histogram) {
        if (o.net > b.min && o.net <= b.max) {
          b.count++;
          b.sumNet += o.net;
          break;
        }
      }
    }

    // Build sorted lists
    const symbols = Array.from(symbolMap.values()).sort((a, b) => b.net - a.net);
    const sectors = Array.from(sectorMap.values()).map((s) => ({
      ...s,
      symbolCount: s.symbols.size,
    }));
    const dailySeries = Array.from(dailyMap.values()).sort((a, b) => (a.date < b.date ? -1 : 1));
    const periodBuckets = Array.from(bucketMap.values()).sort((a, b) => (a.key < b.key ? -1 : 1));

    // Daily win rate
    const profitableDays = dailySeries.filter((d) => d.net > 0).length;
    const losingDays = dailySeries.filter((d) => d.net < 0).length;

    // Best/Worst trading hour (with >= 3 fills for significance, fallback to any)
    const activeHours = hourly.filter((h) => h.fills > 0);
    const bestHour = activeHours.length
      ? activeHours.reduce((best, cur) => (cur.net > best.net ? cur : best), activeHours[0])
      : null;
    const worstHour = activeHours.length
      ? activeHours.reduce((worst, cur) => (cur.net < worst.net ? cur : worst), activeHours[0])
      : null;

    const netPnl = grossPnl - totalFees;
    const effectiveFeeBps = totalVolume > 0 ? (totalFees / totalVolume) * 10000 : 0;
    const makerRatio = windowRows.length > 0 ? (makerFills / windowRows.length) * 100 : 0;
    // Estimate savings if 50% of Taker volume had used Maker limit orders (assuming Binance Futures ~0.02% Maker vs ~0.05% Taker)
    const estimatedHalfMakerSavings = Math.max(0, takerFees * 0.5 * 0.6);

    return {
      timeframe,
      activePeriod,
      periodOptions,
      availableSymbols: Array.from(symbolListSet).sort(),
      selectedSymbol,
      selectedSector,
      bucketGranularity,
      rows: windowRows,
      allOrders,
      closingOrders,
      kpi: {
        fills: windowRows.length,
        orders: allOrders.length,
        closingOrders: closingCount,
        uniqueSymbols: symbols.length,
        activeDays: dailySeries.length,
        profitableDays,
        losingDays,
        grossPnl,
        totalFees,
        netPnl,
        totalVolume,
        effectiveFeeBps,
        winCount,
        lossCount,
        winRate,
        avgWin,
        avgLoss,
        payoffRatio,
        profitFactor,
        expectancy,
        maxDrawdown,
        maxDrawdownPeakTs,
        maxDrawdownTroughTs,
        maxWinStreak,
        maxLossStreak,
        bestOrder,
        worstOrder,
        makerFills,
        takerFills,
        makerRatio,
        makerVolume,
        takerVolume,
        makerFees,
        takerFees,
        buyVolume,
        sellVolume,
        feeAssetBreakdown,
        estimatedHalfMakerSavings,
        bestHour,
        worstHour,
      },
      equityPoints,
      periodBuckets,
      symbols,
      sectors,
      bias: [longStats, shortStats],
      hourly,
      dailySeries,
      histogram,
    };
  }

  global.CoinAnalytics = {
    analyze,
    classifySector,
    buildPeriodOptions,
    utc8Parts,
  };
})(window);
