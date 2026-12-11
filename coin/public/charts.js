/* ==========================================================================
   SUPSTEALER · COIN — White-Mode Institutional ECharts Visualization Suite
   8 interactive charts powered by vendored Apache ECharts.
   Crisp #FFFFFF canvas, hairline gridlines, tabular mono tooltips,
   responsive ResizeObserver, and click-to-filter cross-interactions.
   ========================================================================== */

(function (global) {
  "use strict";

  const C = {
    ink: "#0a0a0b",
    inkMid: "#475569",
    inkMuted: "#94a3b8",
    grid: "rgba(15, 23, 42, 0.065)",
    axisLine: "rgba(15, 23, 42, 0.12)",
    emerald: "#059669",
    emeraldSoft: "rgba(5, 150, 105, 0.14)",
    emeraldFade: "rgba(5, 150, 105, 0.01)",
    rose: "#e11d48",
    roseSoft: "rgba(225, 29, 72, 0.14)",
    roseFade: "rgba(225, 29, 72, 0.01)",
    amber: "#d97706",
    amberSoft: "rgba(217, 119, 6, 0.15)",
    blue: "#2563eb",
    blueSoft: "rgba(37, 99, 235, 0.14)",
    slate: "#64748b",
    slateSoft: "rgba(100, 116, 139, 0.14)",
    surface: "#f8f9fb",
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    sans: '"M PLUS 1", "PingFang SC", "Microsoft YaHei", -apple-system, sans-serif',
  };

  const TOOLTIP_BASE = {
    backgroundColor: "rgba(255, 255, 255, 0.97)",
    borderColor: "rgba(10, 10, 11, 0.11)",
    borderWidth: 1,
    padding: [10, 14],
    textStyle: {
      color: C.ink,
      fontFamily: C.sans,
      fontSize: 12,
    },
    extraCssText:
      "box-shadow: 0 12px 32px rgba(15, 23, 42, 0.09); border-radius: 12px; backdrop-filter: blur(8px);",
  };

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

  function fmtCompact(n) {
    const abs = Math.abs(n);
    if (abs >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (abs >= 1e3) return (n / 1e3).toFixed(1) + "K";
    return Number(n).toFixed(0);
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function pnlColor(v) {
    return v >= 0 ? C.emerald : C.rose;
  }

  function emptyOption(msg) {
    return {
      animation: false,
      title: {
        text: msg || "当前筛选条件下暂无成交数据",
        left: "center",
        top: "middle",
        textStyle: {
          color: C.inkMuted,
          fontSize: 13,
          fontWeight: 500,
          fontFamily: C.sans,
        },
      },
      xAxis: { show: false },
      yAxis: { show: false },
      series: [],
    };
  }

  class ChartSuite {
    constructor(callbacks) {
      this.cb = callbacks || {};
      this.instances = {};
      this.modes = {
        equity: "net", // 'net' | 'compare'
        attribution: "sector", // 'sector' | 'bias'
        symbols: "pnl", // 'pnl' | 'vol' | 'fee'
        dod: "intraday", // 'intraday' | 'radar'
      };
      this._latestDod = null;
      this._ro = null;
      this._resizeTimer = null;
    }

    init() {
      if (!global.echarts) {
        console.error("ECharts failed to load");
        return;
      }

      const ids = [
        ["dod", "chart-dod"],
        ["equity", "chart-equity"],
        ["period", "chart-period"],
        ["attribution", "chart-attribution"],
        ["symbols", "chart-symbols"],
        ["hourly", "chart-hourly"],
        ["calendar", "chart-calendar"],
        ["fees", "chart-fees"],
        ["histogram", "chart-histogram"],
      ];

      for (const [key, domId] of ids) {
        const el = document.getElementById(domId);
        if (!el) continue;
        const chart = global.echarts.init(el, null, { renderer: "canvas" });
        this.instances[key] = chart;
      }

      // Click-to-filter on Symbol chart
      if (this.instances.symbols) {
        this.instances.symbols.on("click", (params) => {
          if (params && params.name && this.cb.onSymbolClick) {
            this.cb.onSymbolClick(params.name);
          }
        });
      }

      // Click-to-filter on Sector Attribution chart
      if (this.instances.attribution) {
        this.instances.attribution.on("click", (params) => {
          if (this.modes.attribution === "sector" && params && params.data && params.data.sectorId && this.cb.onSectorClick) {
            this.cb.onSectorClick(params.data.sectorId);
          }
        });
      }

      // Click on Calendar Day -> jump to that 24H date
      if (this.instances.calendar) {
        this.instances.calendar.on("click", (params) => {
          if (params && Array.isArray(params.value) && params.value[0] && this.cb.onDateClick) {
            this.cb.onDateClick(params.value[0]);
          }
        });
      }

      // Responsive ResizeObserver
      if (typeof ResizeObserver !== "undefined") {
        this._ro = new ResizeObserver(() => {
          clearTimeout(this._resizeTimer);
          this._resizeTimer = setTimeout(() => this.resizeAll(), 60);
        });
        Object.values(this.instances).forEach((inst) => {
          if (inst && inst.getDom) this._ro.observe(inst.getDom());
        });
      } else {
        window.addEventListener("resize", () => this.resizeAll());
      }
    }

    resizeAll() {
      Object.values(this.instances).forEach((inst) => {
        if (inst && !inst.isDisposed()) inst.resize();
      });
    }

    setMode(chartKey, mode, latestAnalysis) {
      this.modes[chartKey] = mode;
      if (chartKey === "dod") {
        if (this._latestDod) this.renderDod(this._latestDod);
        return;
      }
      if (!latestAnalysis) return;
      if (chartKey === "equity") this.renderEquity(latestAnalysis);
      else if (chartKey === "attribution") this.renderAttribution(latestAnalysis);
      else if (chartKey === "symbols") this.renderSymbols(latestAnalysis);
    }

    /* ----------------------------------------------------------------------
       0. Daily vs Previous Day Comparison Chart (Intraday Curve / 6D Radar)
       ---------------------------------------------------------------------- */
    renderDod(briefing) {
      this._latestDod = briefing;
      const chart = this.instances.dod;
      if (!chart) return;
      if (!briefing || !briefing.current) {
        chart.setOption(emptyOption("暂无单日对比数据"), true);
        return;
      }

      const cur = briefing.current;
      const prev = briefing.previous;
      const curColor = cur.net >= 0 ? C.emerald : C.rose;
      const curSoft = cur.net >= 0 ? "rgba(5, 150, 105, 0.13)" : "rgba(225, 29, 72, 0.12)";
      const curFade = cur.net >= 0 ? "rgba(5, 150, 105, 0.01)" : "rgba(225, 29, 72, 0.01)";

      if (this.modes.dod === "radar") {
        const indicators = [
          { name: "胜率表现", max: 100 },
          { name: "挂单效率", max: 100 },
          { name: "克制频率", max: 100 },
          { name: "单笔风控", max: 100 },
          { name: "盈亏比", max: 100 },
          { name: "午夜避险", max: 100 },
        ];
        const curVec = [
          cur.radar.winRate,
          cur.radar.maker,
          cur.radar.restraint,
          cur.radar.riskControl,
          cur.radar.payoff,
          cur.radar.sleepDiscipline,
        ];
        const seriesData = [
          {
            value: curVec,
            name: `当日 (${cur.dateKey.slice(5)})`,
            symbolSize: 5,
            lineStyle: { width: 2.2, color: C.ink },
            itemStyle: { color: C.ink },
            areaStyle: { color: "rgba(10, 10, 11, 0.09)" },
          },
        ];
        if (prev) {
          seriesData.push({
            value: [
              prev.radar.winRate,
              prev.radar.maker,
              prev.radar.restraint,
              prev.radar.riskControl,
              prev.radar.payoff,
              prev.radar.sleepDiscipline,
            ],
            name: `前日 (${prev.dateKey.slice(5)})`,
            symbolSize: 4,
            lineStyle: { width: 1.6, type: "dashed", color: C.slate },
            itemStyle: { color: C.slate },
            areaStyle: { color: "rgba(100, 116, 139, 0.04)" },
          });
        }

        chart.setOption(
          {
            animationDuration: 460,
            tooltip: {
              ...TOOLTIP_BASE,
              trigger: "item",
            },
            legend: {
              top: 0,
              left: "center",
              itemWidth: 12,
              itemHeight: 8,
              textStyle: { color: C.inkMid, fontSize: 11.5, fontFamily: C.sans },
            },
            radar: {
              center: ["50%", "57%"],
              radius: "66%",
              splitNumber: 4,
              indicator: indicators,
              axisName: {
                color: C.inkMid,
                fontSize: 11.5,
                fontWeight: 500,
                fontFamily: C.sans,
              },
              splitLine: { lineStyle: { color: C.grid } },
              splitArea: { areaStyle: { color: ["#ffffff", "#fafbfc"] } },
              axisLine: { lineStyle: { color: C.axisLine } },
            },
            series: [
              {
                type: "radar",
                data: seriesData,
              },
            ],
          },
          true
        );
        return;
      }

      // Default: Intraday 00:00..23:00 Cumulative Net PnL Comparison
      const hrs = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`);
      const series = [
        {
          name: `当日 ${cur.dateKey.slice(5)}`,
          type: "line",
          smooth: 0.22,
          showSymbol: false,
          lineStyle: { width: 2.3, color: curColor },
          itemStyle: { color: curColor },
          areaStyle: {
            color: new global.echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: curSoft },
              { offset: 1, color: curFade },
            ]),
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { type: "dashed", color: "rgba(15,23,42,0.18)", width: 1 },
            label: { show: false },
            data: [{ yAxis: 0 }],
          },
          data: cur.intradayCurve,
        },
      ];

      if (prev) {
        series.push({
          name: `前日 ${prev.dateKey.slice(5)}`,
          type: "line",
          smooth: 0.22,
          showSymbol: false,
          lineStyle: { width: 1.7, type: "dashed", color: C.slate },
          itemStyle: { color: C.slate },
          data: prev.intradayCurve,
        });
      }

      chart.setOption(
        {
          animationDuration: 480,
          tooltip: {
            ...TOOLTIP_BASE,
            trigger: "axis",
            formatter: (params) => {
              if (!params || !params.length) return "";
              const idx = params[0].dataIndex;
              const curVal = cur.intradayCurve[idx];
              const curHrFills = cur.hourBuckets[idx].fills;
              let rowsHtml = `
                <span style="color:${C.inkMid}">当日 ${esc(cur.dateKey.slice(5))}</span>
                <strong style="text-align:right;color:${pnlColor(curVal)}">${fmtSigned(curVal)} USDT (${curHrFills}笔)</strong>
              `;
              if (prev) {
                const prevVal = prev.intradayCurve[idx];
                const prevHrFills = prev.hourBuckets[idx].fills;
                const diff = curVal - prevVal;
                rowsHtml += `
                  <span style="color:${C.inkMid}">前日 ${esc(prev.dateKey.slice(5))}</span>
                  <span style="text-align:right;color:${pnlColor(prevVal)}">${fmtSigned(prevVal)} USDT (${prevHrFills}笔)</span>
                  <span style="color:${C.inkMid}">同期差值</span>
                  <strong style="text-align:right;color:${pnlColor(diff)}">${fmtSigned(diff)} USDT</strong>
                `;
              }
              return `
                <div style="font-family:${C.mono};font-size:11px;color:${C.inkMid};margin-bottom:6px;">
                  截至 ${hrs[idx]} 累计净盈亏 (UTC+8)
                </div>
                <div style="display:grid;grid-template-columns:auto auto;gap:4px 16px;font-family:${C.mono};font-size:12px;">
                  ${rowsHtml}
                </div>
              `;
            },
          },
          legend: {
            top: 0,
            left: "center",
            itemWidth: 14,
            itemHeight: 3,
            textStyle: { color: C.inkMid, fontSize: 11.5, fontFamily: C.sans },
          },
          grid: { left: 50, right: 18, top: 38, bottom: 26 },
          xAxis: {
            type: "category",
            data: hrs.map((h) => h.slice(0, 2)),
            boundaryGap: false,
            axisLine: { lineStyle: { color: C.axisLine } },
            axisTick: { show: false },
            axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10.5 },
          },
          yAxis: {
            type: "value",
            name: "USDT",
            nameTextStyle: { color: C.inkMuted, fontSize: 10, fontFamily: C.mono },
            splitLine: { lineStyle: { color: C.grid } },
            axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10.5 },
          },
          series,
        },
        true
      );
    }

    renderAll(analysis) {
      this.renderEquity(analysis);
      this.renderPeriod(analysis);
      this.renderAttribution(analysis);
      this.renderSymbols(analysis);
      this.renderHourly(analysis);
      this.renderCalendar(analysis);
      this.renderFees(analysis);
      this.renderHistogram(analysis);
    }

    /* ----------------------------------------------------------------------
       1. Cumulative Equity Curve + Underwater Drawdown (Dual Synchronized Grid)
       ---------------------------------------------------------------------- */
    renderEquity(data) {
      const chart = this.instances.equity;
      if (!chart) return;
      const pts = data.equityPoints;
      if (!pts.length) {
        chart.setOption(emptyOption(), true);
        return;
      }

      const mode = this.modes.equity;
      const labels = pts.map((p) => (data.timeframe === "24h" ? p.timeStr.slice(11, 16) : p.timeStr.slice(5, 16)));
      const netSeries = pts.map((p) => p.cumNet);
      const grossSeries = pts.map((p) => p.cumGross);
      const ddSeries = pts.map((p) => p.drawdown);
      const finalNet = netSeries[netSeries.length - 1];
      const isPos = finalNet >= 0;
      const mainColor = mode === "compare" ? C.ink : isPos ? C.emerald : C.rose;
      const areaTop = mode === "compare" ? "rgba(10,10,11,0.08)" : isPos ? C.emeraldSoft : C.roseSoft;
      const areaBottom = mode === "compare" ? "rgba(10,10,11,0.0)" : isPos ? C.emeraldFade : C.roseFade;

      const series = [
        {
          name: "净盈亏累计 (含手续费)",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: netSeries,
          smooth: 0.16,
          showSymbol: pts.length <= 24,
          symbolSize: 5,
          lineStyle: { width: 2.2, color: mainColor },
          itemStyle: { color: mainColor },
          areaStyle: {
            color: new global.echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: areaTop },
              { offset: 1, color: areaBottom },
            ]),
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { type: "dashed", color: "rgba(15,23,42,0.20)", width: 1 },
            label: { show: false },
            data: [{ yAxis: 0 }],
          },
        },
      ];

      if (mode === "compare") {
        series.push({
          name: "毛盈亏累计 (未扣费)",
          type: "line",
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: grossSeries,
          smooth: 0.16,
          showSymbol: false,
          lineStyle: { width: 1.8, type: "dashed", color: C.amber },
          itemStyle: { color: C.amber },
        });
      }

      series.push({
        name: "水下回撤",
        type: "line",
        xAxisIndex: 1,
        yAxisIndex: 1,
        data: ddSeries,
        smooth: 0.12,
        showSymbol: false,
        lineStyle: { width: 1.2, color: "rgba(225, 29, 72, 0.72)" },
        itemStyle: { color: C.rose },
        areaStyle: {
          color: new global.echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: "rgba(225, 29, 72, 0.04)" },
            { offset: 1, color: "rgba(225, 29, 72, 0.20)" },
          ]),
        },
      });

      const option = {
        animationDuration: 520,
        animationEasing: "cubicOut",
        axisPointer: {
          link: [{ xAxisIndex: "all" }],
          lineStyle: { color: "rgba(10,10,11,0.22)", width: 1, type: "dashed" },
        },
        tooltip: {
          ...TOOLTIP_BASE,
          trigger: "axis",
          formatter: (params) => {
            if (!params || !params.length) return "";
            const idx = params[0].dataIndex;
            const pt = pts[idx];
            if (!pt) return "";
            return `
              <div style="font-family:${C.mono};font-size:11px;color:${C.inkMid};margin-bottom:6px;">
                ${esc(pt.timeStr)} · <strong style="color:${C.ink}">${esc(pt.symbol)}</strong>
              </div>
              <div style="display:grid;grid-template-columns:auto auto;gap:4px 16px;font-family:${C.mono};font-size:12px;">
                <span style="color:${C.inkMid}">净盈亏累计</span>
                <strong style="text-align:right;color:${pnlColor(pt.cumNet)}">${fmtSigned(pt.cumNet)} USDT</strong>
                <span style="color:${C.inkMid}">毛盈亏累计</span>
                <span style="text-align:right;color:${pnlColor(pt.cumGross)}">${fmtSigned(pt.cumGross)} USDT</span>
                <span style="color:${C.inkMid}">累计手续费</span>
                <span style="text-align:right;color:${C.amber}">-${fmtNum(pt.cumFee)} USDT</span>
                <span style="color:${C.inkMid}">当前回撤</span>
                <span style="text-align:right;color:${C.rose}">${fmtSigned(pt.drawdown)} USDT</span>
              </div>
            `;
          },
        },
        legend: {
          show: mode === "compare",
          top: 0,
          right: 8,
          icon: "roundRect",
          itemWidth: 12,
          itemHeight: 3,
          textStyle: { color: C.inkMid, fontSize: 11.5, fontFamily: C.sans },
        },
        grid: [
          { left: 62, right: 20, top: mode === "compare" ? 30 : 16, height: "58%" },
          { left: 62, right: 20, top: "74%", height: "16%" },
        ],
        xAxis: [
          {
            type: "category",
            gridIndex: 0,
            data: labels,
            boundaryGap: false,
            axisLine: { lineStyle: { color: C.axisLine } },
            axisTick: { show: false },
            axisLabel: { show: false },
          },
          {
            type: "category",
            gridIndex: 1,
            data: labels,
            boundaryGap: false,
            axisLine: { lineStyle: { color: C.axisLine } },
            axisTick: { show: false },
            axisLabel: {
              color: C.inkMuted,
              fontFamily: C.mono,
              fontSize: 10.5,
              margin: 8,
              hideOverlap: true,
            },
          },
        ],
        yAxis: [
          {
            type: "value",
            gridIndex: 0,
            scale: true,
            splitNumber: 4,
            splitLine: { lineStyle: { color: C.grid } },
            axisLabel: {
              color: C.inkMuted,
              fontFamily: C.mono,
              fontSize: 11,
              formatter: (v) => (v > 0 ? "+" : "") + fmtNum(v, 0),
            },
          },
          {
            type: "value",
            gridIndex: 1,
            max: 0,
            splitNumber: 2,
            splitLine: { lineStyle: { color: C.grid } },
            axisLabel: {
              color: C.inkMuted,
              fontFamily: C.mono,
              fontSize: 10,
              formatter: (v) => (v === 0 ? "0" : fmtNum(v, 0)),
            },
          },
        ],
        dataZoom: [
          { type: "inside", xAxisIndex: [0, 1], filterMode: "none" },
        ],
        series,
      };

      chart.setOption(option, true);
    }

    /* ----------------------------------------------------------------------
       2. Period PnL Bars + Volume Overlay (Hourly / Daily / Weekly)
       ---------------------------------------------------------------------- */
    renderPeriod(data) {
      const chart = this.instances.period;
      if (!chart) return;
      const buckets = data.periodBuckets;
      if (!buckets.length) {
        chart.setOption(emptyOption(), true);
        return;
      }

      const xLabels = buckets.map((b) => b.shortLabel);
      const netData = buckets.map((b) => ({
        value: Number(b.net.toFixed(2)),
        itemStyle: {
          color: b.net >= 0 ? C.emerald : C.rose,
          borderRadius: b.net >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4],
        },
      }));
      const volData = buckets.map((b) => Number(b.vol.toFixed(2)));

      chart.setOption(
        {
          animationDuration: 480,
          tooltip: {
            ...TOOLTIP_BASE,
            trigger: "axis",
            axisPointer: { type: "shadow", shadowStyle: { color: "rgba(15,23,42,0.035)" } },
            formatter: (params) => {
              if (!params || !params.length) return "";
              const b = buckets[params[0].dataIndex];
              if (!b) return "";
              return `
                <div style="font-family:${C.mono};font-size:11px;color:${C.inkMid};margin-bottom:6px;">
                  ${esc(b.fullLabel)} · ${b.fills} 笔成交
                </div>
                <div style="display:grid;grid-template-columns:auto auto;gap:4px 16px;font-family:${C.mono};font-size:12px;">
                  <span style="color:${C.inkMid}">净盈亏</span>
                  <strong style="text-align:right;color:${pnlColor(b.net)}">${fmtSigned(b.net)} USDT</strong>
                  <span style="color:${C.inkMid}">毛盈亏</span>
                  <span style="text-align:right;color:${pnlColor(b.gross)}">${fmtSigned(b.gross)} USDT</span>
                  <span style="color:${C.inkMid}">手续费</span>
                  <span style="text-align:right;color:${C.amber}">-${fmtNum(b.fee)} USDT</span>
                  <span style="color:${C.inkMid}">成交额</span>
                  <span style="text-align:right;color:${C.ink}">${fmtNum(b.vol, 0)} USDT</span>
                </div>
              `;
            },
          },
          legend: {
            top: 0,
            left: "center",
            itemWidth: 10,
            itemHeight: 8,
            textStyle: { color: C.inkMid, fontSize: 11.5, fontFamily: C.sans },
          },
          grid: { left: 54, right: 58, top: 44, bottom: 28 },
          xAxis: {
            type: "category",
            data: xLabels,
            axisLine: { lineStyle: { color: C.axisLine } },
            axisTick: { show: false },
            axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10.5, hideOverlap: true },
          },
          yAxis: [
            {
              type: "value",
              name: "USDT",
              nameTextStyle: { color: C.inkMuted, fontSize: 10, fontFamily: C.mono, padding: [0, 26, 0, 0] },
              splitLine: { lineStyle: { color: C.grid } },
              axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10.5 },
            },
            {
              type: "value",
              name: "成交额",
              nameTextStyle: { color: C.inkMuted, fontSize: 10, fontFamily: C.sans },
              splitLine: { show: false },
              axisLabel: {
                color: C.inkMuted,
                fontFamily: C.mono,
                fontSize: 10,
                formatter: (v) => fmtCompact(v),
              },
            },
          ],
          series: [
            {
              name: "净盈亏",
              type: "bar",
              yAxisIndex: 0,
              barMaxWidth: 26,
              itemStyle: { color: C.emerald },
              data: netData,
            },
            {
              name: "成交额",
              type: "line",
              yAxisIndex: 1,
              smooth: 0.3,
              symbol: "circle",
              symbolSize: 5,
              lineStyle: { width: 1.6, color: C.slate },
              itemStyle: { color: C.ink, borderColor: "#fff", borderWidth: 1.5 },
              areaStyle: { color: "rgba(100,116,139,0.06)" },
              data: volData,
            },
          ],
        },
        true
      );
    }

    /* ----------------------------------------------------------------------
       3. Sector & Long/Short Attribution Chart
       ---------------------------------------------------------------------- */
    renderAttribution(data) {
      const chart = this.instances.attribution;
      if (!chart) return;
      if (!data.rows.length) {
        chart.setOption(emptyOption(), true);
        return;
      }

      if (this.modes.attribution === "sector") {
        const list = data.sectors.slice().sort((a, b) => b.net - a.net);
        chart.setOption(
          {
            animationDuration: 450,
            tooltip: {
              ...TOOLTIP_BASE,
              trigger: "axis",
              axisPointer: { type: "shadow", shadowStyle: { color: "rgba(15,23,42,0.035)" } },
              formatter: (params) => {
                const s = list[params[0].dataIndex];
                if (!s) return "";
                return `
                  <div style="font-weight:600;margin-bottom:6px;">${esc(s.label)} (${s.symbolCount} 个币种)</div>
                  <div style="display:grid;grid-template-columns:auto auto;gap:4px 16px;font-family:${C.mono};font-size:12px;">
                    <span style="color:${C.inkMid}">净盈亏</span>
                    <strong style="text-align:right;color:${pnlColor(s.net)}">${fmtSigned(s.net)} USDT</strong>
                    <span style="color:${C.inkMid}">毛盈亏</span>
                    <span style="text-align:right;color:${pnlColor(s.gross)}">${fmtSigned(s.gross)} USDT</span>
                    <span style="color:${C.inkMid}">手续费</span>
                    <span style="text-align:right;color:${C.amber}">-${fmtNum(s.fee)} USDT</span>
                    <span style="color:${C.inkMid}">成交额</span>
                    <span style="text-align:right;color:${C.ink}">${fmtNum(s.vol, 0)} USDT</span>
                  </div>
                  <div style="margin-top:6px;font-size:11px;color:${C.inkMuted}">点击柱状图按该板块筛选</div>
                `;
              },
            },
            grid: { left: 118, right: 64, top: 24, bottom: 26 },
            xAxis: {
              type: "value",
              min: (v) => (v.min < 0 ? Math.floor(v.min * 1.28) : 0),
              max: (v) => (v.max > 0 ? Math.ceil(v.max * 1.28) : 0),
              splitLine: { lineStyle: { color: C.grid } },
              axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10.5 },
            },
            yAxis: {
              type: "category",
              inverse: true,
              data: list.map((s) => s.label),
              axisLine: { onZero: false, lineStyle: { color: C.axisLine } },
              axisTick: { show: false },
              axisLabel: { color: C.ink, fontSize: 12, fontWeight: 500, fontFamily: C.sans, margin: 10 },
            },
            series: [
              {
                name: "板块净盈亏",
                type: "bar",
                barWidth: 26,
                cursor: "pointer",
                data: list.map((s) => ({
                  value: Number(s.net.toFixed(2)),
                  sectorId: s.id,
                  itemStyle: {
                    color: s.net >= 0 ? C.emerald : C.rose,
                    borderRadius: s.net >= 0 ? [0, 6, 6, 0] : [6, 0, 0, 6],
                    opacity: data.selectedSector && data.selectedSector !== s.id ? 0.32 : 1,
                  },
                })),
                label: {
                  show: true,
                  position: "outside",
                  fontFamily: C.mono,
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: C.ink,
                  formatter: (p) => fmtSigned(p.value, 1),
                },
              },
            ],
          },
          true
        );
      } else {
        // Long vs Short Closing Performance
        const bias = data.bias;
        chart.setOption(
          {
            animationDuration: 450,
            tooltip: {
              ...TOOLTIP_BASE,
              trigger: "axis",
              axisPointer: { type: "shadow", shadowStyle: { color: "rgba(15,23,42,0.035)" } },
              formatter: (params) => {
                const b = bias[params[0].dataIndex];
                if (!b) return "";
                const wr = b.orders > 0 ? ((b.wins / b.orders) * 100).toFixed(1) : "0.0";
                return `
                  <div style="font-weight:600;margin-bottom:6px;">${esc(b.label)}</div>
                  <div style="display:grid;grid-template-columns:auto auto;gap:4px 16px;font-family:${C.mono};font-size:12px;">
                    <span style="color:${C.inkMid}">净盈亏</span>
                    <strong style="text-align:right;color:${pnlColor(b.net)}">${fmtSigned(b.net)} USDT</strong>
                    <span style="color:${C.inkMid}">平仓订单</span>
                    <span style="text-align:right;">${b.orders} 笔 (胜 ${b.wins})</span>
                    <span style="color:${C.inkMid}">平仓胜率</span>
                    <span style="text-align:right;color:${C.ink}">${wr}%</span>
                    <span style="color:${C.inkMid}">手续费</span>
                    <span style="text-align:right;color:${C.amber}">-${fmtNum(b.fee)} USDT</span>
                  </div>
                `;
              },
            },
            grid: { left: 56, right: 56, top: 44, bottom: 32 },
            xAxis: {
              type: "category",
              data: bias.map((b) => b.label),
              axisLine: { onZero: false, lineStyle: { color: C.axisLine } },
              axisTick: { show: false },
              axisLabel: { color: C.ink, fontSize: 12, fontWeight: 500, fontFamily: C.sans },
            },
            yAxis: [
              {
                type: "value",
                name: "净盈亏",
                min: (v) => (v.min < 0 ? Math.floor(v.min * 1.2) : 0),
                max: (v) => (v.max > 0 ? Math.ceil(v.max * 1.25) : 0),
                nameTextStyle: { color: C.inkMuted, fontSize: 10.5 },
                splitLine: { lineStyle: { color: C.grid } },
                axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10.5 },
              },
              {
                type: "value",
                name: "胜率%",
                min: 0,
                max: 100,
                nameTextStyle: { color: C.inkMuted, fontSize: 10.5 },
                splitLine: { show: false },
                axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10.5, formatter: "{value}%" },
              },
            ],
            series: [
              {
                name: "净盈亏 (USDT)",
                type: "bar",
                barWidth: 38,
                yAxisIndex: 0,
                data: bias.map((b) => ({
                  value: Number(b.net.toFixed(2)),
                  itemStyle: {
                    color: b.net >= 0 ? C.emerald : C.rose,
                    borderRadius: b.net >= 0 ? [6, 6, 0, 0] : [0, 0, 6, 6],
                  },
                  label: {
                    show: true,
                    position: b.net >= 0 ? "top" : "bottom",
                    distance: 6,
                    fontFamily: C.mono,
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: b.net >= 0 ? C.emerald : C.rose,
                    formatter: () => fmtSigned(b.net, 1),
                  },
                })),
              },
              {
                name: "平仓胜率 (%)",
                type: "scatter",
                yAxisIndex: 1,
                z: 10,
                symbolSize: 11,
                itemStyle: { color: C.ink, borderColor: "#ffffff", borderWidth: 2 },
                data: bias.map((b) => (b.orders > 0 ? Number(((b.wins / b.orders) * 100).toFixed(1)) : 0)),
                label: {
                  show: true,
                  position: "top",
                  distance: 8,
                  fontFamily: C.mono,
                  fontSize: 11,
                  fontWeight: 600,
                  color: C.ink,
                  backgroundColor: "rgba(255,255,255,0.94)",
                  borderColor: "rgba(10,10,11,0.16)",
                  borderWidth: 1,
                  borderRadius: 6,
                  padding: [3, 7],
                  formatter: "胜率 {c}%",
                },
              },
            ],
          },
          true
        );
      }
    }

    /* ----------------------------------------------------------------------
       4. Symbol PnL Diverging Horizontal Ranking (Click-to-Filter)
       ---------------------------------------------------------------------- */
    renderSymbols(data) {
      const chart = this.instances.symbols;
      if (!chart) return;
      if (!data.symbols.length) {
        chart.setOption(emptyOption(), true);
        return;
      }

      const mode = this.modes.symbols;
      let list = [];
      if (mode === "pnl") {
        const winners = data.symbols.filter((s) => s.net > 0).slice(0, 8);
        const losers = data.symbols
          .filter((s) => s.net <= 0)
          .slice(-8)
          .reverse();
        list = [...winners, ...losers.reverse()];
        // Keep sorted strictly descending by net PnL
        list.sort((a, b) => b.net - a.net);
      } else if (mode === "vol") {
        list = data.symbols
          .slice()
          .sort((a, b) => b.vol - a.vol)
          .slice(0, 14);
      } else {
        list = data.symbols
          .slice()
          .sort((a, b) => b.fee - a.fee)
          .slice(0, 14);
      }

      chart.setOption(
        {
          animationDuration: 480,
          tooltip: {
            ...TOOLTIP_BASE,
            trigger: "axis",
            axisPointer: { type: "shadow", shadowStyle: { color: "rgba(15,23,42,0.035)" } },
            formatter: (params) => {
              const s = list[params[0].dataIndex];
              if (!s) return "";
              const wr = s.closingOrders > 0 ? ((s.wins / s.closingOrders) * 100).toFixed(1) + "%" : "—";
              return `
                <div style="font-weight:700;margin-bottom:5px;">
                  ${esc(s.symbol)} <span style="font-weight:400;color:${C.inkMuted};font-size:11px;">· ${esc(s.sector.label)}</span>
                </div>
                <div style="display:grid;grid-template-columns:auto auto;gap:4px 16px;font-family:${C.mono};font-size:12px;">
                  <span style="color:${C.inkMid}">净盈亏</span>
                  <strong style="text-align:right;color:${pnlColor(s.net)}">${fmtSigned(s.net)} USDT</strong>
                  <span style="color:${C.inkMid}">毛盈亏</span>
                  <span style="text-align:right;color:${pnlColor(s.gross)}">${fmtSigned(s.gross)} USDT</span>
                  <span style="color:${C.inkMid}">手续费</span>
                  <span style="text-align:right;color:${C.amber}">-${fmtNum(s.fee)} USDT</span>
                  <span style="color:${C.inkMid}">成交额</span>
                  <span style="text-align:right;">${fmtNum(s.vol, 0)} USDT</span>
                  <span style="color:${C.inkMid}">平仓胜率</span>
                  <span style="text-align:right;">${wr} (${s.closingOrders} 笔)</span>
                </div>
                <div style="margin-top:6px;font-size:11px;color:${C.inkMuted}">点击柱状图联动筛选该币种</div>
              `;
            },
          },
          grid: { left: 108, right: 62, top: 14, bottom: 24 },
          xAxis: {
            type: "value",
            min: (v) => (v.min < 0 ? Math.floor(v.min * 1.28) : 0),
            max: (v) => (v.max > 0 ? Math.ceil(v.max * 1.24) : 0),
            splitLine: { lineStyle: { color: C.grid } },
            axisLabel: {
              color: C.inkMuted,
              fontFamily: C.mono,
              fontSize: 10.5,
              formatter: (v) => (mode === "vol" ? fmtCompact(v) : fmtNum(v, 0)),
            },
          },
          yAxis: {
            type: "category",
            inverse: true,
            data: list.map((s) => s.symbol),
            axisLine: { onZero: false, lineStyle: { color: C.axisLine } },
            axisTick: { show: false },
            axisLabel: {
              color: C.ink,
              fontFamily: C.mono,
              fontSize: 11,
              fontWeight: 500,
              margin: 10,
            },
          },
          series: [
            {
              type: "bar",
              barMaxWidth: 16,
              cursor: "pointer",
              data: list.map((s) => {
                const val =
                  mode === "pnl"
                    ? Number(s.net.toFixed(2))
                    : mode === "vol"
                    ? Number(s.vol.toFixed(0))
                    : Number(s.fee.toFixed(2));
                const col =
                  mode === "pnl"
                    ? s.net >= 0
                      ? C.emerald
                      : C.rose
                    : mode === "vol"
                    ? C.ink
                    : C.amber;
                return {
                  value: val,
                  itemStyle: {
                    color: col,
                    borderRadius: val >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4],
                  },
                };
              }),
              label: {
                show: true,
                position: "outside",
                fontFamily: C.mono,
                fontSize: 10.5,
                color: C.inkMid,
                formatter: (p) =>
                  mode === "pnl" ? fmtSigned(p.value, 1) : mode === "vol" ? fmtCompact(p.value) : fmtNum(p.value, 1),
              },
            },
          ],
        },
        true
      );
    }

    /* ----------------------------------------------------------------------
       5. 24-Hour Intraday Performance Profile (00:00 - 23:00 UTC+8)
       ---------------------------------------------------------------------- */
    renderHourly(data) {
      const chart = this.instances.hourly;
      if (!chart) return;
      if (!data.rows.length) {
        chart.setOption(emptyOption(), true);
        return;
      }

      const hrs = data.hourly;
      chart.setOption(
        {
          animationDuration: 480,
          tooltip: {
            ...TOOLTIP_BASE,
            trigger: "axis",
            axisPointer: { type: "shadow", shadowStyle: { color: "rgba(15,23,42,0.035)" } },
            formatter: (params) => {
              const h = hrs[params[0].dataIndex];
              if (!h) return "";
              const wr = h.closingOrders > 0 ? ((h.wins / h.closingOrders) * 100).toFixed(1) + "%" : "—";
              return `
                <div style="font-family:${C.mono};font-weight:700;margin-bottom:5px;">
                  ${h.label} ~ ${String(h.hour).padStart(2, "0")}:59 (UTC+8)
                </div>
                <div style="display:grid;grid-template-columns:auto auto;gap:4px 16px;font-family:${C.mono};font-size:12px;">
                  <span style="color:${C.inkMid}">时段净盈亏</span>
                  <strong style="text-align:right;color:${pnlColor(h.net)}">${fmtSigned(h.net)} USDT</strong>
                  <span style="color:${C.inkMid}">手续费</span>
                  <span style="text-align:right;color:${C.amber}">-${fmtNum(h.fee)} USDT</span>
                  <span style="color:${C.inkMid}">平仓笔数</span>
                  <span style="text-align:right;">${h.closingOrders} 笔 (胜率 ${wr})</span>
                  <span style="color:${C.inkMid}">成交笔数</span>
                  <span style="text-align:right;">${h.fills} 笔</span>
                </div>
              `;
            },
          },
          legend: {
            top: 0,
            left: "center",
            itemWidth: 10,
            itemHeight: 8,
            textStyle: { color: C.inkMid, fontSize: 11.5, fontFamily: C.sans },
          },
          grid: { left: 50, right: 48, top: 44, bottom: 26 },
          xAxis: {
            type: "category",
            data: hrs.map((h) => String(h.hour).padStart(2, "0")),
            axisLine: { lineStyle: { color: C.axisLine } },
            axisTick: { show: false },
            axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10.5 },
          },
          yAxis: [
            {
              type: "value",
              name: "USDT",
              nameTextStyle: { color: C.inkMuted, fontSize: 10, fontFamily: C.mono },
              splitLine: { lineStyle: { color: C.grid } },
              axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10.5 },
            },
            {
              type: "value",
              name: "平仓数",
              nameTextStyle: { color: C.inkMuted, fontSize: 10 },
              splitLine: { show: false },
              axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10 },
            },
          ],
          series: [
            {
              name: "净盈亏",
              type: "bar",
              yAxisIndex: 0,
              barMaxWidth: 16,
              itemStyle: { color: C.emerald },
              data: hrs.map((h) => ({
                value: Number(h.net.toFixed(2)),
                itemStyle: {
                  color: h.net >= 0 ? C.emerald : C.rose,
                  borderRadius: h.net >= 0 ? [3, 3, 0, 0] : [0, 0, 3, 3],
                },
              })),
            },
            {
              name: "平仓笔数",
              type: "line",
              yAxisIndex: 1,
              smooth: 0.35,
              symbolSize: 4,
              lineStyle: { width: 1.6, color: C.ink },
              itemStyle: { color: C.ink },
              data: hrs.map((h) => h.closingOrders),
            },
          ],
        },
        true
      );
    }

    /* ----------------------------------------------------------------------
       6. Daily PnL Calendar Heatmap (Click any day to jump to 24H)
       ---------------------------------------------------------------------- */
    renderCalendar(data) {
      const chart = this.instances.calendar;
      if (!chart) return;
      const days = data.dailySeries;
      if (!days.length) {
        chart.setOption(emptyOption(), true);
        return;
      }

      const firstDate = days[0].date;
      const lastDate = days[days.length - 1].date;
      // Ensure calendar spans at least ~60 days so cells never look overstretched
      const startMs = Date.parse(firstDate + "T00:00:00Z");
      const endMs = Date.parse(lastDate + "T00:00:00Z");
      const spanDays = Math.round((endMs - startMs) / 86400000);
      let rangeStart = firstDate;
      if (spanDays < 45) {
        const pad = new Date(endMs - 60 * 86400000);
        rangeStart = pad.toISOString().slice(0, 10);
      }

      const dayLookup = new Map(days.map((d) => [d.date, d]));
      const values = days.map((d) => [d.date, Number(d.net.toFixed(2))]);
      const absVals = days.map((d) => Math.abs(d.net)).sort((a, b) => a - b);
      // 90th percentile cap keeps normal days visually expressive without one outlier washing out colors
      const p90 = absVals[Math.floor(absVals.length * 0.9)] || 50;
      const cap = Math.max(15, Math.ceil(p90 / 10) * 10);

      chart.setOption(
        {
          animationDuration: 420,
          tooltip: {
            ...TOOLTIP_BASE,
            formatter: (params) => {
              const dk = params.value && params.value[0];
              const d = dayLookup.get(dk);
              if (!d) return `<div style="font-family:${C.mono}">${esc(dk)} · 无交易</div>`;
              const wr = d.closingOrders > 0 ? ((d.wins / d.closingOrders) * 100).toFixed(1) + "%" : "—";
              return `
                <div style="font-family:${C.mono};font-weight:700;margin-bottom:5px;">${esc(d.date)}</div>
                <div style="display:grid;grid-template-columns:auto auto;gap:4px 16px;font-family:${C.mono};font-size:12px;">
                  <span style="color:${C.inkMid}">当日净盈亏</span>
                  <strong style="text-align:right;color:${pnlColor(d.net)}">${fmtSigned(d.net)} USDT</strong>
                  <span style="color:${C.inkMid}">当日毛盈亏</span>
                  <span style="text-align:right;color:${pnlColor(d.gross)}">${fmtSigned(d.gross)} USDT</span>
                  <span style="color:${C.inkMid}">当日手续费</span>
                  <span style="text-align:right;color:${C.amber}">-${fmtNum(d.fee)} USDT</span>
                  <span style="color:${C.inkMid}">成交额</span>
                  <span style="text-align:right;">${fmtNum(d.vol, 0)} USDT</span>
                  <span style="color:${C.inkMid}">平仓胜率</span>
                  <span style="text-align:right;">${wr} (${d.closingOrders} 笔)</span>
                </div>
                <div style="margin-top:6px;font-size:11px;color:${C.inkMuted}">点击日期切换至该日 24 小时视图</div>
              `;
            },
          },
          visualMap: {
            type: "continuous",
            min: -cap,
            max: cap,
            calculable: false,
            orient: "horizontal",
            right: 12,
            top: 2,
            itemWidth: 10,
            itemHeight: 110,
            text: ["盈利 +", "亏损 -"],
            textStyle: { color: C.inkMuted, fontSize: 11, fontFamily: C.sans },
            inRange: {
              color: ["#be123c", "#f43f5e", "#fda4af", "#f1f5f9", "#86efac", "#10b981", "#047857"],
            },
          },
          calendar: {
            top: 66,
            left: 44,
            right: 20,
            bottom: 12,
            cellSize: ["auto", 20],
            range: [rangeStart, lastDate],
            splitLine: { show: true, lineStyle: { color: "rgba(15,23,42,0.12)", width: 1 } },
            itemStyle: {
              color: "#f8fafc",
              borderColor: "#ffffff",
              borderWidth: 3,
              borderRadius: 4,
            },
            yearLabel: { show: false },
            monthLabel: {
              nameMap: "ZH",
              color: C.inkMid,
              fontSize: 11.5,
              fontWeight: 600,
              fontFamily: C.sans,
              margin: 10,
            },
            dayLabel: {
              firstDay: 1,
              nameMap: ["日", "一", "二", "三", "四", "五", "六"],
              color: C.inkMuted,
              fontSize: 10.5,
              fontFamily: C.sans,
            },
          },
          series: [
            {
              type: "heatmap",
              coordinateSystem: "calendar",
              cursor: "pointer",
              data: values,
              emphasis: {
                itemStyle: {
                  borderColor: C.ink,
                  borderWidth: 1.5,
                },
              },
            },
          ],
        },
        true
      );
    }

    /* ----------------------------------------------------------------------
       7. Fee Friction & Maker/Taker Structure Chart
       ---------------------------------------------------------------------- */
    renderFees(data) {
      const chart = this.instances.fees;
      if (!chart) return;
      const pts = data.equityPoints;
      if (!pts.length) {
        chart.setOption(emptyOption(), true);
        return;
      }

      const labels = pts.map((p) => (data.timeframe === "24h" ? p.timeStr.slice(11, 16) : p.timeStr.slice(5, 10)));
      const feeSeries = pts.map((p) => p.cumFee);
      const { makerFills, takerFills, makerVolume, takerVolume, makerFees, takerFees } = data.kpi;

      chart.setOption(
        {
          animationDuration: 480,
          tooltip: {
            ...TOOLTIP_BASE,
            trigger: "item",
          },
          grid: { left: 52, right: "38%", top: 30, bottom: 26 },
          xAxis: {
            type: "category",
            data: labels,
            boundaryGap: false,
            axisLine: { lineStyle: { color: C.axisLine } },
            axisTick: { show: false },
            axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10, hideOverlap: true },
          },
          yAxis: {
            type: "value",
            name: "累计费用",
            nameTextStyle: { color: C.inkMuted, fontSize: 10, fontFamily: C.sans },
            splitLine: { lineStyle: { color: C.grid } },
            axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10.5 },
          },
          series: [
            {
              name: "累计手续费 (USDT)",
              type: "line",
              smooth: 0.2,
              showSymbol: false,
              lineStyle: { width: 2, color: C.amber },
              itemStyle: { color: C.amber },
              areaStyle: {
                color: new global.echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: "rgba(217,119,6,0.20)" },
                  { offset: 1, color: "rgba(217,119,6,0.01)" },
                ]),
              },
              data: feeSeries,
              tooltip: {
                trigger: "item",
                formatter: (p) =>
                  `<div style="font-family:${C.mono};font-size:12px;">累计手续费: <strong style="color:${C.amber}">${fmtNum(p.value)} USDT</strong></div>`,
              },
            },
            {
              name: "挂单 / 吃单结构",
              type: "pie",
              radius: ["48%", "70%"],
              center: ["81%", "52%"],
              avoidLabelOverlap: true,
              itemStyle: { borderColor: "#ffffff", borderWidth: 2, borderRadius: 4 },
              label: {
                show: true,
                position: "center",
                formatter: () => `{val|${data.kpi.makerRatio.toFixed(1)}%}\n{lbl|Maker 占比}`,
                rich: {
                  val: {
                    fontSize: 16,
                    fontWeight: 700,
                    fontFamily: C.mono,
                    color: C.ink,
                    lineHeight: 22,
                  },
                  lbl: {
                    fontSize: 10.5,
                    color: C.inkMuted,
                    fontFamily: C.sans,
                  },
                },
              },
              labelLine: { show: false },
              tooltip: {
                formatter: (p) => {
                  const isMaker = p.name === "Maker 挂单";
                  const vol = isMaker ? makerVolume : takerVolume;
                  const fee = isMaker ? makerFees : takerFees;
                  return `
                    <div style="font-weight:700;margin-bottom:4px;">${esc(p.name)} (${p.percent}%)</div>
                    <div style="font-family:${C.mono};font-size:12px;">
                      成交笔数: ${p.value} 笔<br/>
                      成交金额: ${fmtNum(vol, 0)} USDT<br/>
                      产生手续费: <span style="color:${C.amber}">${fmtNum(fee)} USDT</span>
                    </div>
                  `;
                },
              },
              data: [
                { value: makerFills, name: "Maker 挂单", itemStyle: { color: C.emerald } },
                { value: takerFills, name: "Taker 吃单", itemStyle: { color: C.ink } },
              ],
            },
          ],
        },
        true
      );
    }

    /* ----------------------------------------------------------------------
       8. Single Closing Order PnL Distribution Histogram
       ---------------------------------------------------------------------- */
    renderHistogram(data) {
      const chart = this.instances.histogram;
      if (!chart) return;
      if (!data.closingOrders.length) {
        chart.setOption(emptyOption("当前周期内暂无已实现平仓订单"), true);
        return;
      }

      const hist = data.histogram;
      chart.setOption(
        {
          animationDuration: 480,
          tooltip: {
            ...TOOLTIP_BASE,
            trigger: "axis",
            axisPointer: { type: "shadow", shadowStyle: { color: "rgba(15,23,42,0.035)" } },
            formatter: (params) => {
              const b = hist[params[0].dataIndex];
              if (!b) return "";
              const share = ((b.count / data.closingOrders.length) * 100).toFixed(1);
              return `
                <div style="font-family:${C.mono};font-weight:700;margin-bottom:5px;">区间 ${esc(b.label)} USDT</div>
                <div style="display:grid;grid-template-columns:auto auto;gap:4px 16px;font-family:${C.mono};font-size:12px;">
                  <span style="color:${C.inkMid}">平仓订单数</span>
                  <strong style="text-align:right;">${b.count} 笔 (${share}%)</strong>
                  <span style="color:${C.inkMid}">区间净盈亏合计</span>
                  <span style="text-align:right;color:${pnlColor(b.sumNet)}">${fmtSigned(b.sumNet)} USDT</span>
                </div>
              `;
            },
          },
          grid: { left: 42, right: 16, top: 24, bottom: 44 },
          xAxis: {
            type: "category",
            data: hist.map((b) => b.label),
            axisLine: { lineStyle: { color: C.axisLine } },
            axisTick: { show: false },
            axisLabel: {
              color: C.inkMuted,
              fontFamily: C.mono,
              fontSize: 10,
              rotate: 30,
              interval: 0,
            },
          },
          yAxis: {
            type: "value",
            name: "订单数",
            nameTextStyle: { color: C.inkMuted, fontSize: 10 },
            splitLine: { lineStyle: { color: C.grid } },
            axisLabel: { color: C.inkMuted, fontFamily: C.mono, fontSize: 10.5 },
          },
          series: [
            {
              type: "bar",
              barMaxWidth: 26,
              data: hist.map((b) => ({
                value: b.count,
                itemStyle: {
                  color: b.max <= 0 ? C.rose : C.emerald,
                  opacity: b.count > 0 ? 0.88 : 0.2,
                  borderRadius: [4, 4, 0, 0],
                },
              })),
            },
          ],
        },
        true
      );
    }
  }

  global.CoinCharts = {
    ChartSuite,
    fmtSigned,
    fmtNum,
    fmtCompact,
  };
})(window);
