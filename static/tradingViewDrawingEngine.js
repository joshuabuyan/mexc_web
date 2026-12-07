/**
 * tradingViewDrawingEngine.js
 * Enforces strict TradingView interaction parity:
 * - Unlocked rectangle exposes 8 handles (nw, n, ne, e, se, s, sw, w) + full-box body drag
 * - Locked drawing suppresses handles and cannot be moved; a tap still selects it
 *   (unlocked drawings take priority) and swipes pass through to chart pan/zoom
 * - Long/Short position tools expose independent tp, entry, sl, and time_end handles
 *   with live R:R, TP %, and SL % calculations
 */

export const POSITION_TOOLS = new Set(["long_pos", "short_pos", "pos_forecast"]);
export const RECTANGLE_LIKE_TOOLS = new Set([
  "rectangle",
  "gann_box",
  "gann_square",
  "gann_square_fixed",
  "price_range",
  "date_range",
  "date_price_range",
  "fixed_vol_profile",
]);

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function getPositionLevels(drawing) {
  const pts = Array.isArray(drawing.points) ? drawing.points : [];
  const p0 = pts[0] || { time: 0, price: 0 };
  const p1 = pts[1] || { time: p0.time + 3600, price: p0.price * 1.02 || p0.price + 10 };

  const startTime = Number.isFinite(drawing.startTime) ? drawing.startTime : Math.min(p0.time, p1.time);
  const endTime = Number.isFinite(drawing.endTime) ? drawing.endTime : Math.max(p0.time, p1.time);
  const entryPrice = Number.isFinite(drawing.entryPrice) ? drawing.entryPrice : p0.price;

  const isShort = drawing.type === "short_pos";
  const defaultSpan = Math.max(Math.abs(p1.price - entryPrice), Math.abs(entryPrice) * 0.015, 1e-6);

  let tpPrice = Number.isFinite(drawing.tpPrice)
    ? drawing.tpPrice
    : isShort
      ? entryPrice - defaultSpan
      : entryPrice + defaultSpan;

  let slPrice = Number.isFinite(drawing.slPrice)
    ? drawing.slPrice
    : isShort
      ? entryPrice + defaultSpan * 0.5
      : entryPrice - defaultSpan * 0.5;

  return { startTime, endTime, entryPrice, tpPrice, slPrice };
}

export function computePositionMetrics(drawing) {
  const { entryPrice, tpPrice, slPrice } = getPositionLevels(drawing);
  const isShort = drawing.type === "short_pos";
  const reward = isShort ? entryPrice - tpPrice : tpPrice - entryPrice;
  const risk = isShort ? slPrice - entryPrice : entryPrice - slPrice;

  const rr =
    risk > 1e-12
      ? (reward / risk).toFixed(2)
      : reward > 0
        ? "∞"
        : "0.00";

  const denom = Math.abs(entryPrice) > 1e-12 ? Math.abs(entryPrice) : 1;
  const tpPct = ((reward / denom) * 100).toFixed(2);
  const slPct = ((risk / denom) * 100).toFixed(2);

  return { rr, tpPct, slPct, reward, risk };
}

export function buildPositionGeometry(drawing, mapper) {
  const { startTime, endTime, entryPrice, tpPrice, slPrice } = getPositionLevels(drawing);
  const x1 = mapper.timeToX(startTime);
  const x2 = mapper.timeToX(endTime);
  const leftX = Math.min(x1, x2);
  const rightX = Math.max(x1, x2);
  const midX = (leftX + rightX) / 2;

  const yEntry = mapper.priceToY(entryPrice);
  const yTp = mapper.priceToY(tpPrice);
  const ySl = mapper.priceToY(slPrice);

  return {
    startTime,
    endTime,
    entryPrice,
    tpPrice,
    slPrice,
    x1,
    x2,
    leftX,
    rightX,
    midX,
    yEntry,
    yTp,
    ySl,
  };
}

