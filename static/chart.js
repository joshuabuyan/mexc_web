(function () {
  "use strict";

  const state = {
    contract: "PENDLE_USDT",
    symbol: "PENDLE",
    intervalMinutes: 60,
    rows: [],
    goldenEarlyOnly: false,
    candles: [],
    lastPrice: null,
  };

  const els = {
    activeContractLabel: document.getElementById("active-contract-label"),
    activePriceLabel: document.getElementById("active-price-label"),
    chartMeta: document.getElementById("chart-meta"),
    canvas: document.getElementById("mexc-chart-canvas"),
    canvasWrap: document.getElementById("chart-canvas-wrap"),
    tbody: document.getElementById("oi-conviction-tbody"),
    countBadge: document.getElementById("scanner-count"),
    scanStatus: document.getElementById("scan-status"),
    refreshBtn: document.getElementById("refresh-scan-btn"),
    goldenFilter: document.getElementById("filter-golden-early"),
    tfButtons: Array.from(document.querySelectorAll(".tf-btn")),
  };

  function fmtPct(v) {
    const num = Number(v || 0);
    const sign = num > 0 ? "+" : "";
    return `${sign}${num.toFixed(1)}%`;
  }

  function fmtPrice(p) {
    const num = Number(p);
    if (!Number.isFinite(num) || num <= 0) return "--";
    if (num >= 100) return num.toFixed(2);
    if (num >= 1) return num.toFixed(4);
    return num.toFixed(6);
  }

  function pctClass(v) {
    const num = Number(v || 0);
    if (num > 0) return "pos";
    if (num < 0) return "neg";
    return "flat";
  }

  function tfMinutesToMexcInterval(mins) {
    if (mins === 15) return "Min15";
    if (mins === 240) return "Hour4";
    return "Hour1";
  }

  function parseMexcKlines(raw) {
    const list = Array.isArray(raw?.data) ? raw.data : Array.isArray(raw) ? raw : [];
    const out = [];
    for (let i = 0; i < list.length; i += 1) {
      const row = list[i];
      if (Array.isArray(row) && row.length >= 5) {
        const ts = Number(row[0]) || i;
        const open = Number(row[1]);
        const close = Number(row[2]);
        const high = Number(row[3]);
        const low = Number(row[4]);
        const vol = Number(row[5] || 0);
        if (close > 0 && open > 0) {
          out.push({ ts, open, close, high, low, vol });
        }
      }
    }
    out.sort((a, b) => a.ts - b.ts);
    return out;
  }

  function renderChart() {
    if (!els.canvas || !els.canvasWrap) return;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(300, els.canvasWrap.clientWidth);
    const height = Math.max(220, els.canvasWrap.clientHeight);
    els.canvas.width = Math.floor(width * dpr);
    els.canvas.height = Math.floor(height * dpr);
    els.canvas.style.width = `${width}px`;
    els.canvas.style.height = `${height}px`;

    const ctx = els.canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Dark minimalist background
    ctx.fillStyle = "#0b0e14";
    ctx.fillRect(0, 0, width, height);

    const candles = state.candles;
    if (!candles || candles.length === 0) {
      ctx.fillStyle = "#7d879c";
      ctx.font = "12px system-ui, sans-serif";
      ctx.fillText(`No MEXC kline data for ${state.contract}`, 16, 28);
      return;
    }

    const padLeft = 10;
    const padRight = 64;
    const padTop = 14;
    const padBottom = 22;
    const plotW = Math.max(40, width - padLeft - padRight);
    const plotH = Math.max(40, height - padTop - padBottom);

    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of candles) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    if (!Number.isFinite(minP) || !Number.isFinite(maxP) || maxP <= minP) {
      minP = candles[0].close * 0.99;
      maxP = candles[0].close * 1.01;
    }
    const span = maxP - minP;
    minP -= span * 0.06;
    maxP += span * 0.06;

    const yForPrice = (price) => padTop + ((maxP - price) / (maxP - minP)) * plotH;

    // Subtle horizontal grid
    ctx.strokeStyle = "#181e2c";
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g += 1) {
      const y = padTop + (plotH / 4) * g;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      const priceVal = maxP - ((maxP - minP) / 4) * g;
      ctx.fillStyle = "#6e788d";
      ctx.font = "10px monospace";
      ctx.fillText(fmtPrice(priceVal), padLeft + plotW + 6, y + 3);
    }

    const step = plotW / candles.length;
    const candleW = Math.max(2, Math.min(10, step * 0.62));

    // Default 1px crisp dark/reference stroke for wicks & candle outlines
    for (let i = 0; i < candles.length; i += 1) {
      const c = candles[i];
      const cx = padLeft + i * step + step * 0.5;
      const isBull = c.close >= c.open;
      const bodyColor = isBull ? "#18a974" : "#d9485f";
      const yOpen = yForPrice(c.open);
      const yClose = yForPrice(c.close);
      const yHigh = yForPrice(c.high);
      const yLow = yForPrice(c.low);

      // Wick with crisp 1px dark/neutral line
      ctx.strokeStyle = "#8b95ab";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, yHigh);
      ctx.lineTo(cx, yLow);
      ctx.stroke();

      // Body fill + 1px dark border
      const topY = Math.min(yOpen, yClose);
      const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
      ctx.fillStyle = bodyColor;
      ctx.fillRect(cx - candleW / 2, topY, candleW, bodyH);

      ctx.strokeStyle = "#0b0e14";
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - candleW / 2, topY, candleW, bodyH);
    }

    // Latest price dashed line
    const last = candles[candles.length - 1];
    const lastY = yForPrice(last.close);
    ctx.strokeStyle = "#4b7bec";
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padLeft, lastY);
    ctx.lineTo(padLeft + plotW, lastY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  async function loadMexcChart(contract, mins = state.intervalMinutes) {
    if (!contract) return;
    state.contract = contract.toUpperCase();
    state.symbol = state.contract.replace(/_USDT$/i, "");
    state.intervalMinutes = mins;

    if (els.activeContractLabel) els.activeContractLabel.textContent = state.contract;
    if (els.chartMeta) {
      els.chartMeta.textContent = `Loading ${state.contract} (${tfMinutesToMexcInterval(mins)})...`;
    }

    try {
      const interval = tfMinutesToMexcInterval(mins);
      const url = `https://contract.mexc.com/api/v1/contract/kline/${encodeURIComponent(state.contract)}?interval=${interval}&limit=120`;
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      const parsed = parseMexcKlines(json);
      state.candles = parsed;
      if (parsed.length > 0) {
        const latest = parsed[parsed.length - 1].close;
        state.lastPrice = latest;
        if (els.activePriceLabel) els.activePriceLabel.textContent = `$${fmtPrice(latest)}`;
        if (els.chartMeta) {
          els.chartMeta.textContent = `${state.contract} · ${interval} · ${parsed.length} bars`;
        }
      }
      renderChart();
    } catch (err) {
      if (els.chartMeta) {
        els.chartMeta.textContent = `Chart unavailable for ${state.contract} (${err.message})`;
      }
      state.candles = [];
      renderChart();
    }
  }

  function buildRowTooltip(row) {
    const fundingStr = `${row.funding_pct >= 0 ? "+" : ""}${Number(row.funding_pct || 0).toFixed(4)}%`;
    const crowdedNote = row.crowded
      ? row.crowded_against
        ? " [CROWDED AGAINST SETUP]"
        : " [CROWDED FUNDING]"
      : " [CLEAN FUNDING]";
    const goldenNote = row.golden_early ? " | ⚡ 1H+15m GOLDEN EARLY ACTIVE" : "";
    const venues = (row.oi_sources || []).join("+").toUpperCase() || "N/A";
    return (
      `${row.symbol} (${row.contract}) — ${row.badge}${goldenNote}
` +
      `Conviction Score: ${Number(row.conviction_score || 0).toFixed(1)} | OI Venues: ${venues}
` +
      `OI: 4H ${fmtPct(row.oi_4h_pct)} | 1H ${fmtPct(row.oi_1h_pct)} | 15m ${fmtPct(row.oi_15m_pct)} | 24H ${fmtPct(row.oi_24h_pct)}
` +
      `Price: 4H ${fmtPct(row.price_4h_pct)} | 1H ${fmtPct(row.price_1h_pct)} | 15m ${fmtPct(row.price_15m_pct)}
` +
      `Funding: ${fundingStr}${crowdedNote} — Click to load MEXC chart`
    );
  }

  function renderScannerTable() {
    if (!els.tbody) return;
    const filtered = state.goldenEarlyOnly
      ? state.rows.filter((r) => Boolean(r.golden_early))
      : state.rows;

    if (els.countBadge) {
      els.countBadge.textContent = `${filtered.length} coins`;
    }

    if (!filtered.length) {
      els.tbody.innerHTML =
        `<tr><td colspan="5" class="empty-row">` +
        (state.goldenEarlyOnly
          ? "No active ⚡ 15m Golden Early setups in current scan."
          : "No coins matched current scan parameters.") +
        `</td></tr>`;
      return;
    }

    els.tbody.innerHTML = filtered
      .map((row) => {
        const isActive = row.contract === state.contract;
        const dirClass =
          row.direction === "LONG" ? "dir-long" : row.direction === "SHORT" ? "dir-short" : "dir-flat";
        const goldenClass = row.golden_early ? "is-golden-early" : "";
        const crowdedFlag = row.crowded_against ? " crowd-warn" : row.crowded ? " crowd-soft" : "";
        const boltHtml = row.golden_early
          ? `<span class="golden-bolt" title="1H + 15m Golden Early Trigger">⚡</span>`
          : "";

        return `
          <tr
            class="scanner-row ${dirClass} ${goldenClass} ${isActive ? "is-active" : ""}"
            data-contract="${row.contract}"
            title="${buildRowTooltip(row).replace(/"/g, "&quot;")}"
          >
            <td class="col-coin">
              <div class="coin-main">
                <span class="coin-sym">${row.symbol}</span>
                ${boltHtml}
              </div>
              <div class="coin-sub">$${fmtPrice(row.price_usd)}</div>
            </td>
            <td class="col-signal">
              <span class="signal-badge ${dirClass}">${row.badge}</span>
            </td>
            <td class="col-mtf-oi">
              <div class="mtf-top ${pctClass(row.oi_4h_pct)}">${fmtPct(row.oi_4h_pct)}</div>
              <div class="mtf-bot ${pctClass(row.oi_1h_pct)}">${fmtPct(row.oi_1h_pct)}</div>
            </td>
            <td class="col-mtf-px">
              <div class="mtf-top ${pctClass(row.price_4h_pct)}">${fmtPct(row.price_4h_pct)}</div>
              <div class="mtf-bot ${pctClass(row.price_15m_pct)}">${fmtPct(row.price_15m_pct)}</div>
            </td>
            <td class="col-score">
              <span class="score-val${crowdedFlag}">${Number(row.conviction_score || 0).toFixed(1)}</span>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  async function fetchScannerData() {
    if (els.scanStatus) els.scanStatus.textContent = "Scanning 4H/1H/15m...";
    if (els.refreshBtn) els.refreshBtn.disabled = true;

    try {
      const resp = await fetch("/api/scanner/oi-conviction?limit=28");
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const payload = await resp.json();
      state.rows = Array.isArray(payload.rows) ? payload.rows : [];
      renderScannerTable();

      const ts = payload.updated_at ? new Date(payload.updated_at) : new Date();
      const timeStr = ts.toLocaleTimeString("en-PH", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
        timeZone: "Asia/Manila",
      });
      if (els.scanStatus) els.scanStatus.textContent = `${timeStr} PHT`;
    } catch (err) {
      if (els.scanStatus) els.scanStatus.textContent = `Scan error: ${err.message}`;
    } finally {
      if (els.refreshBtn) els.refreshBtn.disabled = false;
    }
  }

  // Event listeners
  if (els.tbody) {
    els.tbody.addEventListener("click", (evt) => {
      const tr = evt.target.closest("tr.scanner-row");
      if (!tr) return;
      const contract = tr.getAttribute("data-contract");
      if (!contract) return;
      renderScannerTable();
      loadMexcChart(contract, state.intervalMinutes);
    });
  }

  els.tfButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mins = Number(btn.getAttribute("data-tf") || 60);
      els.tfButtons.forEach((b) => b.classList.toggle("active", b === btn));
      loadMexcChart(state.contract, mins);
    });
  });

  if (els.goldenFilter) {
    els.goldenFilter.addEventListener("change", (e) => {
      state.goldenEarlyOnly = Boolean(e.target.checked);
      renderScannerTable();
    });
  }

  if (els.refreshBtn) {
    els.refreshBtn.addEventListener("click", () => {
      fetchScannerData();
      loadMexcChart(state.contract, state.intervalMinutes);
    });
  }

  window.addEventListener("resize", () => {
    renderChart();
  });

  // Initial load
  loadMexcChart(state.contract, state.intervalMinutes);
  fetchScannerData();
  setInterval(fetchScannerData, 45000);
})();
