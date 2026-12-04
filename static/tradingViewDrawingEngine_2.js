/**
 * tradingViewDrawingEngine.js
 * Universal drawing handle & drag engine across ALL drawing tools:
 * - Position tools (long_pos, short_pos, pos_forecast): tp, entry, sl, time_end handles + body drag
 * - Rectangle-like tools (rectangle, gann_box, gann_square, gann_square_fixed, price_range,
 *   date_range, date_price_range, fixed_vol_profile): 8 handles (nw, n, ne, e, se, s, sw, w) + body drag
 * - Circle / Ellipse / Fib Circles: center + radius/edge handles (pt_0, pt_1, rad_e, rad_n, rad_s, rad_w) + body drag
 * - Single-point tools (hline, hray, vline, crossline, anchored_vwap, text, note, anchored_note,
 *   signpost, price_label, arrow_marker, flag_mark): anchor handle + body drag
 * - Multi-point / line / channel / pitchfork / fib / pattern tools: individual vertex handles
 *   (pt_0, pt_1, ...) + body drag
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
export const CIRCULAR_TOOLS = new Set(["circle", "ellipse", "fib_circles"]);
export const SINGLE_POINT_TOOLS = new Set([
  "hline",
  "hray",
  "vline",
  "crossline",
  "anchored_vwap",
  "text",
  "note",
  "anchored_note",
  "signpost",
  "price_label",
  "arrow_marker",
  "flag_mark",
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
  if (!drawing || drawing.locked || drawing.visible === false) return [];
  const pts = Array.isArray(drawing.points) ? drawing.points : [];
  if (pts.length === 0) return [];

  if (POSITION_TOOLS.has(drawing.type)) {
    const pos = buildPositionGeometry(drawing, mapper);
    return [
      { id: "tp", x: pos.midX, y: pos.yTp, role: "tp" },
      { id: "entry", x: pos.leftX, y: pos.yEntry, role: "entry" },
      { id: "sl", x: pos.midX, y: pos.ySl, role: "sl" },
      { id: "time_end", x: pos.rightX, y: pos.yEntry, role: "time_end" },
    ];
  }

  if (RECTANGLE_LIKE_TOOLS.has(drawing.type) && pts.length >= 2) {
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

  if (CIRCULAR_TOOLS.has(drawing.type) && pts.length >= 2) {
    const cx = mapper.timeToX(pts[0].time);
    const cy = mapper.priceToY(pts[0].price);
    const ex = mapper.timeToX(pts[1].time);
    const ey = mapper.priceToY(pts[1].price);
    const rad = Math.max(6, Math.hypot(ex - cx, ey - cy));
    return [
      { id: "pt_0", index: 0, x: cx, y: cy, role: "center" },
      { id: "pt_1", index: 1, x: ex, y: ey, role: "radius" },
      { id: "rad_e", index: 1, x: cx + rad, y: cy, role: "radius" },
      { id: "rad_n", index: 1, x: cx, y: cy - rad, role: "radius" },
      { id: "rad_s", index: 1, x: cx, y: cy + rad, role: "radius" },
      { id: "rad_w", index: 1, x: cx - rad, y: cy, role: "radius" },
    ];
  }

  return pts.map((pt, idx) => ({
    id: `pt_${idx}`,
    index: idx,
    x: mapper.timeToX(pt.time),
    y: mapper.priceToY(pt.price),
    role: "point",
  }));
}

export function hitTestDrawings(drawings, px, py, mapper, uiScale = 1, preferredIdx = null) {
  if (!Array.isArray(drawings) || drawings.length === 0) {
    return { index: null, handleId: null, anchorIndex: null };
  }

  const effectiveScale = Math.max(0.85, uiScale || 1);
  const handleRadius = 22 * effectiveScale;
  const bodyTol = 12 * effectiveScale;

  const checkSingle = (idx) => {
    const d = drawings[idx];
    if (!d || d.locked || d.visible === false) return null;

    // 1. Always prioritize handle hit testing first across ALL drawing functions
    const handles = getDrawingHandles(d, mapper);
    let bestHandle = null;
    let bestDist = Infinity;
    for (const h of handles) {
      const dist = Math.hypot(px - h.x, py - h.y);
      if (dist <= handleRadius && dist < bestDist) {
        bestDist = dist;
        bestHandle = h;
      }
    }
    if (bestHandle) {
      return {
        index: idx,
        handleId: bestHandle.id,
        anchorIndex: typeof bestHandle.index === "number" ? bestHandle.index : null,
      };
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

    if (CIRCULAR_TOOLS.has(d.type) && pts.length >= 2) {
      const [cx, cy] = pts[0];
      const [ex, ey] = pts[1];
      const rad = Math.hypot(ex - cx, ey - cy);
      const distToCenter = Math.hypot(px - cx, py - cy);
      if (distToCenter <= rad + bodyTol) {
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

    if (pts.length >= 1) {
      const [sx, sy] = pts[0];
      if (d.type === "hline" && Math.abs(py - sy) <= bodyTol) return { index: idx, handleId: "body", anchorIndex: null };
      if (d.type === "hray" && px >= sx - bodyTol && Math.abs(py - sy) <= bodyTol) return { index: idx, handleId: "body", anchorIndex: null };
      if (d.type === "vline" && Math.abs(px - sx) <= bodyTol) return { index: idx, handleId: "body", anchorIndex: null };
      if (d.type === "crossline" && (Math.abs(px - sx) <= bodyTol || Math.abs(py - sy) <= bodyTol)) {
        return { index: idx, handleId: "body", anchorIndex: null };
      }
      if (SINGLE_POINT_TOOLS.has(d.type) && Math.hypot(px - sx, py - sy) <= bodyTol * 1.4) {
        return { index: idx, handleId: "body", anchorIndex: null };
      }
    }

    return null;
  };

  if (preferredIdx !== null && preferredIdx >= 0 && preferredIdx < drawings.length) {
    const res = checkSingle(preferredIdx);
    if (res) return res;
  }

  for (let i = drawings.length - 1; i >= 0; i--) {
    const res = checkSingle(i);
    if (res) return res;
  }

  return { index: null, handleId: null, anchorIndex: null };
}

export function applyDrawingDrag(drawing, dragInfo, curTime, curPrice, dTime, dPrice, mapper) {
  if (!drawing || drawing.locked) return false;

  const handleId = dragInfo?.handleId || "body";

  if (POSITION_TOOLS.has(drawing.type)) {
    const levels = getPositionLevels(drawing);
    const isShort = drawing.type === "short_pos";

    if (handleId === "tp") {
      drawing.tpPrice = isShort
        ? Math.min(curPrice, levels.entryPrice)
        : Math.max(curPrice, levels.entryPrice);
    } else if (handleId === "sl") {
      drawing.slPrice = isShort
        ? Math.max(curPrice, levels.entryPrice)
        : Math.min(curPrice, levels.entryPrice);
    } else if (handleId === "entry") {
      drawing.entryPrice = curPrice;
    } else if (handleId === "time_end") {
      drawing.endTime = curTime;
    } else {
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

    if (leftT > rightT) {
      const tmp = leftT;
      leftT = rightT;
      rightT = tmp;
    }
    if (bottomP > topP) {
      const tmp = topP;
      topP = bottomP;
      bottomP = tmp;
    }

    drawing.points[0] = { time: leftT, price: topP };
    drawing.points[1] = { time: rightT, price: bottomP };
    return true;
  }

  if (CIRCULAR_TOOLS.has(drawing.type) && Array.isArray(drawing.points) && drawing.points.length >= 2) {
    if (handleId === "body") {
      for (const pt of drawing.points) {
        pt.time += dTime;
        pt.price += dPrice;
      }
      return true;
    }
    if (handleId === "pt_0") {
      drawing.points[0].time = curTime;
      drawing.points[0].price = curPrice;
      drawing.points[1].time += dTime;
      drawing.points[1].price += dPrice;
      return true;
    }
    drawing.points[1].time = curTime;
    drawing.points[1].price = curPrice;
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

export function drawTradingViewOverlays(ctx, drawing, geom, mapper, uiScale, isSelected) {
  if (!drawing || drawing.visible === false) return;
  const s = Math.max(0.9, uiScale || 1);

  if (POSITION_TOOLS.has(drawing.type)) {
    const pos = buildPositionGeometry(drawing, mapper);
    const metrics = computePositionMetrics(drawing);
    const width = Math.max(12 * s, pos.rightX - pos.leftX);

    ctx.save();
    ctx.fillStyle = "rgba(38, 166, 154, 0.22)";
    ctx.fillRect(pos.leftX, Math.min(pos.yEntry, pos.yTp), width, Math.abs(pos.yTp - pos.yEntry));

    ctx.fillStyle = "rgba(239, 83, 80, 0.22)";
    ctx.fillRect(pos.leftX, Math.min(pos.yEntry, pos.ySl), width, Math.abs(pos.yEntry - pos.ySl));

    ctx.strokeStyle = "#26a69a";
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(pos.leftX, pos.yTp);
    ctx.lineTo(pos.leftX + width, pos.yTp);
    ctx.stroke();

    ctx.strokeStyle = "#2962ff";
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(pos.leftX, pos.yEntry);
    ctx.lineTo(pos.leftX + width, pos.yEntry);
    ctx.stroke();

    ctx.strokeStyle = "#ef5350";
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(pos.leftX, pos.ySl);
    ctx.lineTo(pos.leftX + width, pos.ySl);
    ctx.stroke();

    const label = `${drawing.type === "short_pos" ? "SHORT" : "LONG"} | R:R ${metrics.rr} | TP +${metrics.tpPct}% | SL -${metrics.slPct}%`;
    ctx.font = `700 ${Math.round(9.5 * s)}px system-ui, sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(label, pos.leftX + 4, pos.yEntry - 3);
    ctx.restore();
  }

  if (isSelected && !drawing.locked) {
    const handles = getDrawingHandles(drawing, mapper);
    ctx.save();
    ctx.setLineDash([]);
    for (const h of handles) {
      ctx.fillStyle = h.role === "tp" ? "#26a69a" : h.role === "sl" ? "#ef5350" : "#2962ff";
      ctx.beginPath();
      ctx.arc(h.x, h.y, 6.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0b0e14";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(h.x, h.y, 2.7 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