export function getDrawingHandles(drawing, mapper) {
  // Strictly suppress handles when locked
  if (!drawing || drawing.locked || drawing.visible === false) return [];

  if (POSITION_TOOLS.has(drawing.type)) {
    const pos = buildPositionGeometry(drawing, mapper);
    return [
      { id: "tp", x: pos.midX, y: pos.yTp, role: "tp" },
      { id: "entry", x: pos.leftX, y: pos.yEntry, role: "entry" },
      { id: "sl", x: pos.midX, y: pos.ySl, role: "sl" },
      { id: "time_end", x: pos.rightX, y: pos.yEntry, role: "time_end" },
    ];
  }

  if (RECTANGLE_LIKE_TOOLS.has(drawing.type)) {
    const pts = drawing.points || [];
    if (pts.length < 2) return [];
    const x1 = mapper.timeToX(pts[0].time);
    const y1 = mapper.priceToY(pts[0].price);
    const x2 = mapper.timeToX(pts[1].time);
    const y2 = mapper.priceToY(pts[1].price);

    const left = Math.min(x1, x2);
    const right = Math.max(x1, x2);
    const top = Math.min(y1, y2);
    const bottom = Math.max(y1, y2);
    const midX = (left + right) / 2;
    const midY = (top + bottom) / 2;

    return [
      { id: "nw", x: left, y: top, role: "resize" },
      { id: "n", x: midX, y: top, role: "resize" },
      { id: "ne", x: right, y: top, role: "resize" },
      { id: "e", x: right, y: midY, role: "resize" },
      { id: "se", x: right, y: bottom, role: "resize" },
      { id: "s", x: midX, y: bottom, role: "resize" },
      { id: "sw", x: left, y: bottom, role: "resize" },
      { id: "w", x: left, y: midY, role: "resize" },
    ];
  }

  const pts = drawing.points || [];
  return pts.map((pt, idx) => ({
    id: `pt_${idx}`,
    index: idx,
    x: mapper.timeToX(pt.time),
    y: mapper.priceToY(pt.price),
    role: "point",
  }));
}

