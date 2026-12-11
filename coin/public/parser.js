/* ==========================================================================
   SUPSTEALER · COIN — Binance Trade History Parser & IndexedDB Persistence
   Supports Chinese & English Binance Futures/Spot .xlsx, .xls, .csv, and
   JSON backups entirely client-side using vendored SheetJS.
   ========================================================================== */

(function (global) {
  "use strict";

  const DB_NAME = "supstealer_coin_db";
  const DB_VERSION = 1;
  const STORE_NAME = "datasets";
  const ACTIVE_KEY = "active_dataset_v1";

  /* ------------------------------------------------------------------------
     Parsing Helpers (Mirror server-side audit logic 1:1)
     Row tuple schema:
     [0:ts, 1:timeStr, 2:symbol, 3:side, 4:price, 5:qty, 6:quote,
      7:fee, 8:feeAsset, 9:pnl, 10:buyer, 11:maker, 12:tradeId, 13:orderId]
     ------------------------------------------------------------------------ */
  function parseFeeCell(raw, fallbackAsset) {
    const s = String(raw == null ? "" : raw).trim().replace(/,/g, "");
    if (!s) return { fee: 0, asset: fallbackAsset || "USDT" };
    const m = s.match(/^([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s*([A-Za-z0-9_]*)$/);
    if (!m) {
      const n = Number(s.replace(/[^\d.eE+-]/g, ""));
      return { fee: Number.isFinite(n) && Math.abs(n) >= 1e-12 ? n : 0, asset: fallbackAsset || "USDT" };
    }
    const num = Number(m[1]);
    return {
      fee: Number.isFinite(num) && Math.abs(num) >= 1e-12 ? num : 0,
      asset: (m[2] || fallbackAsset || "USDT").toUpperCase(),
    };
  }

  function parseNumberCell(raw) {
    if (typeof raw === "number") return Number.isFinite(raw) && Math.abs(raw) >= 1e-12 ? raw : 0;
    const s = String(raw == null ? "" : raw).trim().replace(/,/g, "");
    if (!s) return 0;
    const m = s.match(/^([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)/);
    if (!m) return 0;
    const n = Number(m[1]);
    return Number.isFinite(n) && Math.abs(n) >= 1e-12 ? n : 0;
  }

  function parseBoolCell(raw) {
    if (typeof raw === "boolean") return raw ? 1 : 0;
    const s = String(raw == null ? "" : raw).trim().toLowerCase();
    return s === "true" || s === "1" || s === "是" || s === "yes" || s === "maker" || s === "buy" ? 1 : 0;
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatUtc8(ts) {
    // Shift UTC ms by +8h and format via UTC getters for timezone-independent UTC+8 display
    const d = new Date(ts + 8 * 3600 * 1000);
    return (
      d.getUTCFullYear() +
      "-" +
      pad2(d.getUTCMonth() + 1) +
      "-" +
      pad2(d.getUTCDate()) +
      " " +
      pad2(d.getUTCHours()) +
      ":" +
      pad2(d.getUTCMinutes()) +
      ":" +
      pad2(d.getUTCSeconds())
    );
  }

  function parseTimeCell(raw, isUtcHeader) {
    if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
      const ts = raw.getTime();
      return { ts, timeStr: formatUtc8(ts) };
    }
    // Excel serial date number fallback
    if (typeof raw === "number" && raw > 25000 && raw < 90000) {
      const utcMs = Math.round((raw - 25569) * 86400 * 1000);
      const ts = isUtcHeader ? utcMs : utcMs - 8 * 3600 * 1000;
      return { ts, timeStr: formatUtc8(ts) };
    }
    const s = String(raw == null ? "" : raw).trim();
    if (!s) return null;

    // Match YYYY-MM-DD HH:mm:ss or YYYY/MM/DD HH:mm:ss
    const m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/i);
    if (m) {
      const y = m[1];
      const mo = pad2(Number(m[2]));
      const d = pad2(Number(m[3]));
      const hh = pad2(Number(m[4]));
      const mm = pad2(Number(m[5]));
      const ss = pad2(Number(m[6] || 0));
      const tz = m[7] ? m[7] : isUtcHeader ? "Z" : "+08:00";
      const ts = Date.parse(`${y}-${mo}-${d}T${hh}:${mm}:${ss}${tz}`);
      if (!Number.isNaN(ts)) {
        return { ts, timeStr: formatUtc8(ts) };
      }
    }

    const fallback = Date.parse(s);
    if (!Number.isNaN(fallback)) {
      return { ts: fallback, timeStr: formatUtc8(fallback) };
    }
    return null;
  }

  function maskUid(rawUid) {
    const s = String(rawUid || "").replace(/\D/g, "");
    if (!s) return "";
    if (s.length <= 4) return "UID ••••" + s;
    return "UID ••••••" + s.slice(-4);
  }

  function normalizeSide(raw) {
    const s = String(raw || "").trim().toUpperCase();
    if (s === "BUY" || s === "买入" || s === "做多" || s === "LONG") return "BUY";
    if (s === "SELL" || s === "卖出" || s === "做空" || s === "SHORT") return "SELL";
    return s || "BUY";
  }

  function detectHeaderAndColumns(aoa) {
    let headerRowIdx = -1;
    let colMap = {};
    let isUtcHeader = false;
    let detectedUid = "";
    let detectedPeriod = "";

    const scanLimit = Math.min(35, aoa.length);
    for (let i = 0; i < scanLimit; i++) {
      const row = aoa[i].map((c) => String(c == null ? "" : c).trim());

      // Capture metadata from banner rows above the table (sanitized)
      for (let j = 0; j < row.length - 1; j++) {
        if ((row[j] === "用户 ID" || row[j] === "User ID") && row[j + 1]) {
          detectedUid = maskUid(row[j + 1]);
        }
        if (/周期|Period/i.test(row[j]) && row[j + 1]) {
          detectedPeriod = row[j + 1];
        }
      }

      const timeIdx = row.findIndex(
        (c) =>
          c === "时间" ||
          c === "交易时间" ||
          c === "成交时间" ||
          /^date(\s*\(utc.*\))?$/i.test(c) ||
          /^time(\s*\(utc.*\))?$/i.test(c)
      );
      const symIdx = row.findIndex(
        (c) =>
          c.includes("代币名称") ||
          c.includes("币种名称") ||
          c.includes("币对") ||
          c === "合约" ||
          c === "市场" ||
          /^symbol$/i.test(c) ||
          /^pair$/i.test(c) ||
          /^market$/i.test(c)
      );
      const sideIdx = row.findIndex(
        (c) => c === "方向" || c === "买卖" || /^side$/i.test(c) || /^type$/i.test(c)
      );

      if (timeIdx !== -1 && symIdx !== -1 && sideIdx !== -1) {
        headerRowIdx = i;
        const timeLabel = row[timeIdx];
        if (/utc\s*\)/i.test(timeLabel) && !/utc\+8/i.test(timeLabel)) {
          isUtcHeader = true;
        }
        row.forEach((h, idx) => {
          const low = h.toLowerCase();
          if (h === "用户ID" || h === "用户 ID" || low === "user id" || low === "uid") colMap.uid = idx;
          else if (idx === timeIdx) colMap.time = idx;
          else if (idx === symIdx) colMap.symbol = idx;
          else if (idx === sideIdx) colMap.side = idx;
          else if (h === "价格" || h === "成交均价" || low === "price" || low === "avg price") colMap.price = idx;
          else if (h === "数量" || h === "成交数量" || low === "quantity" || low === "qty" || low === "executed") colMap.qty = idx;
          else if (
            h === "金额" ||
            h === "成交额" ||
            low === "amount" ||
            low === "quote asset" ||
            low === "quote quantity" ||
            low === "total"
          ) {
            colMap.quote = idx;
          } else if (h === "手续费" || low === "fee" || low === "commission") colMap.fee = idx;
          else if (h === "手续费币种" || h === "手续费结算币种" || low === "fee coin" || low === "fee asset" || low === "commission asset") {
            colMap.feeAsset = idx;
          } else if (h === "已实现利润" || h === "已实现盈亏" || low.includes("realized")) colMap.pnl = idx;
          else if (h === "买家" || low === "buyer" || low === "is buyer") colMap.buyer = idx;
          else if (h === "做市商" || h === "挂单/吃单" || low === "maker" || low === "is maker" || low === "role") colMap.maker = idx;
          else if (h === "交易 ID" || h === "交易ID" || low === "trade id" || low === "tradeid") colMap.tradeId = idx;
          else if (h === "订单编号" || h === "订单ID" || h === "委托编号" || low === "order id" || low === "orderid") colMap.orderId = idx;
        });
        break;
      }
    }

    return { headerRowIdx, colMap, isUtcHeader, detectedUid, detectedPeriod };
  }

  function parseRowsFromAoa(aoa, fileName) {
    const { headerRowIdx, colMap, isUtcHeader, detectedUid, detectedPeriod } = detectHeaderAndColumns(aoa);
    if (headerRowIdx < 0) {
      throw new Error(`未在「${fileName}」中识别到币安交易历史表头（需包含 时间/Date、币对/Symbol、方向/Side 列）。`);
    }

    const parsed = [];
    const localSeen = new Set();
    let skipped = 0;

    for (let i = headerRowIdx + 1; i < aoa.length; i++) {
      const r = aoa[i];
      if (!r || !r.length) continue;

      const rawTime = r[colMap.time];
      const rawSym = String(r[colMap.symbol] == null ? "" : r[colMap.symbol]).trim();
      if ((rawTime == null || String(rawTime).trim() === "") && !rawSym) continue;

      const t = parseTimeCell(rawTime, isUtcHeader);
      if (!t || !rawSym) {
        skipped++;
        continue;
      }

      const symbol = rawSym.toUpperCase().replace(/\s+/g, "");
      const side = normalizeSide(r[colMap.side]);
      const price = colMap.price != null ? parseNumberCell(r[colMap.price]) : 0;
      const qty = colMap.qty != null ? parseNumberCell(r[colMap.qty]) : 0;
      let quote = colMap.quote != null ? parseNumberCell(r[colMap.quote]) : 0;
      if (!quote && price && qty) quote = price * qty;

      const feeAssetHint = colMap.feeAsset != null ? String(r[colMap.feeAsset] || "").trim().toUpperCase() : "USDT";
      const feeObj = colMap.fee != null ? parseFeeCell(r[colMap.fee], feeAssetHint) : { fee: 0, asset: feeAssetHint || "USDT" };
      const pnl = colMap.pnl != null ? parseNumberCell(r[colMap.pnl]) : 0;
      const buyer = colMap.buyer != null ? parseBoolCell(r[colMap.buyer]) : side === "BUY" ? 1 : 0;
      const maker = colMap.maker != null ? parseBoolCell(r[colMap.maker]) : 0;

      let tradeId = colMap.tradeId != null ? String(r[colMap.tradeId] == null ? "" : r[colMap.tradeId]).trim() : "";
      const orderId = colMap.orderId != null ? String(r[colMap.orderId] == null ? "" : r[colMap.orderId]).trim() : "";

      // Fallback deterministic key if CSV omitted Trade ID
      if (!tradeId) {
        tradeId = `syn_${t.ts}_${symbol}_${side}_${price}_${qty}_${pnl}_${i}`;
      }

      if (localSeen.has(tradeId)) continue;
      localSeen.add(tradeId);

      parsed.push([
        t.ts,
        t.timeStr,
        symbol,
        side,
        price,
        qty,
        quote,
        feeObj.fee,
        feeObj.asset,
        pnl,
        buyer,
        maker,
        tradeId,
        orderId || tradeId,
      ]);
    }

    if (!parsed.length) {
      throw new Error(`「${fileName}」表头已识别，但未解析出有效成交记录。`);
    }

    sortRows(parsed);

    return {
      rows: parsed,
      skipped,
      meta: {
        fileName,
        uidMasked: detectedUid || "",
        period: detectedPeriod || `${parsed[0][1].slice(0, 10)} to ${parsed[parsed.length - 1][1].slice(0, 10)}`,
        firstTradeAt: parsed[0][1],
        lastTradeAt: parsed[parsed.length - 1][1],
        totalFills: parsed.length,
      },
    };
  }

  function sortRows(rows) {
    rows.sort((a, b) => {
      if (a[0] !== b[0]) return a[0] - b[0];
      const idA = String(a[12] || "");
      const idB = String(b[12] || "");
      if (idA.length !== idB.length) return idA.length - idB.length;
      return idA < idB ? -1 : idA > idB ? 1 : 0;
    });
    return rows;
  }

  function parseJsonBackup(text, fileName) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`「${fileName}」不是有效的 JSON 备份文件。`);
    }
    if (!data || !Array.isArray(data.rows)) {
      throw new Error(`「${fileName}」缺少标准的 rows 交易数据字段。`);
    }
    const valid = data.rows.filter((r) => Array.isArray(r) && r.length >= 13 && typeof r[0] === "number");
    if (!valid.length) {
      throw new Error(`「${fileName}」中未找到有效的成交记录。`);
    }
    sortRows(valid);
    return {
      rows: valid,
      skipped: data.rows.length - valid.length,
      meta: {
        fileName,
        uidMasked: (data.meta && data.meta.uidMasked) || "",
        period: `${valid[0][1].slice(0, 10)} to ${valid[valid.length - 1][1].slice(0, 10)}`,
        firstTradeAt: valid[0][1],
        lastTradeAt: valid[valid.length - 1][1],
        totalFills: valid.length,
      },
    };
  }

  function parseCsvToAoa(text) {
    // Strip UTF-8 BOM if present
    const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\r") {
        if (clean[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (ch === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  async function parseUploadedFile(file) {
    const name = file.name || "binance-history";
    const ext = name.split(".").pop().toLowerCase();

    if (ext === "json") {
      const text = await file.text();
      return parseJsonBackup(text, name);
    }

    if (ext === "csv" || ext === "txt") {
      const text = await file.text();
      const aoa = parseCsvToAoa(text);
      return parseRowsFromAoa(aoa, name);
    }

    if (!global.XLSX) {
      throw new Error("表格解析引擎尚未加载完成，请稍后重试。");
    }

    const buf = await file.arrayBuffer();
    const workbook = global.XLSX.read(buf, { type: "array", raw: false, cellText: true, cellDates: false });

    // Try each sheet until one yields a Binance trade table
    let lastError = null;
    for (const sheetName of workbook.SheetNames) {
      try {
        const sheet = workbook.Sheets[sheetName];
        const aoa = global.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false });
        return parseRowsFromAoa(aoa, name);
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError || new Error(`无法解析「${name}」。`);
  }

  function mergeDatasets(existingRows, incomingRows) {
    const map = new Map();
    for (const r of existingRows) {
      map.set(String(r[12]), r);
    }
    let added = 0;
    let duplicates = 0;
    for (const r of incomingRows) {
      const key = String(r[12]);
      if (map.has(key)) {
        duplicates++;
      } else {
        map.set(key, r);
        added++;
      }
    }
    const merged = Array.from(map.values());
    sortRows(merged);
    return { rows: merged, added, duplicates };
  }

  /* ------------------------------------------------------------------------
     IndexedDB Storage Layer (handles tens of thousands of trades smoothly)
     ------------------------------------------------------------------------ */
  function openDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveDatasetToDb(dataset) {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(dataset, ACTIVE_KEY);
        tx.oncomplete = () => {
          db.close();
          resolve(true);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    } catch (err) {
      console.warn("IndexedDB save skipped:", err);
      return false;
    }
  }

  async function loadDatasetFromDb() {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(ACTIVE_KEY);
        req.onsuccess = () => {
          db.close();
          resolve(req.result || null);
        };
        req.onerror = () => {
          db.close();
          reject(req.error);
        };
      });
    } catch (err) {
      console.warn("IndexedDB load skipped:", err);
      return null;
    }
  }

  async function clearDatasetDb() {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(ACTIVE_KEY);
        tx.oncomplete = () => {
          db.close();
          resolve(true);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    } catch {
      return false;
    }
  }

  global.CoinParser = {
    parseUploadedFile,
    mergeDatasets,
    sortRows,
    saveDatasetToDb,
    loadDatasetFromDb,
    clearDatasetDb,
    formatUtc8,
  };
})(window);