// Strokes the renderer draws beyond the straight joins between anchor points,
// so that every visible line can be tapped. Keep in step with drawSingleDrawing.
function hitVisibleShape(d, pts, px, py, mapper, tol, uiScale) {
  const tool = d.type;
  if (tool === "anchored_vwap") {
    // the anchor's vertical line, or the curve itself
    if (Math.abs(px - pts[0][0]) <= tol) return true;
    const curve = mapper.vwapPath ? mapper.vwapPath(d) : [];
    return curve.some(([bx, by], i) => {
      if (i === 0) return false;
      const [ax, ay] = curve[i - 1];
      const vx = bx - ax;
      const vy = by - ay;
      const den = vx * vx + vy * vy;
      const t = den <= 1e-9 ? 0 : clamp(((px - ax) * vx + (py - ay) * vy) / den, 0, 1);
      return Math.hypot(px - (ax + t * vx), py - (ay + t * vy)) <= tol;
    });
  }
  if (pts.length < 2) return false;
  const [x0, y0] = pts[0];
  const [x1, y1] = pts[pts.length - 1];
  const dx = x1 - x0;
  const dy = y1 - y0;
  const seg = (ax, ay, bx, by) => {
    const vx = bx - ax;
    const vy = by - ay;
    const den = vx * vx + vy * vy;
    const t = den <= 1e-9 ? 0 : clamp(((px - ax) * vx + (py - ay) * vy) / den, 0, 1);
    return Math.hypot(px - (ax + t * vx), py - (ay + t * vy)) <= tol;
  };
  const ring = (cx, cy, r) => Math.abs(Math.hypot(px - cx, py - cy) - r) <= tol;

  if (tool === "ray" || tool === "extended_line") {
    const dist = Math.hypot(dx, dy);
    if (dist <= 1e-3) return false;
    const k = 1e5 / dist;
    const back = tool === "extended_line" ? k : 0;
    return seg(x0 - dx * back, y0 - dy * back, x1 + dx * k, y1 + dy * k);
  }
  if (tool === "trend_angle") return seg(x0, y0, Math.max(x1, x0 + 40 * uiScale), y0);
  if (tool === "circle") return ring(x0, y0, Math.hypot(dx, dy));
  if (tool === "fib_circles") {
    return [1, 1.618, 2, 2.618].some((m) => ring(x0, y0, Math.hypot(dx, dy) * m));
  }
  if (tool === "ellipse") {
    const rx = Math.max(1, Math.abs(dx) / 2);
    const ry = Math.max(1, Math.abs(dy) / 2);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    let prev = [cx + rx, cy];
    for (let i = 1; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const next = [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
      if (seg(prev[0], prev[1], next[0], next[1])) return true;
      prev = next;
    }
    return false;
  }
  if (tool === "triangle") return pts.length >= 3 && seg(x1, y1, x0, y0);
  if (tool === "fib_retracement") {
    return [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1].some((lv) =>
      seg(Math.min(x0, x1), y0 + dy * lv, Math.max(x0, x1), y0 + dy * lv)
    );
  }
  if (tool === "fib_extension") {
    const baseY = pts.length >= 3 ? pts[2][1] : y1;
    const endX = Math.max(x1 + 40 * uiScale, mapper.right ?? x1);
    return seg(x0, y0, x1, y1) || [0.618, 1, 1.618, 2.618].some((e) =>
      seg(x1, baseY + dy * e, endX, baseY + dy * e)
    );
  }
  if (tool === "fib_timezone") {
    const step = Math.max(8 * uiScale, Math.abs(dx));
    return [1, 2, 3, 5, 8, 13, 21].some((n) => {
      const fx = x0 + n * step;
      return fx <= (mapper.right ?? fx) && Math.abs(px - fx) <= tol;
    });
  }
  if (tool === "gann_fan") {
    return [0.25, 0.5, 1, 2, 4].some((r) => seg(x0, y0, x0 + dx * 3, y0 + dy * r * 3));
  }
  if (["parallel_channel", "fib_channel", "disjoint_channel"].includes(tool)) {
    if (pts.length < 3) return seg(x0, y0 + 28 * uiScale, x1, y1 + 28 * uiScale);
    const ox = pts[2][0] - x0;
    const oy = pts[2][1] - y0;
    const levels = tool === "fib_channel" ? [0, 0.382, 0.5, 0.618, 1] : [0, 1];
    return levels.some((f) => seg(x0 + ox * f, y0 + oy * f, x1 + ox * f, y1 + oy * f));
  }
  if (["pitchfork", "schiff_pitchfork", "mod_schiff_pitchfork", "inside_pitchfork"].includes(tool)) {
    if (pts.length < 3) return seg(x0, y0, x1, y1);
    const [x2, y2] = pts[2];
    let mx = (x1 + x2) / 2;
    let my = (y1 + y2) / 2;
    let ox = x0;
    let oy = y0;
    if (tool === "schiff_pitchfork") oy = (y0 + y1) / 2;
    else if (tool === "mod_schiff_pitchfork") {
      ox = (x0 + mx) / 2;
      oy = (y0 + my) / 2;
    } else if (tool === "inside_pitchfork") {
      mx = (x0 + mx) / 2;
      my = (y0 + my) / 2;
    }
    const fx = (mx - ox) * 1.8;
    const fy = (my - oy) * 1.8;
    return (
      seg(x0, y0, x1, y1) ||
      seg(ox, oy, mx + fx, my + fy) ||
      seg(x1, y1, x1 + fx, y1 + fy) ||
      seg(x2, y2, x2 + fx, y2 + fy)
    );
  }
  return false;
}

export function hitTestDrawings(drawings, px, py, mapper, uiScale = 1, preferredIdx = null) {
  if (!Array.isArray(drawings) || drawings.length === 0) {
    return { index: null, handleId: null, anchorIndex: null };
  }

  const handleRadius = 16 * uiScale;
  const bodyTol = 14 * uiScale;

  const checkSingle = (idx, wantLocked) => {
    const d = drawings[idx];
    if (!d || Boolean(d.locked) !== wantLocked || d.visible === false) return null;

    const handles = getDrawingHandles(d, mapper);
    for (const h of handles) {
      if (Math.hypot(px - h.x, py - h.y) <= handleRadius) {
        return {
          index: idx,
          handleId: h.id,
          anchorIndex: typeof h.index === "number" ? h.index : null,
        };
      }
    }

    // A locked drawing has no handles, but tapping its anchor points must still select it
    // (for single-point tools such as Text, the point is all there is to tap)
    if (wantLocked && (d.points || []).some((p) =>
      Math.hypot(px - mapper.timeToX(p.time), py - mapper.priceToY(p.price)) <= handleRadius
    )) {
      return { index: idx, handleId: "body", anchorIndex: null };
    }

    if (POSITION_TOOLS.has(d.type)) {
      const pos = buildPositionGeometry(d, mapper);
      const minY = Math.min(pos.yEntry, pos.yTp, pos.ySl);
      const maxY = Math.max(pos.yEntry, pos.yTp, pos.ySl);
      if (
        px >= pos.leftX - bodyTol &&
        px <= pos.rightX + bodyTol &&
        py >= minY - bodyTol &&
        py <= maxY + bodyTol
      ) {
        return { index: idx, handleId: "body", anchorIndex: null };
      }
      return null;
    }

    const pts = (d.points || []).map((p) => [mapper.timeToX(p.time), mapper.priceToY(p.price)]);
    if (RECTANGLE_LIKE_TOOLS.has(d.type) && pts.length >= 2) {
      const [ax, ay] = pts[0];
      const [bx, by] = pts[1];
      if (
        px >= Math.min(ax, bx) - bodyTol &&
        px <= Math.max(ax, bx) + bodyTol &&
        py >= Math.min(ay, by) - bodyTol &&
        py <= Math.max(ay, by) + bodyTol
      ) {
        return { index: idx, handleId: "body", anchorIndex: null };
      }
    }

    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay] = pts[k];
      const [bx, by] = pts[k + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const den = dx * dx + dy * dy;
      const t = den <= 1e-9 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / den, 0, 1);
      if (Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) <= bodyTol) {
        return { index: idx, handleId: "body", anchorIndex: null };
      }
    }

    if (hitVisibleShape(d, pts, px, py, mapper, bodyTol, uiScale)) {
      return { index: idx, handleId: "body", anchorIndex: null };
    }

    if (pts.length >= 1) {
      const [sx, sy] = pts[0];
      if (d.type === "hline" && Math.abs(py - sy) <= bodyTol) return { index: idx, handleId: "body", anchorIndex: null };
      if (d.type === "hray" && px >= sx - bodyTol && Math.abs(py - sy) <= bodyTol) return { index: idx, handleId: "body", anchorIndex: null };
      if (d.type === "vline" && Math.abs(px - sx) <= bodyTol) return { index: idx, handleId: "body", anchorIndex: null };
      if (d.type === "crossline" && (Math.abs(px - sx) <= bodyTol || Math.abs(py - sy) <= bodyTol)) {
        return { index: idx, handleId: "body", anchorIndex: null };
      }
    }

    return null;
  };

  // Unlocked drawings first, so a locked one never blocks editing another
  for (const wantLocked of [false, true]) {
    if (preferredIdx !== null && preferredIdx >= 0 && preferredIdx < drawings.length) {
      const res = checkSingle(preferredIdx, wantLocked);
      if (res) return res;
    }

    for (let i = drawings.length - 1; i >= 0; i--) {
      const res = checkSingle(i, wantLocked);
      if (res) return res;
    }
  }

  return { index: null, handleId: null, anchorIndex: null };
}

export function applyDrawingDrag(drawing, dragInfo, curTime, curPrice, dTime, dPrice, mapper) {
  // Strictly block any mutation when drawing is unlocked=false? No: block when locked === true!
  if (!drawing || drawing.locked) return false;

  const handleId = dragInfo?.handleId || "body";

  if (POSITION_TOOLS.has(drawing.type)) {
    const levels = getPositionLevels(drawing);
    const isShort = drawing.type === "short_pos";

    if (handleId === "tp") {
      // Adjust ONLY TP price; keep entryPrice and slPrice untouched
      drawing.tpPrice = isShort
        ? Math.min(curPrice, levels.entryPrice)
        : Math.max(curPrice, levels.entryPrice);
    } else if (handleId === "sl") {
      // Adjust ONLY SL price; keep entryPrice and tpPrice untouched
      drawing.slPrice = isShort
        ? Math.max(curPrice, levels.entryPrice)
        : Math.min(curPrice, levels.entryPrice);
    } else if (handleId === "entry") {
      // Adjust ONLY Entry price; keep tpPrice and slPrice static
      drawing.entryPrice = curPrice;
    } else if (handleId === "time_end") {
      // Adjust ONLY time span end
      drawing.endTime = curTime;
    } else {
      // Translate whole position setup preserving offsets
      drawing.startTime = levels.startTime + dTime;
      drawing.endTime = levels.endTime + dTime;
      drawing.entryPrice = levels.entryPrice + dPrice;
      drawing.tpPrice = levels.tpPrice + dPrice;
      drawing.slPrice = levels.slPrice + dPrice;
    }

    drawing.points = [
      { time: drawing.startTime, price: drawing.entryPrice },
      { time: drawing.endTime, price: drawing.tpPrice },
    ];
    return true;
  }

  if (RECTANGLE_LIKE_TOOLS.has(drawing.type) && Array.isArray(drawing.points) && drawing.points.length >= 2) {
    if (handleId === "body") {
      for (const pt of drawing.points) {
        pt.time += dTime;
        pt.price += dPrice;
      }
      return true;
    }

    const minT = Math.min(drawing.points[0].time, drawing.points[1].time);
    const maxT = Math.max(drawing.points[0].time, drawing.points[1].time);
    const minP = Math.min(drawing.points[0].price, drawing.points[1].price);
    const maxP = Math.max(drawing.points[0].price, drawing.points[1].price);

    let leftT = minT;
    let rightT = maxT;
    let topP = maxP;
    let bottomP = minP;

    if (handleId.includes("w")) leftT = curTime;
    if (handleId.includes("e")) rightT = curTime;
    if (handleId.includes("n")) topP = curPrice;
    if (handleId.includes("s")) bottomP = curPrice;

    drawing.points[0] = { time: leftT, price: topP };
    drawing.points[1] = { time: rightT, price: bottomP };
    return true;
  }

  const pts = drawing.points || [];
  if (typeof dragInfo?.anchorIndex === "number" && pts[dragInfo.anchorIndex]) {
    pts[dragInfo.anchorIndex].time = curTime;
    pts[dragInfo.anchorIndex].price = curPrice;
    return true;
  }

  for (const pt of pts) {
    pt.time += dTime;
    pt.price += dPrice;
  }
  return true;
}

export function drawTradingViewOverlays(ctx, drawing, geom, mapper, uiScale, isSelected, plan) {
  if (!drawing || drawing.visible === false) return;

  if (POSITION_TOOLS.has(drawing.type)) {
    const pos = buildPositionGeometry(drawing, mapper);
    const metrics = computePositionMetrics(drawing);
    const width = Math.max(12 * uiScale, pos.rightX - pos.leftX);

    ctx.save();
    // Profit zone
    ctx.fillStyle = "rgba(38, 166, 154, 0.22)";
    ctx.fillRect(pos.leftX, Math.min(pos.yEntry, pos.yTp), width, Math.abs(pos.yTp - pos.yEntry));

    // Risk / Stop zone
    ctx.fillStyle = "rgba(239, 83, 80, 0.22)";
    ctx.fillRect(pos.leftX, Math.min(pos.yEntry, pos.ySl), width, Math.abs(pos.yEntry - pos.ySl));

    // TP line
    ctx.strokeStyle = "#26a69a";
    ctx.lineWidth = 1.5 * uiScale;
    ctx.beginPath();
    ctx.moveTo(pos.leftX, pos.yTp);
    ctx.lineTo(pos.leftX + width, pos.yTp);
    ctx.stroke();

    // Entry line
    ctx.strokeStyle = "#2962ff";
    ctx.lineWidth = 1.5 * uiScale;
    ctx.beginPath();
    ctx.moveTo(pos.leftX, pos.yEntry);
    ctx.lineTo(pos.leftX + width, pos.yEntry);
    ctx.stroke();

    // SL line
    ctx.strokeStyle = "#ef5350";
    ctx.lineWidth = 1.5 * uiScale;
    ctx.beginPath();
    ctx.moveTo(pos.leftX, pos.ySl);
    ctx.lineTo(pos.leftX + width, pos.ySl);
    ctx.stroke();

    const label = `${drawing.type === "short_pos" ? "SHORT" : "LONG"} | R:R ${metrics.rr} | TP +${metrics.tpPct}% | SL -${metrics.slPct}%`;
    ctx.font = `700 ${Math.round(9.5 * uiScale)}px system-ui, sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(label, pos.leftX + 4, pos.yEntry - 3);

    // Risk plan lines (position size, margin, risk, reward, liquidation) stacked next to the R:R label
    if (plan && Array.isArray(plan.lines) && plan.lines.length > 0) {
      const fs = Math.round(9.5 * uiScale);
      const lineH = fs + 5 * uiScale;
      const n = plan.lines.length;
      const top = geom && Number.isFinite(geom.priceTop) ? geom.priceTop : 0;
      const above = pos.yEntry - 3 - lineH * n - fs > top;
      ctx.textBaseline = "middle";
      for (let i = 0; i < n; i++) {
        const ln = plan.lines[i];
        const cy = above
          ? pos.yEntry - 3 - fs - lineH * (n - i) + lineH * 0.5 + 2
          : pos.yEntry + 4 * uiScale + lineH * i + lineH * 0.5;
        const w = ctx.measureText(ln.text).width + 8 * uiScale;
        ctx.fillStyle = "rgba(15, 19, 28, 0.85)";
        ctx.fillRect(pos.leftX + 2, cy - lineH * 0.5, w, lineH - 1);
        ctx.fillStyle = ln.warn ? "#ff8a80" : "#e6e9f0";
        ctx.fillText(ln.text, pos.leftX + 6 * uiScale, cy);
      }
    }
    ctx.restore();
  }

  // Only render edit handles when unlocked and selected
  if (isSelected && !drawing.locked) {
    const handles = getDrawingHandles(drawing, mapper);
    ctx.save();
    ctx.setLineDash([]);
    for (const h of handles) {
      ctx.fillStyle = h.role === "tp" ? "#26a69a" : h.role === "sl" ? "#ef5350" : "#2962ff";
      ctx.beginPath();
      ctx.arc(h.x, h.y, 5.2 * uiScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(h.x, h.y, 2.3 * uiScale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
