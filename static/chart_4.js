import { SymbolChartStateManager, normalizeSymbol } from "./chartSymbolState.js";
import { NewsCirclePopupController } from "./newsCirclePopup.js";
import {
  POSITION_TOOLS,
  RECTANGLE_LIKE_TOOLS,
  CIRCULAR_TOOLS,
  SINGLE_POINT_TOOLS,
  getPositionLevels,
  hitTestDrawings,
  applyDrawingDrag,
  drawTradingViewOverlays,
} from "./tradingViewDrawingEngine.js";

(() => {
  const DEFAULT_THEME = {
    bg: "#131722",
    panel: "#1e222d",
    grid: "#2a2e39",
    text: "#d1d4dc",
    muted: "#787b86",
  };
  let THEME = { ...DEFAULT_THEME };
  const GREEN = "#26a69a";
  const RED = "#ef5350";
  const BLUE = "#2962ff";
  const NEWS_TIMER_COLOR = "#f5a623";

  const INTERVAL_SECONDS = {
    Min1: 60, Min5: 300, Min15: 900,
    Min60: 3600, Hour4: 14400, Day1: 86400,
    Week1: 604800, Month1: 2592000,
  };
  const TIMEFRAMES = [
    ["1m", "Min1"], ["5m", "Min5"], ["15m", "Min15"], ["1H", "Min60"],
    ["4H", "Hour4"], ["1D", "Day1"], ["1W", "Week1"], ["1M", "Month1"],
  ];

  const PAD_BARS = 4;
  const MIN_VISIBLE = 15;
  const MAX_VISIBLE = 3000;
  const MAX_CANDLES = 50000;

  const BG_PRESETS = [
    "#131722", "#000000", "#0b0e14", "#1a1a2e", "#0d1f1a",
    "#2b2b2b", "#ffffff", "#f3f4f6", "#fdf6e3", "#e8f0fe",
  ];

  const OVERLAY_SPECS = {
    ema: [["period", "Length", "int", 1, 1000]],
    sma: [["period", "Length", "int", 1, 1000]],
    wma: [["period", "Length", "int", 2, 1000]],
    hma: [["period", "Length", "int", 2, 500]],
    tema: [["period", "Length", "int", 2, 500]],
    dema: [["period", "Length", "int", 2, 500]],
    vwma: [["period", "Length", "int", 2, 500]],
    alma: [
      ["period", "Window", "int", 3, 500],
      ["sigma", "Sigma", "float", 0.5, 20.0],
      ["offset", "Offset", "float", 0.0, 1.0],
    ],
    mcginley: [["period", "Length", "int", 2, 500]],
    linreg: [["period", "Length", "int", 2, 1000]],
    regchan: [
      ["period", "Length", "int", 5, 1000],
      ["mult", "StdDev", "float", 0.1, 10.0],
    ],
    pivots: [],
    ichimoku: [
      ["tenkan", "Tenkan", "int", 1, 200],
      ["kijun", "Kijun", "int", 1, 300],
      ["senkou", "Senkou B", "int", 2, 400],
    ],
    chandelier: [
      ["period", "ATR len", "int", 1, 200],
      ["mult", "ATR mult", "float", 0.1, 20.0],
    ],
    bb: [
      ["period", "Length", "int", 2, 500],
      ["mult", "StdDev", "float", 0.1, 10],
    ],
    vwap: [],
    supertrend: [
      ["period", "ATR length", "int", 1, 200],
      ["mult", "Factor", "float", 0.1, 20],
    ],
    psar: [
      ["step", "Start", "float", 0.001, 1.0],
      ["max", "Max", "float", 0.01, 1.0],
    ],
    donchian: [["period", "Length", "int", 2, 500]],
    keltner: [
      ["period", "Length", "int", 2, 500],
      ["mult", "Multiplier", "float", 0.1, 10],
    ],
  };

  const OVERLAYS = [
    ["EMA1", "ema", { period: 20 }, "#ffb838"],
    ["EMA2", "ema", { period: 50 }, "#a87ae8"],
    ["EMA3", "ema", { period: 100 }, "#40c7f2"],
    ["EMA4", "ema", { period: 200 }, "#f2f2f2"],
    ["SMA1", "sma", { period: 20 }, "#fa8cbf"],
    ["SMA2", "sma", { period: 50 }, "#8cd973"],
    ["SMA3", "sma", { period: 200 }, "#fae666"],
    ["WMA1", "wma", { period: 20 }, "#4de6cc"],
    ["HMA", "hma", { period: 21 }, "#33e0a6"],
    ["TEMA", "tema", { period: 20 }, "#f28c40"],
    ["DEMA", "dema", { period: 20 }, "#73bfff"],
    ["VWMA", "vwma", { period: 20 }, "#d9a633"],
    ["ALMA", "alma", { period: 9, sigma: 6.0, offset: 0.85 }, "#bf73f2"],
    ["MCGINLEY", "mcginley", { period: 14 }, "#66eb8c"],
    ["LINREG", "linreg", { period: 100 }, "#ffd133"],
    ["REGCHAN", "regchan", { period: 100, mult: 2.0 }, "#59b8fa"],
    ["PIVOTS", "pivots", {}, "#f2cc59"],
    ["ICHIMOKU", "ichimoku", { tenkan: 9, kijun: 26, senkou: 52 }, "#4dd1f2"],
    ["CHAND", "chandelier", { period: 22, mult: 3.0 }, "#f27399"],
    ["BB", "bb", { period: 20, mult: 2.0 }, "#338cff"],
    ["VWAP", "vwap", {}, "#ff7333"],
    ["ST", "supertrend", { period: 10, mult: 3.0 }, "#66cc80"],
    ["PSAR", "psar", { step: 0.02, max: 0.2 }, "#ffe64d"],
    ["DC", "donchian", { period: 20 }, "#8cbff2"],
    ["KC", "keltner", { period: 20, mult: 2.0 }, "#f299e6"],
  ];
  const OVERLAY_MAP = Object.fromEntries(OVERLAYS.map(([k, kind, d, c]) => [k, { kind, defaults: d, color: c }]));
  const BAND_KINDS = new Set(["bb", "donchian", "keltner", "regchan", "chandelier"]);

  const KIND_SERIES = {
    ema: [["v", null, 1.1]],
    sma: [["v", null, 1.1]],
    wma: [["v", null, 1.1]],
    hma: [["v", null, 1.2]],
    tema: [["v", null, 1.1]],
    dema: [["v", null, 1.1]],
    vwma: [["v", null, 1.1]],
    alma: [["v", null, 1.2]],
    mcginley: [["v", null, 1.2]],
    linreg: [["v", null, 1.3]],
    regchan: [["up", null, 1.0], ["low", null, 1.0], ["mid", null, 1.0]],
    pivots: [["p", null, 1.0], ["r1", GREEN, 0.9], ["s1", RED, 0.9], ["r2", GREEN, 0.8], ["s2", RED, 0.8]],
    ichimoku: [["tenkan", "#40bfff", 1.0], ["kijun", "#f27359", 1.0], ["senkou_a", GREEN, 0.9], ["senkou_b", RED, 0.9]],
    chandelier: [["long_stop", GREEN, 1.1], ["short_stop", RED, 1.1]],
    bb: [["up", null, 1.0], ["low", null, 1.0], ["mid", null, 0.8]],
    vwap: [["v", null, 1.1]],
    supertrend: [["up", GREEN, 1.4], ["dn", RED, 1.4]],
    psar: [["v", null, "dots"]],
    donchian: [["up", null, 1.0], ["low", null, 1.0], ["mid", null, 0.8]],
    keltner: [["up", null, 1.0], ["low", null, 1.0], ["mid", null, 0.8]],
  };

  const PANE_DEFS = {
    volume: { name: "Volume", params: [], defaults: {} },
    rsi: { name: "RSI", params: [["period", "Length", "int", 2, 200]], defaults: { period: 14 } },
    macd: { name: "MACD", params: [["fast", "Fast length", "int", 2, 200], ["slow", "Slow length", "int", 3, 500], ["signal", "Signal length", "int", 1, 200]], defaults: { fast: 12, slow: 26, signal: 9 } },
    stoch: { name: "Stoch", params: [["k", "%K length", "int", 1, 200], ["d", "%D smoothing", "int", 1, 100], ["smooth", "%K smoothing", "int", 1, 100]], defaults: { k: 14, d: 3, smooth: 3 } },
    stochrsi: { name: "Stoch RSI", params: [["rsi_len", "RSI length", "int", 2, 200], ["stoch_len", "Stoch length", "int", 2, 200], ["k", "%K smooth", "int", 1, 100], ["d", "%D smooth", "int", 1, 100]], defaults: { rsi_len: 14, stoch_len: 14, k: 3, d: 3 } },
    mfi: { name: "MFI", params: [["period", "Length", "int", 2, 200]], defaults: { period: 14 } },
    roc: { name: "ROC", params: [["period", "Length", "int", 1, 300]], defaults: { period: 12 } },
    mom: { name: "Momentum", params: [["period", "Length", "int", 1, 300]], defaults: { period: 10 } },
    uo: { name: "Ultimate Osc", params: [["p1", "Period 1", "int", 1, 100], ["p2", "Period 2", "int", 2, 200], ["p3", "Period 3", "int", 3, 300]], defaults: { p1: 7, p2: 14, p3: 28 } },
    trix: { name: "TRIX", params: [["period", "Length", "int", 1, 200]], defaults: { period: 15 } },
    ao: { name: "Awesome Osc", params: [["fast", "Fast len", "int", 1, 100], ["slow", "Slow len", "int", 2, 200]], defaults: { fast: 5, slow: 34 } },
    ac: { name: "Accelerator", params: [["fast", "Fast len", "int", 1, 100], ["slow", "Slow len", "int", 2, 200]], defaults: { fast: 5, slow: 34 } },
    ppo: { name: "PPO", params: [["fast", "Fast len", "int", 2, 200], ["slow", "Slow len", "int", 3, 500], ["signal", "Signal len", "int", 1, 200]], defaults: { fast: 12, slow: 26, signal: 9 } },
    apo: { name: "APO", params: [["fast", "Fast len", "int", 2, 200], ["slow", "Slow len", "int", 3, 500]], defaults: { fast: 12, slow: 26 } },
    dpo: { name: "DPO", params: [["period", "Length", "int", 2, 200]], defaults: { period: 20 } },
    cmo: { name: "CMO", params: [["period", "Length", "int", 2, 200]], defaults: { period: 14 } },
    adx: { name: "ADX / DMI", params: [["period", "DI length", "int", 2, 200], ["adx_len", "ADX smooth", "int", 1, 200]], defaults: { period: 14, adx_len: 14 } },
    aroon: { name: "Aroon", params: [["period", "Length", "int", 2, 200]], defaults: { period: 25 } },
    vortex: { name: "Vortex", params: [["period", "Length", "int", 2, 200]], defaults: { period: 14 } },
    tsi: { name: "TSI", params: [["long_p", "Long len", "int", 2, 300], ["short_p", "Short len", "int", 1, 200]], defaults: { long_p: 25, short_p: 13 } },
    cmf: { name: "CMF", params: [["period", "Length", "int", 2, 200]], defaults: { period: 20 } },
    adl: { name: "AD Line", params: [], defaults: {} },
    atr: { name: "ATR", params: [["period", "Length", "int", 1, 200]], defaults: { period: 14 } },
    cci: { name: "CCI", params: [["period", "Length", "int", 2, 300]], defaults: { period: 20 } },
    obv: { name: "OBV", params: [], defaults: {} },
    willr: { name: "Williams %R", params: [["period", "Length", "int", 2, 200]], defaults: { period: 14 } },
  };
  const PANE_ORDER = [
    "volume", "rsi", "macd", "stoch", "stochrsi", "mfi", "roc", "mom",
    "uo", "trix", "ao", "ac", "ppo", "apo", "dpo", "cmo", "adx", "aroon",
    "vortex", "tsi", "cmf", "adl", "atr", "cci", "obv", "willr", "off"
  ];

  const RSI_COLOR = "#9e80ff";
  const LINE_BLUE = "#408cff";
  const LINE_ORANGE = "#ffa640";
  const PANE_DRAW = {
    rsi: { lines: [["v", RSI_COLOR]], levels: [30, 70], fixed: [0, 100] },
    macd: { lines: [["macd", LINE_BLUE], ["sig", LINE_ORANGE]], hist: "hist", levels: [0], fixed: null },
    stoch: { lines: [["k", LINE_BLUE], ["d", LINE_ORANGE]], levels: [20, 80], fixed: [0, 100] },
    stochrsi: { lines: [["k", LINE_BLUE], ["d", LINE_ORANGE]], levels: [20, 80], fixed: [0, 100] },
    mfi: { lines: [["v", "#40d9a6"]], levels: [20, 80], fixed: [0, 100] },
    roc: { lines: [["v", LINE_BLUE]], levels: [0], fixed: null },
    mom: { lines: [["v", LINE_ORANGE]], levels: [0], fixed: null },
    uo: { lines: [["v", "#8cd159"]], levels: [30, 70], fixed: [0, 100] },
    trix: { lines: [["v", "#b880fa"]], levels: [0], fixed: null },
    ao: { lines: [], hist: "v", levels: [0], fixed: null },
    ac: { lines: [], hist: "v", levels: [0], fixed: null },
    ppo: { lines: [["ppo", LINE_BLUE], ["sig", LINE_ORANGE]], hist: "hist", levels: [0], fixed: null },
    apo: { lines: [["v", LINE_BLUE]], levels: [0], fixed: null },
    dpo: { lines: [["v", "#f2b840"]], levels: [0], fixed: null },
    cmo: { lines: [["v", "#40ccf2"]], levels: [-50, 50], fixed: [-100, 100] },
    adx: { lines: [["adx", "#fad140"], ["plus_di", GREEN], ["minus_di", RED]], levels: [25], fixed: [0, 100] },
    aroon: { lines: [["up", GREEN], ["down", RED]], levels: [50], fixed: [0, 100] },
    vortex: { lines: [["vi_plus", GREEN], ["vi_minus", RED]], levels: [1.0], fixed: null },
    tsi: { lines: [["tsi", LINE_BLUE], ["sig", LINE_ORANGE]], levels: [0], fixed: null },
    cmf: { lines: [["v", "#4de0b8"]], levels: [-0.2, 0.0, 0.2], fixed: [-1.0, 1.0] },
    adl: { lines: [["v", "#73ccf2"]], levels: [], fixed: null },
    atr: { lines: [["v", "#f29940"]], levels: [], fixed: null },
    cci: { lines: [["v", "#4dcce6"]], levels: [-100, 100], fixed: null },
    obv: { lines: [["v", "#66d980"]], levels: [], fixed: null },
    willr: { lines: [["v", "#f280b3"]], levels: [-80, -20], fixed: [-100, 0] },
  };

  const DRAWING_TOOLS = [
    ["trendline", "Trendline", "Lines & Trend", 2],
    ["ray", "Ray", "Lines & Trend", 2],
    ["extended_line", "Extended Line", "Lines & Trend", 2],
    ["info_line", "Info Line", "Lines & Trend", 2],
    ["trend_angle", "Trend Angle", "Lines & Trend", 2],
    ["arrow", "Arrow", "Lines & Trend", 2],
    ["hline", "Horizontal Line", "Lines & Trend", 1],
    ["hray", "Horizontal Ray", "Lines & Trend", 1],
    ["vline", "Vertical Line", "Lines & Trend", 1],
    ["crossline", "Crossline", "Lines & Trend", 1],
    ["parallel_channel", "Parallel Channel", "Lines & Trend", 3],
    ["reg_trend", "Regression Trend", "Lines & Trend", 2],
    ["anchored_vwap", "Anchored VWAP", "Lines & Trend", 1],
    ["flat_top_bottom", "Flat Top/Bottom", "Lines & Trend", 2],
    ["disjoint_channel", "Disjoint Channel", "Lines & Trend", 3],
    ["fib_retracement", "Fib Retracement", "Fib & Gann", 2],
    ["fib_extension", "Fib Extension", "Fib & Gann", 3],
    ["fib_channel", "Fib Channel", "Fib & Gann", 3],
    ["pitchfork", "Pitchfork", "Fib & Gann", 3],
    ["schiff_pitchfork", "Schiff Pitchfork", "Fib & Gann", 3],
    ["gann_box", "Gann Box", "Fib & Gann", 2],
    ["gann_fan", "Gann Fan", "Fib & Gann", 2],
    ["fib_timezone", "Fib Time Zone", "Fib & Gann", 2],
    ["fib_circles", "Fib Circles", "Fib & Gann", 2],
    ["mod_schiff_pitchfork", "Mod Schiff Fork", "Fib & Gann", 3],
    ["inside_pitchfork", "Inside Pitchfork", "Fib & Gann", 3],
    ["gann_square_fixed", "Gann Sq Fixed", "Fib & Gann", 2],
    ["gann_square", "Gann Square", "Fib & Gann", 2],
    ["fib_speed_fan", "Fib Speed Fan", "Fib & Gann", 2],
    ["fib_trend_time", "Trend Fib Time", "Fib & Gann", 3],
    ["rectangle", "Rectangle", "Shapes & Annotations", 2],
    ["circle", "Circle", "Shapes & Annotations", 2],
    ["ellipse", "Ellipse", "Shapes & Annotations", 2],
    ["triangle", "Triangle", "Shapes & Annotations", 3],
    ["polyline", "Polyline", "Shapes & Annotations", 4],
    ["brush", "Brush", "Shapes & Annotations", 2],
    ["text", "Text", "Shapes & Annotations", 1],
    ["note", "Note", "Shapes & Annotations", 1],
    ["callout", "Callout", "Shapes & Annotations", 2],
    ["price_label", "Price Label", "Shapes & Annotations", 1],
    ["arrow_marker", "Arrow Marker", "Shapes & Annotations", 1],
    ["flag_mark", "Flag Mark", "Shapes & Annotations", 1],
    ["highlighter", "Highlighter", "Shapes & Annotations", 2],
    ["anchored_note", "Anchored Note", "Shapes & Annotations", 1],
    ["signpost", "Signpost", "Shapes & Annotations", 1],
    ["head_shoulders", "Head & Shoulders", "Patterns, Measure & Position", 5],
    ["abcd", "ABCD", "Patterns, Measure & Position", 4],
    ["xabcd", "XABCD", "Patterns, Measure & Position", 5],
    ["elliott_wave", "Elliott Wave", "Patterns, Measure & Position", 5],
    ["long_pos", "Long Position", "Patterns, Measure & Position", 2],
    ["short_pos", "Short Position", "Patterns, Measure & Position", 2],
    ["price_range", "Price Range", "Patterns, Measure & Position", 2],
    ["date_range", "Date Range", "Patterns, Measure & Position", 2],
    ["date_price_range", "Date & Price Range", "Patterns, Measure & Position", 2],
    ["pos_forecast", "Position Forecast", "Patterns, Measure & Position", 2],
    ["fixed_vol_profile", "Fixed Range Vol", "Patterns, Measure & Position", 2],
  ];
  const DRAWING_TOOL_MAP = Object.fromEntries(DRAWING_TOOLS.map(([k, label, cat, pts]) => [k, { label, cat, pts }]));
  const DRAWING_CATEGORIES = [
    "Lines & Trend",
    "Fib & Gann",
    "Shapes & Annotations",
    "Patterns, Measure & Position",
  ];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    return [
      parseInt(h.slice(0, 2), 16) / 255,
      parseInt(h.slice(2, 4), 16) / 255,
      parseInt(h.slice(4, 6), 16) / 255,
    ];
  }
  function rgbToHex(r, g, b) {
    const to2 = (x) => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, "0");
    return `#${to2(r)}${to2(g)}${to2(b)}`;
  }
  function mixHex(hexA, hexB, t) {
    const a = hexToRgb(hexA), b = hexToRgb(hexB);
    return rgbToHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
  }
  function hexWithAlpha(hex, alpha) {
    const [r, g, b] = hexToRgb(hex);
    return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${alpha})`;
  }

  function applyTheme(bgHex) {
    const [r, g, b] = hexToRgb(bgHex);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    let text, panel, grid;
    if (lum < 0.5) {
      text = "#d1d4dc";
      panel = mixHex(bgHex, "#ffffff", 0.07);
      grid = mixHex(bgHex, "#ffffff", 0.14);
    } else {
      text = "#1a1f29";
      panel = mixHex(bgHex, "#000000", 0.07);
      grid = mixHex(bgHex, "#000000", 0.14);
    }
    const muted = mixHex(text, bgHex, 0.45);
    THEME = { bg: bgHex, panel, grid, text, muted };
    const root = document.documentElement.style;
    root.setProperty("--bg", THEME.bg);
    root.setProperty("--panel", THEME.panel);
    root.setProperty("--grid", THEME.grid);
    root.setProperty("--text", THEME.text);
    root.setProperty("--muted", THEME.muted);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", THEME.bg);
  }

  function paneLabel(key, p) {
    if (key === "off") return "Off";
    const name = PANE_DEFS[key].name;
    if (["rsi", "mfi", "roc", "mom", "trix", "dpo", "cmo", "aroon", "vortex", "cmf", "atr", "cci", "willr"].includes(key)) {
      return `${name} ${p.period}`;
    }
    if (["macd", "ppo"].includes(key)) return `${name} ${p.fast},${p.slow},${p.signal}`;
    if (key === "stoch") return `${name} ${p.k},${p.d},${p.smooth}`;
    if (key === "uo") return `${name} ${p.p1},${p.p2},${p.p3}`;
    if (key === "stochrsi") return `${name} ${p.rsi_len},${p.stoch_len},${p.k},${p.d}`;
    if (["ao", "ac", "apo"].includes(key)) return `${name} ${p.fast},${p.slow}`;
    if (key === "adx") return `${name} ${p.period},${p.adx_len}`;
    if (key === "tsi") return `${name} ${p.long_p},${p.short_p}`;
    return name;
  }

  function formatPrice(val) {
    const v = Number(val);
    if (!Number.isFinite(v)) return "--";
    if (Math.abs(v) >= 1000) return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (Math.abs(v) >= 1) return v.toFixed(4);
    return v.toFixed(6);
  }

  function formatVolume(val) {
    const v = Number(val);
    if (v >= 1e9) return (v / 1e9).toFixed(2) + "B";
    if (v >= 1e6) return (v / 1e6).toFixed(2) + "M";
    if (v >= 1e3) return (v / 1e3).toFixed(2) + "K";
    return v.toFixed(2);
  }

  function fmtCountdown(sec) {
    let s = Math.max(0, Math.floor(sec));
    const d = Math.floor(s / 86400); s %= 86400;
    const h = Math.floor(s / 3600); s %= 3600;
    const m = Math.floor(s / 60); const sc = s % 60;
    const p2 = (n) => String(n).padStart(2, "0");
    if (d > 0) return `${d}d ${p2(h)}h`;
    if (h > 0) return `${h}:${p2(m)}:${p2(sc)}`;
    return `${p2(m)}:${p2(sc)}`;
  }

  const DISPLAY_TZ_OFFSET_SEC = 8 * 3600;

  function formatTimeLabel(tsSec, isDaily) {
    const d = new Date((tsSec + DISPLAY_TZ_OFFSET_SEC) * 1000);
    const yyyy = d.getUTCFullYear();
    const yy = String(yyyy).slice(-2);
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    if (isDaily) return `${yyyy}-${mm}-${dd}`;
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const mi = String(d.getUTCMinutes()).padStart(2, "0");
    return `${yy}-${mm}-${dd} ${hh}:${mi}`;
  }

  function formatUtc8Full(tsSec) {
    const d = new Date((tsSec + DISPLAY_TZ_OFFSET_SEC) * 1000);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const mi = String(d.getUTCMinutes()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd} ${hh}:${mi} UTC+8`;
  }

  const PREFS_KEY = "mexc_chart_secure_v4";
  const CACHE_SALT = "MEXC_CHART_INTEGRITY_2026_V4";
  const IDB_NAME = "mexc_chart_vault";
  const IDB_STORE = "snapshots";

  const state = {
    symbol: "ZEC_USDT",
    interval: "Min15",
    coins: [{ symbol: "ZEC_USDT", label: "ZECUSDT.P", base: "ZEC" }],

    candles: [],
    dataKey: null,
    rightIdx: 0,
    viewCount: 80,
    following: true,

    restoredView: null,

    autoScale: true,
    manLow: null,
    manHigh: null,
    range: null,
    dispRange: null,

    historyDone: false,

    activeOverlays: new Set(["EMA1", "EMA2"]),
    pane: "volume",
    params: {},
    colors: {},
    indData: {},
    paneData: [],

    lastPrice: null,

    newsEnabled: true,
    rawNewsItems: [],
    newsItems: [],
    newsMarkers: [],
    newsHitboxes: [],

    crosshairActive: false,
    crosshairIndex: null,
    crosshairY: 0,

    drawingsBySymbol: {},
    activeDrawTool: null,
    draftPoints: [],
    draftPreviewPoint: null,
    selectedDrawingIdx: null,
    wasAlreadySelected: false,
    draggingDrawing: false,
    draggingHandleId: null,
    draggingAnchorIdx: null,
    dragMoved: false,
    dragLastTime: 0,
    dragLastPrice: 0,

    superCoinOpen: false,
    superCoinCoins: [],
    superCoinVersion: null,
    superCoinUpdatedAt: 0,
    superCoinUpdatedIso: "",
    superCoinStale: false,
    superCoinGlowUntil: 0,
    superCoinLastFetchMs: 0,

    uiScale: 1.0,
    bgCustom: false,
  };

  for (const [k, _kind, defaults, color] of OVERLAYS) {
    state.params[k] = { ...defaults };
    state.colors[k] = color;
  }
  for (const [k, spec] of Object.entries(PANE_DEFS)) {
    state.params[k] = { ...spec.defaults };
  }

  const symbolState = new SymbolChartStateManager(state.symbol, {
    defaultOverlays: ["EMA1", "EMA2"],
    defaultPane: "volume",
    defaultParams: state.params,
    defaultColors: state.colors,
  });

  const newsPopup = new NewsCirclePopupController({
    greenColor: GREEN,
    redColor: RED,
    mutedColor: THEME.muted,
    formatUtc8Full,
    onCloseAllPopups: (exceptId) => closeAllPopups(exceptId),
  });

  function syncStateFromSymbolManager(sym = state.symbol) {
    const snap = symbolState.switchSymbol(sym);
    state.symbol = snap.symbol;
    state.drawingsBySymbol[snap.symbol] = snap.drawings;
    state.activeOverlays = new Set(
      (snap.indicators.activeOverlays || []).filter((k) => k in OVERLAY_MAP)
    );
    if (snap.indicators.pane && PANE_ORDER.includes(snap.indicators.pane)) {
      state.pane = snap.indicators.pane;
    }
    for (const [k, p] of Object.entries(snap.indicators.params || {})) {
      if (state.params[k] && p && typeof p === "object") {
        state.params[k] = { ...state.params[k], ...p };
      }
    }
    for (const [k, c] of Object.entries(snap.indicators.colors || {})) {
      if (k in state.colors && typeof c === "string") {
        state.colors[k] = c;
      }
    }
  }

  function persistSymbolIndicators() {
    symbolState.setIndicators(
      {
        activeOverlays: Array.from(state.activeOverlays),
        pane: state.pane,
        params: state.params,
        colors: state.colors,
      },
      state.symbol
    );
  }

  function getDrawings() {
    const list = symbolState.getDrawings(state.symbol);
    state.drawingsBySymbol[state.symbol] = list;
    return list;
  }

  syncStateFromSymbolManager(state.symbol);

  function isValidCandleRow(r) {
    return !!r && Number.isFinite(r.time) && Number.isFinite(r.open) && Number.isFinite(r.high) &&
      Number.isFinite(r.low) && Number.isFinite(r.close);
  }

  function computeIntegrityHash(str) {
    let h1 = 0x811c9dc5, h2 = 0x1b873593;
    const full = CACHE_SALT + "|" + str;
    for (let i = 0; i < full.length; i++) {
      const c = full.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= c + (i & 0xff);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return ((h1 >>> 0).toString(16).padStart(8, "0")) + ((h2 >>> 0).toString(16).padStart(8, "0"));
  }

  function sealPayload(obj) {
    const json = JSON.stringify(obj);
    const sig = computeIntegrityHash(json);
    const bytes = new TextEncoder().encode(json);
    const keyBytes = new TextEncoder().encode(CACHE_SALT);
    const masked = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      masked[i] = bytes[i] ^ keyBytes[i % keyBytes.length];
    }
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < masked.length; i += chunk) {
      bin += String.fromCharCode.apply(null, masked.subarray(i, i + chunk));
    }
    return JSON.stringify({ v: 4, sig, blob: btoa(bin) });
  }

  function unsealPayload(raw) {
    if (!raw || typeof raw !== "string") return null;
    const envelope = JSON.parse(raw);
    if (!envelope || envelope.v !== 4 || typeof envelope.sig !== "string" || typeof envelope.blob !== "string") {
      return null;
    }
    const bin = atob(envelope.blob);
    const masked = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) masked[i] = bin.charCodeAt(i);
    const keyBytes = new TextEncoder().encode(CACHE_SALT);
    const bytes = new Uint8Array(masked.length);
    for (let i = 0; i < masked.length; i++) {
      bytes[i] = masked[i] ^ keyBytes[i % keyBytes.length];
    }
    const json = new TextDecoder().decode(bytes);
    if (computeIntegrityHash(json) !== envelope.sig) {
      return null;
    }
    return JSON.parse(json);
  }

  function writeIdbBackup(sealedStr) {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) {
          req.result.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const tx = req.result.transaction(IDB_STORE, "readwrite");
          tx.objectStore(IDB_STORE).put(sealedStr, PREFS_KEY);
        } catch (_) {}
      };
    } catch (_) {}
  }

  function readIdbBackup() {
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(IDB_STORE)) {
            req.result.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => {
          try {
            const tx = req.result.transaction(IDB_STORE, "readonly");
            const getReq = tx.objectStore(IDB_STORE).get(PREFS_KEY);
            getReq.onsuccess = () => resolve(getReq.result || null);
            getReq.onerror = () => resolve(null);
          } catch (_) { resolve(null); }
        };
        req.onerror = () => resolve(null);
      } catch (_) { resolve(null); }
    });
  }

  function buildSnapshotObject(includeMarketData = true) {
    const rightTs = state.candles.length > 0 ? barToTime(state.rightIdx) : (state.restoredView?.rightTs ?? null);
    const snap = {
      savedAt: Date.now(),
      symbol: state.symbol,
      interval: state.interval,
      active: Array.from(state.activeOverlays),
      pane: state.pane,
      params: state.params,
      colors: state.colors,
      bg: state.bgCustom ? THEME.bg : null,
      newsEnabled: state.newsEnabled,
      superCoinOpen: state.superCoinOpen,
      drawingsBySymbol: state.drawingsBySymbol,
      view: {
        viewCount: state.viewCount,
        rightTs,
        following: state.following,
        autoScale: state.autoScale,
        manLow: state.manLow,
        manHigh: state.manHigh,
      },
      marketCache: null,
    };

    if (includeMarketData && state.candles.length > 0) {
      const cachedCandles = state.candles.slice(-600);
      const minCachedTs = cachedCandles[0].time;
      const cachedIndData = {};
      for (const key of state.activeOverlays) {
        const arr = state.indData[key];
        if (Array.isArray(arr) && arr.length > 0) {
          cachedIndData[key] = arr.filter((r) => r && r.time >= minCachedTs);
        }
      }
      const cachedPaneData = Array.isArray(state.paneData)
        ? state.paneData.filter((r) => r && r.time >= minCachedTs)
        : [];
      snap.marketCache = {
        key: `${state.symbol}:${state.interval}`,
        candles: cachedCandles,
        indData: cachedIndData,
        paneData: cachedPaneData,
        rawNewsItems: state.rawNewsItems.slice(0, 30),
        lastPrice: state.lastPrice,
      };
    }
    return snap;
  }

  let saveTimer = null;
  function scheduleSavePrefs() {
    if (saveTimer !== null) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      if (typeof requestIdleCallback === "function") {
        requestIdleCallback(() => savePrefs(), { timeout: 1500 });
      } else {
        savePrefs();
      }
    }, 1000);
  }

  function savePrefs() {
    symbolState.setDrawings(getDrawings(), state.symbol);
    persistSymbolIndicators();
    let sealed = null;
    try {
      sealed = sealPayload(buildSnapshotObject(true));
      localStorage.setItem(PREFS_KEY, sealed);
    } catch (_) {
      try {
        sealed = sealPayload(buildSnapshotObject(false));
        localStorage.setItem(PREFS_KEY, sealed);
      } catch (__) {}
    }
    if (sealed) {
      writeIdbBackup(sealed);
    }
  }

  function applyLoadedSnapshot(data, hydrateCandles = true) {
    if (!data || typeof data !== "object") return false;
    if (typeof data.symbol === "string" && /^[A-Za-z0-9_]{1,40}$/.test(data.symbol)) {
      state.symbol = data.symbol;
    }
    if (typeof data.interval === "string" && data.interval in INTERVAL_SECONDS) {
      state.interval = data.interval;
    }
    if (Array.isArray(data.active)) {
      state.activeOverlays = new Set(data.active.filter((k) => k in OVERLAY_MAP));
    }
    if (data.pane && PANE_ORDER.includes(data.pane)) {
      state.pane = data.pane;
    }
    if (data.params && typeof data.params === "object") {
      for (const [k, v] of Object.entries(data.params)) {
        if (state.params[k] && typeof v === "object") {
          state.params[k] = { ...state.params[k], ...v };
        }
      }
    }
    if (data.colors && typeof data.colors === "object") {
      for (const [k, v] of Object.entries(data.colors)) {
        if (k in state.colors && typeof v === "string") {
          state.colors[k] = v;
        }
      }
    }
    if (data.bg && typeof data.bg === "string" && data.bg.startsWith("#")) {
      state.bgCustom = true;
      applyTheme(data.bg);
    }
    if (typeof data.newsEnabled === "boolean") {
      state.newsEnabled = data.newsEnabled;
    }
    if (typeof data.superCoinOpen === "boolean") {
      state.superCoinOpen = data.superCoinOpen;
    }
    if (data.drawingsBySymbol && typeof data.drawingsBySymbol === "object") {
      symbolState.importDrawingsMap(data.drawingsBySymbol);
      for (const [sym, list] of Object.entries(data.drawingsBySymbol)) {
        if (Array.isArray(list)) {
          const normSym = normalizeSymbol(sym);
          state.drawingsBySymbol[normSym] = symbolState.getDrawings(normSym);
        }
      }
    }
    symbolState.importIndicatorsForSymbol(state.symbol, {
      activeOverlays: Array.from(state.activeOverlays),
      pane: state.pane,
      params: state.params,
      colors: state.colors,
    });
    syncStateFromSymbolManager(state.symbol);
    if (data.view && typeof data.view === "object") {
      state.restoredView = data.view;
    }

    const mc = data.marketCache;
    if (hydrateCandles && mc && mc.key === `${state.symbol}:${state.interval}` && Array.isArray(mc.candles) && mc.candles.length > 0) {
      state.candles = mc.candles.filter(isValidCandleRow).map((r) => (Number.isFinite(r.volume) ? r : { ...r, volume: 0 }));
      state.dataKey = mc.key;
      state.indData = mc.indData && typeof mc.indData === "object" ? mc.indData : {};
      state.paneData = Array.isArray(mc.paneData) ? mc.paneData : [];
      state.rawNewsItems = Array.isArray(mc.rawNewsItems) ? mc.rawNewsItems : [];
      if (Number.isFinite(mc.lastPrice)) {
        state.lastPrice = mc.lastPrice;
      }
      if (state.restoredView) {
        const rv = state.restoredView;
        state.viewCount = Number.isFinite(rv.viewCount) ? rv.viewCount : 80;
        if (rv.following || !Number.isFinite(rv.rightTs)) {
          state.rightIdx = state.candles.length - 1 + PAD_BARS;
          state.following = true;
        } else {
          const n = state.candles.length;
          const tfSec = INTERVAL_SECONDS[state.interval] || 900;
          const tFirst = state.candles[0].time;
          const tLast = state.candles[n - 1].time;
          if (rv.rightTs <= tFirst) state.rightIdx = (rv.rightTs - tFirst) / tfSec;
          else if (rv.rightTs >= tLast) state.rightIdx = (n - 1) + (rv.rightTs - tLast) / tfSec;
          else {
            let lo = 0, hi = n - 2, idx = 0;
            while (lo <= hi) {
              const mid = (lo + hi) >> 1;
              if (state.candles[mid].time <= rv.rightTs) { idx = mid; lo = mid + 1; }
              else hi = mid - 1;
            }
            const span = Math.max(1, state.candles[idx + 1].time - state.candles[idx].time);
            state.rightIdx = idx + (rv.rightTs - state.candles[idx].time) / span;
          }
          state.following = false;
        }
        if (rv.autoScale === false && Number.isFinite(rv.manLow) && Number.isFinite(rv.manHigh) && rv.manHigh > rv.manLow) {
          state.autoScale = false;
          state.manLow = rv.manLow;
          state.manHigh = rv.manHigh;
        }
      }
    }
    return true;
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const unsealed = unsealPayload(raw);
        if (unsealed && applyLoadedSnapshot(unsealed, true)) return true;
      }
      const legacy = localStorage.getItem("mexc_chart_prefs_v3") || localStorage.getItem("mexc_chart_prefs_v2");
      if (legacy) {
        return applyLoadedSnapshot(JSON.parse(legacy), false);
      }
    } catch (_) {}
    return false;
  }

  const loadedFromSync = loadPrefs();
  if (!loadedFromSync) {
    readIdbBackup().then((sealed) => {
      if (!sealed) return;
      try {
        const unsealed = unsealPayload(sealed);
        if (unsealed && applyLoadedSnapshot(unsealed, state.candles.length === 0)) {
          try { localStorage.setItem(PREFS_KEY, sealed); } catch (_) {}
          refreshAutoBtn();
          clampView();
          mapNewsToBars();
          syncSuperCoinUi();
          requestDraw();
        }
      } catch (_) {}
    });
  }

  window.addEventListener("pagehide", savePrefs);
  window.addEventListener("beforeunload", savePrefs);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") savePrefs();
  });

  const canvas = document.getElementById("chart-canvas");
  const ctx = canvas.getContext("2d");
  const chartContainer = document.getElementById("chart-container");

  function updateResponsiveScale() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const s = clamp(Math.min(w / 560, h / 300), 0.78, 1.2);
    state.uiScale = s;
    document.documentElement.style.setProperty("--ui", s.toFixed(3));
    const dpr = window.devicePixelRatio || 1;
    const rect = chartContainer.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    positionSuperCoinTable();
    requestDraw();
  }
  window.addEventListener("resize", updateResponsiveScale);

  function getGeometry() {
    const rect = chartContainer.getBoundingClientRect();
    const W = rect.width;
    const H = rect.height;
    const s = state.uiScale;
    const axisW = clamp(W * 0.085, 54, 80);
    const left = 9;
    const right = Math.max(left + 20, W - axisW);
    const timeBand = 24 * s;
    const paneOn = state.pane !== "off";
    const paneTotal = paneOn ? Math.max(36, H * 0.18) : 0;

    let priceTop = 52 * s;
    let priceBottom, paneTop, paneBottom;
    if (paneOn) {
      priceBottom = H - timeBand - paneTotal - 8;
      paneTop = priceBottom + 7;
      paneBottom = H - timeBand - 2;
    } else {
      priceBottom = H - timeBand - 4;
      paneTop = priceBottom;
      paneBottom = priceBottom;
    }
    priceBottom = Math.max(priceTop + 20, priceBottom);

    return {
      W, H, left, right,
      width: Math.max(1, right - left),
      priceTop,
      priceBottom,
      priceHeight: Math.max(1, priceBottom - priceTop),
      paneTop,
      paneBottom,
      paneHeight: Math.max(1, paneBottom - paneTop),
      paneOn,
      axisW,
    };
  }

  function getSlot(g) {
    return g.width / Math.max(1, state.viewCount);
  }

  function clampView() {
    const count = state.candles.length;
    if (count === 0) return;
    let maxCount = MAX_VISIBLE;
    if (state.historyDone) {
      maxCount = Math.min(maxCount, Math.max(MIN_VISIBLE, count * 1.3 + PAD_BARS));
    }
    state.viewCount = clamp(state.viewCount, Math.min(MIN_VISIBLE, count), maxCount);
    const low = Math.min(0.3 * state.viewCount, count - 1);
    const high = count - 1 + 0.5 * state.viewCount;
    state.rightIdx = clamp(state.rightIdx, low, high);
    state.following = state.rightIdx >= count - 0.5;
  }

  function rowAt(arr, i) {
    if (!Array.isArray(arr) || arr.length === 0) return undefined;
    if (!Array.isArray(state.candles) || i < 0 || i >= state.candles.length) return undefined;
    const c = state.candles[i];
    if (!c || !Number.isFinite(c.time)) return undefined;
    const direct = arr[i];
    if (direct && direct.time === c.time) return direct;
    let lo = 0, hi = arr.length - 1, closest = arr[0];
    let bestDiff = Math.abs((arr[0]?.time ?? c.time) - c.time);
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const row = arr[mid];
      if (!row || !Number.isFinite(row.time)) { lo = mid + 1; continue; }
      const diff = Math.abs(row.time - c.time);
      if (diff < bestDiff) { bestDiff = diff; closest = row; }
      if (row.time === c.time) return row;
      if (row.time < c.time) lo = mid + 1; else hi = mid - 1;
    }
    const tfSec = INTERVAL_SECONDS[state.interval] || 900;
    return bestDiff <= tfSec ? closest : undefined;
  }

  function barToTime(bar) {
    const n = state.candles.length;
    const tfSec = INTERVAL_SECONDS[state.interval] || 900;
    if (n === 0) return Math.floor(Date.now() / 1000) + bar * tfSec;
    if (bar <= 0) {
      return state.candles[0].time + bar * tfSec;
    }
    if (bar >= n - 1) {
      return state.candles[n - 1].time + (bar - (n - 1)) * tfSec;
    }
    const i0 = Math.floor(bar);
    const frac = bar - i0;
    const t0 = state.candles[i0].time;
    const t1 = state.candles[i0 + 1].time;
    return t0 + frac * (t1 - t0);
  }

  function timeToBar(ts) {
    const n = state.candles.length;
    const tfSec = INTERVAL_SECONDS[state.interval] || 900;
    if (n === 0) return 0;
    const tFirst = state.candles[0].time;
    if (ts <= tFirst) {
      return (ts - tFirst) / tfSec;
    }
    const tLast = state.candles[n - 1].time;
    if (ts >= tLast) {
      return (n - 1) + (ts - tLast) / tfSec;
    }
    let lo = 0, hi = n - 2, idx = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (state.candles[mid].time <= ts) {
        idx = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    const t0 = state.candles[idx].time;
    const t1 = state.candles[idx + 1].time;
    const span = Math.max(1, t1 - t0);
    return idx + (ts - t0) / span;
  }

  function xToBar(x, g) {
    return state.rightIdx + 0.5 - (g.right - x) / Math.max(getSlot(g), 1e-6);
  }
  function barToX(bar, g) {
    return g.right - (state.rightIdx - bar + 0.5) * getSlot(g);
  }
  function xToTime(x, g) {
    return barToTime(xToBar(x, g));
  }
  function timeToX(ts, g) {
    return barToX(timeToBar(ts), g);
  }
  function yToPrice(y, g) {
    if (!state.range) return 0;
    const [lo, hi] = state.range;
    return lo + ((g.priceBottom - y) / Math.max(1, g.priceHeight)) * (hi - lo);
  }
  function priceToY(price, g) {
    if (!state.range) return g.priceBottom;
    const [lo, hi] = state.range;
    const span = Math.max(hi - lo, 1e-12);
    return g.priceBottom - ((price - lo) / span) * g.priceHeight;
  }

  function makeDrawingMapper(g) {
    return {
      timeToX: (ts) => timeToX(ts, g),
      priceToY: (pr) => priceToY(pr, g),
      xToTime: (x) => xToTime(x, g),
      yToPrice: (y) => yToPrice(y, g),
    };
  }

  function refreshAutoBtn() {
    const btn = document.getElementById("auto-btn");
    if (btn) btn.className = state.autoScale ? "btn-primary" : "btn-panel";
  }

  function setAutoScale(flag, persist = true) {
    if (flag) {
      state.autoScale = true;
      state.manLow = null;
      state.manHigh = null;
    } else if (state.autoScale && state.range) {
      [state.manLow, state.manHigh] = state.range;
      state.autoScale = false;
    }
    refreshAutoBtn();
    if (persist) scheduleSavePrefs();
    requestDraw();
  }

  function setManualRange(lo, hi) {
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return;
    const span = hi - lo;
    const mid = (hi + lo) / 2;
    if (span <= Math.max(Math.abs(mid) * 1e-9, 1e-12)) return;
    if (span > Math.max(Math.abs(mid), 1e-9) * 1e4) return;
    state.manLow = lo;
    state.manHigh = hi;
    state.autoScale = false;
    refreshAutoBtn();
    scheduleSavePrefs();
    requestDraw();
  }

  function scalePriceAxis(factor) {
    if (state.autoScale && state.range) {
      [state.manLow, state.manHigh] = state.range;
      state.autoScale = false;
      refreshAutoBtn();
    }
    if (state.manLow === null) return;
    const mid = (state.manLow + state.manHigh) / 2;
    setManualRange(mid - (mid - state.manLow) * factor, mid + (state.manHigh - mid) * factor);
  }

  function selectCurrentAndFutureNews(items, futureCount = 5) {
    if (!items || items.length === 0) return [];
    const nowSec = Math.floor(Date.now() / 1000);
    const ordered = [...items].sort((a, b) => a.timestamp - b.timestamp);
    const pastOrNow = ordered.filter((x) => x.timestamp <= nowSec);
    const future = ordered.filter((x) => x.timestamp > nowSec);
    const selected = [];
    if (pastOrNow.length > 0) selected.push(pastOrNow[pastOrNow.length - 1]);
    selected.push(...future.slice(0, futureCount));
    return selected;
  }

  function mapNewsToBars() {
    state.newsItems = selectCurrentAndFutureNews(state.rawNewsItems, 5);
    state.newsMarkers = [];
    if (state.newsItems.length === 0) return;

    const tfSec = INTERVAL_SECONDS[state.interval] || 900;
    const buckets = new Map();
    for (const item of state.newsItems) {
      const alignedTs = Math.floor(item.timestamp / tfSec) * tfSec;
      if (!buckets.has(alignedTs)) buckets.set(alignedTs, []);
      buckets.get(alignedTs).push(item);
    }
    for (const [time, items] of buckets.entries()) {
      items.sort((a, b) => a.timestamp - b.timestamp);
      state.newsMarkers.push({ time, items });
    }
    state.newsMarkers.sort((a, b) => a.time - b.time);
  }

  let drawPending = false;
  function requestDraw() {
    if (drawPending) return;
    drawPending = true;
    requestAnimationFrame(drawChart);
  }

  function drawCanvasTag(text, x, y, color, bg) {
    if (!text) return;
    const s = state.uiScale;
    ctx.font = `700 ${Math.round(9.5 * s)}px system-ui, sans-serif`;
    const m = ctx.measureText(text);
    const padX = 4 * s, padY = 2 * s;
    const bw = m.width + padX * 2;
    const bh = 14 * s;
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(x, y - bh + padY, bw, bh);
    }
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(text, x + padX, y);
  }

  function applyLineDash(style, s) {
    if (style === "Dashed") ctx.setLineDash([5 * s, 3 * s]);
    else if (style === "Dotted") ctx.setLineDash([1.5 * s, 3 * s]);
    else ctx.setLineDash([]);
  }

  function drawSingleDrawing(d, g, isSelected) {
    const ptsRaw = d.points || [];
    if (ptsRaw.length === 0 || d.visible === false) return;
    const s = state.uiScale;
    const col = d.color || "#000000";
    const w = (d.width || 1.0) * s;
    const tool = d.type || "trendline";
    const style = d.line_style || "Solid";

    const barPts = ptsRaw.map((p) => timeToBar(p.time));
    const screenPts = ptsRaw.map((p, idx) => [barToX(barPts[idx], g), priceToY(p.price, g)]);
    const [x0, y0] = screenPts[0];
    const [x1, y1] = screenPts[screenPts.length - 1];
    const p0 = ptsRaw[0].price;
    const p1 = ptsRaw[ptsRaw.length - 1].price;

    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = w;
    ctx.globalAlpha = isSelected ? 0.96 : 0.88;
    applyLineDash(style, s);

    const seg = (ax, ay, bx, by) => {
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    };

    if (tool === "hline") {
      seg(g.left, y0, g.right, y0);
      drawCanvasTag(`H-Line ${formatPrice(p0)}`, g.left + 4, y0 - 3, col, hexWithAlpha(THEME.panel, 0.85));
    } else if (tool === "hray") {
      seg(Math.max(g.left, x0), y0, g.right, y0);
      drawCanvasTag(`H-Ray ${formatPrice(p0)}`, Math.max(g.left, x0) + 4, y0 - 3, col, hexWithAlpha(THEME.panel, 0.85));
    } else if (tool === "vline") {
      seg(x0, g.priceTop, x0, g.priceBottom);
      drawCanvasTag("V-Line", x0 + 3, g.priceTop + 16, col, hexWithAlpha(THEME.panel, 0.85));
    } else if (tool === "crossline") {
      seg(g.left, y0, g.right, y0);
      seg(x0, g.priceTop, x0, g.priceBottom);
    } else if (tool === "anchored_vwap") {
      const startB = clamp(Math.round(barPts[0]), 0, state.candles.length - 1);
      const endB = clamp(Math.round(state.rightIdx), 0, state.candles.length - 1);
      if (state.candles.length > 0 && startB <= endB) {
        let cumV = 0, cumPV = 0;
        ctx.beginPath();
        for (let b = startB; b <= endB; b++) {
          const c = state.candles[b];
          const tp = (c.high + c.low + c.close) / 3;
          cumV += c.volume;
          cumPV += tp * c.volume;
          const vw = cumV > 0 ? cumPV / cumV : tp;
          const sx = barToX(b, g), sy = priceToY(vw, g);
          if (b === startB) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.lineWidth = Math.max(1.5 * s, w);
        ctx.stroke();
      }
      ctx.setLineDash([4 * s, 3 * s]);
      seg(x0, g.priceTop, x0, g.priceBottom);
      drawCanvasTag("Anchored VWAP", x0 + 4, y0 - 4, col, hexWithAlpha(THEME.panel, 0.85));
    } else if ((tool === "ray" || tool === "extended_line") && screenPts.length >= 2) {
      const dx = x1 - x0, dy = y1 - y0;
      const dist = Math.hypot(dx, dy);
      if (dist > 1e-3) {
        const scaleF = (Math.max(g.width, g.priceHeight) * 3.5) / dist;
        const ex = x1 + dx * scaleF, ey = y1 + dy * scaleF;
        const sx = tool === "extended_line" ? x0 - dx * scaleF : x0;
        const sy = tool === "extended_line" ? y0 - dy * scaleF : y0;
        seg(sx, sy, ex, ey);
      } else {
        seg(x0, y0, x1, y1);
      }
    } else if (tool === "info_line" && screenPts.length >= 2) {
      seg(x0, y0, x1, y1);
      const barsD = Math.abs(barPts[barPts.length - 1] - barPts[0]);
      const pctD = Math.abs(p0) > 1e-12 ? ((p1 - p0) / Math.abs(p0)) * 100 : 0;
      const sign = p1 - p0 >= 0 ? "+" : "";
      drawCanvasTag(
        `${sign}${(p1 - p0).toFixed(4)} (${sign}${pctD.toFixed(2)}%) | ${barsD.toFixed(0)} bars`,
        (x0 + x1) / 2 + 4, (y0 + y1) / 2 - 4, col, hexWithAlpha(THEME.panel, 0.88)
      );
    } else if (tool === "trend_angle" && screenPts.length >= 2) {
      seg(x0, y0, x1, y1);
      ctx.setLineDash([3 * s, 3 * s]);
      seg(x0, y0, Math.max(x1, x0 + 40 * s), y0);
      const deg = (Math.atan2(y0 - y1, Math.max(1, x1 - x0)) * 180) / Math.PI;
      drawCanvasTag(`${deg >= 0 ? "+" : ""}${deg.toFixed(1)}°`, x1 + 4, y1 - 4, col, hexWithAlpha(THEME.panel, 0.88));
    } else if (POSITION_TOOLS.has(tool) && screenPts.length >= 2) {
      drawTradingViewOverlays(ctx, d, g, makeDrawingMapper(g), s, isSelected);
      ctx.restore();
      return;
    } else if (RECTANGLE_LIKE_TOOLS.has(tool) && screenPts.length >= 2) {
      const rx0 = Math.min(x0, x1), ry0 = Math.min(y0, y1);
      const rw = Math.abs(x1 - x0), rh = Math.abs(y1 - y0);
      ctx.fillStyle = hexWithAlpha(col, 0.14);
      ctx.fillRect(rx0, ry0, rw, rh);
      ctx.strokeRect(rx0, ry0, rw, rh);
      if (["gann_box", "gann_square", "gann_square_fixed"].includes(tool)) {
        seg(rx0, ry0, rx0 + rw, ry0 + rh);
        seg(rx0, ry0 + rh, rx0 + rw, ry0);
        for (const f of [0.25, 0.5, 0.75]) seg(rx0, ry0 + rh * f, rx0 + rw, ry0 + rh * f);
      } else if (["price_range", "date_range", "date_price_range"].includes(tool)) {
        const pctD = Math.abs(p0) > 1e-12 ? ((p1 - p0) / Math.abs(p0)) * 100 : 0;
        const barsD = Math.abs(barPts[barPts.length - 1] - barPts[0]);
        drawCanvasTag(`${(p1 - p0) >= 0 ? "+" : ""}${(p1 - p0).toFixed(4)} (${pctD.toFixed(2)}%) | ${barsD.toFixed(0)}b`, rx0 + 3, ry0 - 3, col, hexWithAlpha(THEME.panel, 0.88));
      }
      if (isSelected && !d.locked) {
        drawTradingViewOverlays(ctx, d, g, makeDrawingMapper(g), s, isSelected);
      }
      ctx.restore();
      return;
    } else if (CIRCULAR_TOOLS.has(tool) && screenPts.length >= 2) {
      if (tool === "circle" || tool === "fib_circles") {
        const rad = Math.hypot(x1 - x0, y1 - y0);
        ctx.beginPath(); ctx.arc(x0, y0, rad, 0, Math.PI * 2); ctx.stroke();
        if (tool === "fib_circles") {
          for (const mc of [1.618, 2.0, 2.618]) {
            ctx.globalAlpha = 0.45;
            ctx.beginPath(); ctx.arc(x0, y0, rad * mc, 0, Math.PI * 2); ctx.stroke();
          }
        }
      } else {
        const rx0 = Math.min(x0, x1), ry0 = Math.min(y0, y1);
        const rw = Math.max(2, Math.abs(x1 - x0)), rh = Math.max(2, Math.abs(y1 - y0));
        ctx.beginPath();
        ctx.ellipse(rx0 + rw / 2, ry0 + rh / 2, rw / 2, rh / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (tool === "fib_retracement" && screenPts.length >= 2) {
      const levels = [0.0, 0.236, 0.382, 0.5, 0.618, 0.786, 1.0];
      const xl = Math.min(x0, x1), xr = Math.max(x0, x1);
      ctx.setLineDash([4 * s, 3 * s]);
      seg(x0, y0, x1, y1);
      applyLineDash(style, s);
      for (const lv of levels) {
        const ly = y0 + (y1 - y0) * lv;
        const lp = p0 + (p1 - p0) * lv;
        ctx.globalAlpha = [0, 0.5, 0.618, 1].includes(lv) ? 0.92 : 0.45;
        seg(xl, ly, xr, ly);
        drawCanvasTag(`${lv.toFixed(3)} (${formatPrice(lp)})`, xl + 2, ly - 1, col, null);
      }
    } else if (tool === "fib_extension" && screenPts.length >= 2) {
      seg(x0, y0, x1, y1);
      const baseY = screenPts.length >= 3 ? screenPts[2][1] : y1;
      const spanY = y1 - y0;
      for (const ext of [0.618, 1.0, 1.618, 2.618]) {
        const ey = baseY + spanY * ext;
        seg(x1, ey, Math.max(x1 + 40 * s, g.right), ey);
        drawCanvasTag(`Ext ${ext.toFixed(3)}`, x1 + 4, ey - 2, col, null);
      }
    } else if (tool === "fib_timezone" && screenPts.length >= 2) {
      const stepX = Math.max(8 * s, Math.abs(x1 - x0));
      for (const fn of [1, 2, 3, 5, 8, 13, 21]) {
        const fx = x0 + fn * stepX;
        if (fx > g.right) break;
        seg(fx, g.priceTop, fx, g.priceBottom);
        drawCanvasTag(`Fib ${fn}`, fx + 2, g.priceTop + 14, col, null);
      }
    } else if (tool === "gann_fan" && screenPts.length >= 2) {
      const dx = x1 - x0, dy = y1 - y0;
      for (const ratio of [0.25, 0.5, 1.0, 2.0, 4.0]) {
        seg(x0, y0, x0 + dx * 3, y0 + dy * ratio * 3);
      }
    } else if (["parallel_channel", "fib_channel", "disjoint_channel"].includes(tool) && screenPts.length >= 2) {
      seg(x0, y0, x1, y1);
      if (screenPts.length >= 3) {
        const [x2, y2] = screenPts[2];
        const ox = x2 - x0, oy = y2 - y0;
        seg(x0 + ox, y0 + oy, x1 + ox, y1 + oy);
        if (tool === "fib_channel") {
          for (const fl of [0.382, 0.5, 0.618]) {
            ctx.globalAlpha = 0.5;
            seg(x0 + ox * fl, y0 + oy * fl, x1 + ox * fl, y1 + oy * fl);
          }
        }
      } else {
        seg(x0, y0 + 28 * s, x1, y1 + 28 * s);
      }
    } else if (["pitchfork", "schiff_pitchfork", "mod_schiff_pitchfork", "inside_pitchfork"].includes(tool) && screenPts.length >= 2) {
      seg(x0, y0, x1, y1);
      if (screenPts.length >= 3) {
        const [x2, y2] = screenPts[2];
        let mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        let ox = x0, oy = y0;
        if (tool === "schiff_pitchfork") oy = (y0 + y1) / 2;
        else if (tool === "mod_schiff_pitchfork") { ox = (x0 + mx) / 2; oy = (y0 + my) / 2; }
        else if (tool === "inside_pitchfork") { mx = (x0 + mx) / 2; my = (y0 + my) / 2; }
        const dx = mx - ox, dy = my - oy;
        seg(ox, oy, mx + dx * 1.8, my + dy * 1.8);
        seg(x1, y1, x1 + dx * 1.8, y1 + dy * 1.8);
        seg(x2, y2, x2 + dx * 1.8, y2 + dy * 1.8);
      }
    } else if (SINGLE_POINT_TOOLS.has(tool)) {
      if (screenPts.length >= 2) seg(x0, y0, x1, y1);
      let txt = DRAWING_TOOL_MAP[tool]?.label || tool;
      if (tool === "price_label") txt = formatPrice(p0);
      else if (tool === "flag_mark") txt = "⚑";
      else if (tool === "arrow_marker") txt = "➤";
      ctx.beginPath(); ctx.arc(x0, y0, 4 * s, 0, Math.PI * 2); ctx.fill();
      drawCanvasTag(txt, x0 + 6, y0 - 4, THEME.text, hexWithAlpha(THEME.panel, 0.92));
    } else if (["head_shoulders", "abcd", "xabcd", "elliott_wave"].includes(tool)) {
      const labelsMap = {
        head_shoulders: ["L", "LS", "H", "RS", "R"],
        abcd: ["A", "B", "C", "D"],
        xabcd: ["X", "A", "B", "C", "D"],
        elliott_wave: ["1", "2", "3", "4", "5"],
      };
      const tags = labelsMap[tool] || [];
      ctx.beginPath();
      screenPts.forEach(([sx, sy], i) => {
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        if (i < tags.length) drawCanvasTag(tags[i], sx - 6, sy - 6, col, hexWithAlpha(THEME.panel, 0.85));
      });
      ctx.stroke();
    } else if (screenPts.length >= 2) {
      ctx.beginPath();
      screenPts.forEach(([sx, sy], i) => {
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      });
      if (tool === "triangle" && screenPts.length >= 3) ctx.closePath();
      ctx.stroke();
      if (tool === "arrow") {
        const ang = Math.atan2(y1 - y0, x1 - x0);
        const hl = 9 * s, ha = (26 * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(x1 - hl * Math.cos(ang - ha), y1 - hl * Math.sin(ang - ha));
        ctx.lineTo(x1, y1);
        ctx.lineTo(x1 - hl * Math.cos(ang + ha), y1 - hl * Math.sin(ang + ha));
        ctx.stroke();
      }
    }

    if (isSelected && !d.locked) {
      drawTradingViewOverlays(ctx, d, g, makeDrawingMapper(g), s, isSelected);
    }
    ctx.restore();
  }

  function computeRange(g) {
    if (!state.autoScale && state.manLow !== null && state.manHigh !== null) {
      return [state.manLow, state.manHigh];
    }
    const n = state.candles.length;
    if (n === 0) return [0, 1];
    const iStart = clamp(Math.floor(state.rightIdx - state.viewCount), 0, n - 1);
    const iEnd = clamp(Math.ceil(state.rightIdx), 0, n - 1);
    let lo = Infinity, hi = -Infinity;
    for (let i = iStart; i <= iEnd; i++) {
      const c = state.candles[i];
      if (c.low < lo) lo = c.low;
      if (c.high > hi) hi = c.high;
    }
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [0, 1];
    if (lo === hi) {
      const pad = Math.max(Math.abs(lo) * 0.02, 0.01);
      return [lo - pad, hi + pad];
    }
    const pad = (hi - lo) * 0.07;
    return [lo - pad, hi + pad];
  }

  function drawGridAndAxes(g) {
    const s = state.uiScale;
    ctx.save();
    ctx.strokeStyle = THEME.grid;
    ctx.lineWidth = 1;
    ctx.fillStyle = THEME.muted;
    ctx.font = `${Math.round(9.5 * s)}px system-ui, sans-serif`;

    if (state.range) {
      const [lo, hi] = state.range;
      const rows = 5;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      for (let r = 0; r <= rows; r++) {
        const frac = r / rows;
        const p = lo + frac * (hi - lo);
        const y = g.priceBottom - frac * g.priceHeight;
        ctx.beginPath();
        ctx.moveTo(g.left, y);
        ctx.lineTo(g.right, y);
        ctx.stroke();
        ctx.fillText(formatPrice(p), g.right + 4, y);
      }
    }

    const n = state.candles.length;
    if (n > 0) {
      const isDaily = ["Day1", "Week1", "Month1"].includes(state.interval);
      const stepBars = Math.max(1, Math.floor(state.viewCount / 6));
      const iStart = Math.max(0, Math.floor(state.rightIdx - state.viewCount));
      const iEnd = Math.min(n - 1, Math.ceil(state.rightIdx));
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const yAxisTop = g.paneOn ? g.paneBottom + 3 : g.priceBottom + 3;
      for (let i = iStart; i <= iEnd; i += stepBars) {
        const x = barToX(i, g);
        ctx.beginPath();
        ctx.moveTo(x, g.priceTop);
        ctx.lineTo(x, yAxisTop);
        ctx.stroke();
        ctx.fillText(formatTimeLabel(state.candles[i].time, isDaily), x, yAxisTop + 2);
      }
    }

    ctx.strokeStyle = THEME.grid;
    ctx.beginPath();
    ctx.moveTo(g.right, g.priceTop);
    ctx.lineTo(g.right, g.paneOn ? g.paneBottom : g.priceBottom);
    ctx.stroke();
    ctx.restore();
  }

  function drawCandles(g) {
    const n = state.candles.length;
    if (n === 0) return;
    const slot = getSlot(g);
    const bodyW = clamp(slot * 0.68, 1.5, 28);
    const wickW = clamp(slot * 0.14, 1, 3);
    const iStart = clamp(Math.floor(state.rightIdx - state.viewCount), 0, n - 1);
    const iEnd = clamp(Math.ceil(state.rightIdx), 0, n - 1);

    ctx.save();
    for (let i = iStart; i <= iEnd; i++) {
      const c = state.candles[i];
      const x = barToX(i, g);
      const bull = c.close >= c.open;
      const col = bull ? GREEN : RED;
      const yO = priceToY(c.open, g);
      const yC = priceToY(c.close, g);
      const yH = priceToY(c.high, g);
      const yL = priceToY(c.low, g);

      ctx.strokeStyle = col;
      ctx.lineWidth = wickW;
      ctx.beginPath();
      ctx.moveTo(x, yH);
      ctx.lineTo(x, yL);
      ctx.stroke();

      ctx.fillStyle = col;
      const top = Math.min(yO, yC);
      const h = Math.max(1.2, Math.abs(yC - yO));
      ctx.fillRect(x - bodyW / 2, top, bodyW, h);
    }
    ctx.restore();
  }

  function drawLastPriceLine(g) {
    if (!Number.isFinite(state.lastPrice) || !state.range) return;
    const [lo, hi] = state.range;
    if (state.lastPrice < lo || state.lastPrice > hi) return;
    const s = state.uiScale;
    const y = priceToY(state.lastPrice, g);
    const bull = state.candles.length > 0 ? state.candles[state.candles.length - 1].close >= state.candles[state.candles.length - 1].open : true;
    const col = bull ? GREEN : RED;

    ctx.save();
    ctx.strokeStyle = col;
    ctx.setLineDash([3 * s, 3 * s]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(g.left, y);
    ctx.lineTo(g.right, y);
    ctx.stroke();
    ctx.setLineDash([]);

    const bh = 16 * s;
    ctx.fillStyle = col;
    ctx.fillRect(g.right, y - bh / 2, g.axisW, bh);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${Math.round(9.5 * s)}px system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(formatPrice(state.lastPrice), g.right + 4, y);
    ctx.restore();
  }

  function drawOverlays(g) {
    const n = state.candles.length;
    if (n === 0 || state.activeOverlays.size === 0) return;
    const s = state.uiScale;
    const iStart = clamp(Math.floor(state.rightIdx - state.viewCount), 0, n - 1);
    const iEnd = clamp(Math.ceil(state.rightIdx), 0, n - 1);

    ctx.save();
    for (const key of state.activeOverlays) {
      const spec = OVERLAY_MAP[key];
      if (!spec) continue;
      const series = state.indData[key];
      if (!Array.isArray(series) || series.length === 0) continue;
      const baseColor = state.colors[key] || spec.color;
      const defs = KIND_SERIES[spec.kind] || [["v", null, 1.1]];

      if (BAND_KINDS.has(spec.kind) && series.length > 1) {
        ctx.fillStyle = hexWithAlpha(baseColor, 0.08);
        ctx.beginPath();
        let started = false;
        for (let i = iStart; i <= iEnd; i++) {
          const r = rowAt(series, i);
          if (!r || !Number.isFinite(r.up)) continue;
          const x = barToX(i, g), y = priceToY(r.up, g);
          if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
        }
        for (let i = iEnd; i >= iStart; i--) {
          const r = rowAt(series, i);
          if (!r || !Number.isFinite(r.low)) continue;
          ctx.lineTo(barToX(i, g), priceToY(r.low, g));
        }
        if (started) { ctx.closePath(); ctx.fill(); }
      }

      for (const [field, fixedCol, lw] of defs) {
        const col = fixedCol || baseColor;
        if (lw === "dots") {
          ctx.fillStyle = col;
          for (let i = iStart; i <= iEnd; i++) {
            const r = rowAt(series, i);
            if (!r || !Number.isFinite(r[field])) continue;
            ctx.beginPath();
            ctx.arc(barToX(i, g), priceToY(r[field], g), 1.8 * s, 0, Math.PI * 2);
            ctx.fill();
          }
          continue;
        }
        ctx.strokeStyle = col;
        ctx.lineWidth = (lw || 1.1) * s;
        ctx.beginPath();
        let penDown = false;
        for (let i = iStart; i <= iEnd; i++) {
          const r = rowAt(series, i);
          const val = r ? r[field] : NaN;
          if (!Number.isFinite(val)) { penDown = false; continue; }
          const x = barToX(i, g), y = priceToY(val, g);
          if (!penDown) { ctx.moveTo(x, y); penDown = true; } else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawSubPane(g) {
    if (!g.paneOn) return;
    const n = state.candles.length;
    const s = state.uiScale;
    ctx.save();
    ctx.fillStyle = hexWithAlpha(THEME.panel, 0.45);
    ctx.fillRect(g.left, g.paneTop, g.width, g.paneHeight);
    ctx.strokeStyle = THEME.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(g.left, g.paneTop, g.width, g.paneHeight);

    if (n === 0) { ctx.restore(); return; }
    const iStart = clamp(Math.floor(state.rightIdx - state.viewCount), 0, n - 1);
    const iEnd = clamp(Math.ceil(state.rightIdx), 0, n - 1);
    const slot = getSlot(g);

    if (state.pane === "volume") {
      let maxV = 1;
      for (let i = iStart; i <= iEnd; i++) {
        const v = state.candles[i].volume || 0;
        if (v > maxV) maxV = v;
      }
      const bw = clamp(slot * 0.65, 1.5, 24);
      for (let i = iStart; i <= iEnd; i++) {
        const c = state.candles[i];
        const v = c.volume || 0;
        const h = (v / maxV) * (g.paneHeight - 6);
        ctx.fillStyle = hexWithAlpha(c.close >= c.open ? GREEN : RED, 0.55);
        ctx.fillRect(barToX(i, g) - bw / 2, g.paneBottom - h, bw, h);
      }
      ctx.fillStyle = THEME.muted;
      ctx.font = `${Math.round(9 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`Vol (max ${formatVolume(maxV)})`, g.left + 6, g.paneTop + 3);
      ctx.restore();
      return;
    }

    const pSpec = PANE_DRAW[state.pane];
    if (!pSpec || !Array.isArray(state.paneData) || state.paneData.length === 0) {
      ctx.restore();
      return;
    }

    let pLo = Infinity, pHi = -Infinity;
    if (pSpec.fixed) {
      [pLo, pHi] = pSpec.fixed;
    } else {
      for (let i = iStart; i <= iEnd; i++) {
        const r = rowAt(state.paneData, i);
        if (!r) continue;
        for (const [f] of pSpec.lines) {
          if (Number.isFinite(r[f])) { pLo = Math.min(pLo, r[f]); pHi = Math.max(pHi, r[f]); }
        }
        if (pSpec.hist && Number.isFinite(r[pSpec.hist])) {
          pLo = Math.min(pLo, r[pSpec.hist]); pHi = Math.max(pHi, r[pSpec.hist]);
        }
      }
      if (!Number.isFinite(pLo) || !Number.isFinite(pHi) || pLo === pHi) { pLo = -1; pHi = 1; }
      const pad = (pHi - pLo) * 0.12;
      pLo -= pad; pHi += pad;
    }

    const toY = (val) => g.paneBottom - ((val - pLo) / Math.max(1e-12, pHi - pLo)) * (g.paneHeight - 8) - 4;

    for (const lv of (pSpec.levels || [])) {
      if (lv < pLo || lv > pHi) continue;
      const ly = toY(lv);
      ctx.strokeStyle = hexWithAlpha(THEME.muted, 0.35);
      ctx.setLineDash([3 * s, 3 * s]);
      ctx.beginPath(); ctx.moveTo(g.left, ly); ctx.lineTo(g.right, ly); ctx.stroke();
      ctx.setLineDash([]);
    }

    if (pSpec.hist) {
      const zeroY = toY(0);
      const bw = clamp(slot * 0.55, 1.5, 18);
      for (let i = iStart; i <= iEnd; i++) {
        const r = rowAt(state.paneData, i);
        const hv = r ? r[pSpec.hist] : NaN;
        if (!Number.isFinite(hv)) continue;
        const hy = toY(hv);
        ctx.fillStyle = hexWithAlpha(hv >= 0 ? GREEN : RED, 0.5);
        ctx.fillRect(barToX(i, g) - bw / 2, Math.min(zeroY, hy), bw, Math.max(1, Math.abs(hy - zeroY)));
      }
    }

    for (const [f, col] of pSpec.lines) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      let pen = false;
      for (let i = iStart; i <= iEnd; i++) {
        const r = rowAt(state.paneData, i);
        const val = r ? r[f] : NaN;
        if (!Number.isFinite(val)) { pen = false; continue; }
        const x = barToX(i, g), y = toY(val);
        if (!pen) { ctx.moveTo(x, y); pen = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.fillStyle = THEME.text;
    ctx.font = `700 ${Math.round(9 * s)}px system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(paneLabel(state.pane, state.params[state.pane] || {}), g.left + 6, g.paneTop + 3);
    ctx.restore();
  }

  function drawDrawings(g) {
    const drawings = getDrawings();
    ctx.save();
    ctx.beginPath();
    ctx.rect(g.left, g.priceTop, g.width, g.priceBottom - g.priceTop);
    ctx.clip();

    drawings.forEach((d, idx) => {
      drawSingleDrawing(d, g, idx === state.selectedDrawingIdx);
    });

    if (state.activeDrawTool && state.draftPoints.length > 0) {
      const pts = [...state.draftPoints];
      if (state.draftPreviewPoint) pts.push(state.draftPreviewPoint);
      drawSingleDrawing({
        type: state.activeDrawTool,
        points: pts,
        color: "#000000",
        width: 1.5,
        line_style: "Solid",
        visible: true,
        locked: false,
      }, g, true);
    }

    ctx.restore();
  }

  function drawNewsCircles(g) {
    state.newsHitboxes = [];
    if (!state.newsEnabled || !Array.isArray(state.newsMarkers) || state.newsMarkers.length === 0) return;
    const s = state.uiScale;
    const nowSec = Math.floor(Date.now() / 1000);
    const radius = clamp(10 * s, 8, 13);
    const hitTol = Math.max(radius * 1.45, 20 * Math.max(0.85, s));

    ctx.save();
    for (const marker of state.newsMarkers) {
      const bar = timeToBar(marker.time);
      const x = barToX(bar, g);
      if (x < g.left - radius || x > g.right + radius) continue;

      const cIdx = clamp(Math.round(bar), 0, Math.max(0, state.candles.length - 1));
      const c = state.candles[cIdx];
      let y = c ? priceToY(c.high, g) - radius * 1.8 : g.priceTop + radius * 2.2;
      y = clamp(y, g.priceTop + radius + 14, g.priceBottom - radius - 14);

      const primary = marker.items[0];
      const sent = (primary?.sentiment || "NEUTRAL").toUpperCase();
      const fill = sent === "BULLISH" ? GREEN : sent === "BEARISH" || sent === "HIGH IMPACT" ? RED : THEME.panel;

      const remSec = marker.time - nowSec;
      const isUpcoming = remSec > 0;

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = isUpcoming ? 2 * s : 1.5 * s;
      ctx.strokeStyle = isUpcoming ? NEWS_TIMER_COLOR : THEME.text;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.round(8.5 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = marker.items.length > 1 ? String(marker.items.length) : (primary?.badge || "N").slice(0, 2).toUpperCase();
      ctx.fillText(label, x, y);

      if (isUpcoming) {
        const cdText = fmtCountdown(remSec);
        ctx.font = `700 ${Math.round(8 * s)}px system-ui, sans-serif`;
        const tw = ctx.measureText(cdText).width + 6 * s;
        const pillH = 12 * s;
        const pillY = y - radius - pillH - 2 * s;
        ctx.fillStyle = hexWithAlpha(THEME.panel, 0.92);
        ctx.fillRect(x - tw / 2, pillY, tw, pillH);
        ctx.strokeStyle = NEWS_TIMER_COLOR;
        ctx.lineWidth = 1;
        ctx.strokeRect(x - tw / 2, pillY, tw, pillH);
        ctx.fillStyle = NEWS_TIMER_COLOR;
        ctx.textBaseline = "middle";
        ctx.fillText(cdText, x, pillY + pillH / 2);
      }

      state.newsHitboxes.push({
        x, y, radius: hitTol,
        items: marker.items,
      });
    }
    ctx.restore();
  }

  function drawCrosshair(g) {
    if (!state.crosshairActive || state.candles.length === 0) return;
    const s = state.uiScale;
    const idx = clamp(state.crosshairIndex ?? (state.candles.length - 1), 0, state.candles.length - 1);
    const c = state.candles[idx];
    const x = barToX(idx, g);
    const y = clamp(state.crosshairY || priceToY(c.close, g), g.priceTop, g.priceBottom);

    ctx.save();
    ctx.strokeStyle = hexWithAlpha(THEME.muted, 0.65);
    ctx.setLineDash([4 * s, 3 * s]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, g.priceTop);
    ctx.lineTo(x, g.paneOn ? g.paneBottom : g.priceBottom);
    ctx.moveTo(g.left, y);
    ctx.lineTo(g.right, y);
    ctx.stroke();
    ctx.setLineDash([]);

    const priceVal = yToPrice(y, g);
    const bh = 16 * s;
    ctx.fillStyle = THEME.panel;
    ctx.fillRect(g.right, y - bh / 2, g.axisW, bh);
    ctx.strokeStyle = THEME.grid;
    ctx.strokeRect(g.right, y - bh / 2, g.axisW, bh);
    ctx.fillStyle = THEME.text;
    ctx.font = `700 ${Math.round(9 * s)}px system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(formatPrice(priceVal), g.right + 4, y);
    ctx.restore();
  }

  function updateOhlcHud() {
    const el = document.getElementById("ohlc-hud");
    if (!el) return;
    const n = state.candles.length;
    if (n === 0) {
      el.textContent = "";
      return;
    }
    const idx = state.crosshairActive && state.crosshairIndex !== null
      ? clamp(state.crosshairIndex, 0, n - 1)
      : n - 1;
    const c = state.candles[idx];
    const col = c.close >= c.open ? GREEN : RED;
    const dStr = formatUtc8Full(c.time);
    el.innerHTML = `<span style="color:${THEME.muted}">${dStr}</span> ` +
      `O <span style="color:${col}">${formatPrice(c.open)}</span> ` +
      `H <span style="color:${col}">${formatPrice(c.high)}</span> ` +
      `L <span style="color:${col}">${formatPrice(c.low)}</span> ` +
      `C <span style="color:${col}">${formatPrice(c.close)}</span> ` +
      `V <span style="color:${col}">${formatVolume(c.volume)}</span>`;
  }

  function drawChart() {
    drawPending = false;
    const g = getGeometry();
    ctx.clearRect(0, 0, g.W, g.H);
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(0, 0, g.W, g.H);

    const targetRange = computeRange(g);
    if (!state.dispRange) {
      state.dispRange = [...targetRange];
    } else {
      const alpha = state.autoScale ? 0.28 : 1.0;
      state.dispRange[0] += (targetRange[0] - state.dispRange[0]) * alpha;
      state.dispRange[1] += (targetRange[1] - state.dispRange[1]) * alpha;
    }
    state.range = state.dispRange;

    drawGridAndAxes(g);
    drawOverlays(g);
    drawCandles(g);
    drawDrawings(g);
    drawNewsCircles(g);
    drawLastPriceLine(g);
    drawSubPane(g);
    drawCrosshair(g);
    updateOhlcHud();
  }

  function closeAllPopups(exceptId = null) {
    const ids = ["news-modal", "symbol-modal", "overlay-modal", "pane-modal", "draw-modal", "settings-modal"];
    for (const id of ids) {
      if (id === exceptId) continue;
      const el = document.getElementById(id);
      if (el) el.classList.add("hidden");
    }
  }

  function hitTestNews(px, py) {
    if (!state.newsEnabled) return null;
    for (let i = state.newsHitboxes.length - 1; i >= 0; i--) {
      const hb = state.newsHitboxes[i];
      if (Math.hypot(px - hb.x, py - hb.y) <= hb.radius) {
        return hb.items;
      }
    }
    return null;
  }

  let dragMode = null;
  let dragStartX = 0, dragStartY = 0;
  let dragStartRightIdx = 0;
  let dragStartManLow = 0, dragStartManHigh = 0;

  function getCanvasPos(ev) {
    const rect = canvas.getBoundingClientRect();
    const clientX = ev.touches && ev.touches.length > 0 ? ev.touches[0].clientX : ev.clientX;
    const clientY = ev.touches && ev.touches.length > 0 ? ev.touches[0].clientY : ev.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function onPointerDown(ev) {
    if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === "mouse") return;
    const g = getGeometry();
    const { x, y } = getCanvasPos(ev);

    const newsHit = hitTestNews(x, y);
    if (newsHit && newsHit.length > 0) {
      newsPopup.open(newsHit[0], ev, canvas);
      return;
    }

    if (state.activeDrawTool) {
      const ts = xToTime(x, g);
      const pr = yToPrice(y, g);
      const spec = DRAWING_TOOL_MAP[state.activeDrawTool] || { pts: 2 };
      const nextPts = [...state.draftPoints, { time: ts, price: pr }];
      if (nextPts.length >= spec.pts || SINGLE_POINT_TOOLS.has(state.activeDrawTool)) {
        const list = getDrawings();
        const newIdx = list.length;
        const created = {
          type: state.activeDrawTool,
          points: nextPts,
          color: "#000000",
          width: 1.5,
          line_style: "Solid",
          visible: true,
          locked: false,
        };
        if (POSITION_TOOLS.has(state.activeDrawTool)) {
          const isShort = state.activeDrawTool === "short_pos";
          const span = Math.max(Math.abs(pr) * 0.015, 0.5);
          created.startTime = nextPts[0].time;
          created.endTime = nextPts[nextPts.length - 1].time || (nextPts[0].time + 3600);
          created.entryPrice = nextPts[0].price;
          created.tpPrice = isShort ? nextPts[0].price - span : nextPts[0].price + span;
          created.slPrice = isShort ? nextPts[0].price + span * 0.5 : nextPts[0].price - span * 0.5;
        }
        list.push(created);
        state.selectedDrawingIdx = newIdx;
        state.activeDrawTool = null;
        state.draftPoints = [];
        state.draftPreviewPoint = null;
        symbolState.setDrawings(list, state.symbol);
        scheduleSavePrefs();
        requestDraw();
        return;
      }
      state.draftPoints = nextPts;
      state.draftPreviewPoint = { time: ts, price: pr };
      requestDraw();
      return;
    }

    const drawings = getDrawings();
    const hit = hitTestDrawings(drawings, x, y, makeDrawingMapper(g), state.uiScale, state.selectedDrawingIdx);
    if (hit.index !== null) {
      state.wasAlreadySelected = state.selectedDrawingIdx === hit.index;
      state.selectedDrawingIdx = hit.index;
      state.draggingDrawing = true;
      state.draggingHandleId = hit.handleId;
      state.draggingAnchorIdx = hit.anchorIndex;
      state.dragMoved = false;
      state.dragLastTime = xToTime(x, g);
      state.dragLastPrice = yToPrice(y, g);
      dragMode = "drawing";
      dragStartX = x;
      dragStartY = y;
      requestDraw();
      return;
    }

    state.selectedDrawingIdx = null;
    dragStartX = x;
    dragStartY = y;
    dragStartRightIdx = state.rightIdx;

    if (x >= g.right && y >= g.priceTop && y <= g.priceBottom) {
      dragMode = "priceAxis";
      if (!state.range) state.range = computeRange(g);
      dragStartManLow = state.range[0];
      dragStartManHigh = state.range[1];
      return;
    }

    dragMode = "pan";
    state.crosshairActive = true;
    state.crosshairIndex = clamp(Math.round(xToBar(x, g)), 0, Math.max(0, state.candles.length - 1));
    state.crosshairY = y;
    requestDraw();
  }

  function onPointerMove(ev) {
    const g = getGeometry();
    const { x, y } = getCanvasPos(ev);

    if (state.activeDrawTool && state.draftPoints.length > 0) {
      state.draftPreviewPoint = { time: xToTime(x, g), price: yToPrice(y, g) };
      requestDraw();
      return;
    }

    if (!dragMode) {
      if (state.candles.length > 0 && x >= g.left && x <= g.right && y >= g.priceTop) {
        state.crosshairActive = true;
        state.crosshairIndex = clamp(Math.round(xToBar(x, g)), 0, state.candles.length - 1);
        state.crosshairY = y;
        requestDraw();
      }
      return;
    }

    if (dragMode === "drawing") {
      const drawings = getDrawings();
      const d = drawings[state.selectedDrawingIdx];
      if (!d) return;
      const curTime = xToTime(x, g);
      const curPrice = yToPrice(y, g);
      const dTime = curTime - state.dragLastTime;
      const dPrice = curPrice - state.dragLastPrice;
      if (Math.abs(x - dragStartX) > 2 || Math.abs(y - dragStartY) > 2) {
        state.dragMoved = true;
      }
      applyDrawingDrag(
        d,
        { handleId: state.draggingHandleId, anchorIndex: state.draggingAnchorIdx },
        curTime,
        curPrice,
        dTime,
        dPrice,
        makeDrawingMapper(g)
      );
      state.dragLastTime = curTime;
      state.dragLastPrice = curPrice;
      requestDraw();
      return;
    }

    if (dragMode === "pan") {
      const dx = x - dragStartX;
      const barsDelta = dx / Math.max(getSlot(g), 1e-6);
      state.rightIdx = dragStartRightIdx - barsDelta;
      clampView();
      if (state.candles.length > 0) {
        state.crosshairActive = true;
        state.crosshairIndex = clamp(Math.round(xToBar(x, g)), 0, state.candles.length - 1);
        state.crosshairY = y;
      }
      requestDraw();
      return;
    }

    if (dragMode === "priceAxis") {
      const dy = y - dragStartY;
      const factor = clamp(Math.exp(dy * 0.008), 0.25, 4.0);
      const mid = (dragStartManLow + dragStartManHigh) / 2;
      const half = ((dragStartManHigh - dragStartManLow) / 2) * factor;
      setManualRange(mid - half, mid + half);
    }
  }

  function onPointerUp() {
    if (dragMode === "drawing") {
      if (state.dragMoved) {
        symbolState.setDrawings(getDrawings(), state.symbol);
        scheduleSavePrefs();
      }
    }
    dragMode = null;
    state.draggingDrawing = false;
    state.draggingHandleId = null;
    state.draggingAnchorIdx = null;
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);

  canvas.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    const g = getGeometry();
    const { x } = getCanvasPos(ev);
    if (x >= g.right) {
      const factor = ev.deltaY > 0 ? 1.12 : 0.89;
      scalePriceAxis(factor);
      return;
    }
    const zoomFactor = ev.deltaY > 0 ? 1.15 : 0.87;
    const anchorBar = xToBar(x, g);
    state.viewCount = state.viewCount * zoomFactor;
    clampView();
    const newSlot = getSlot(g);
    state.rightIdx = anchorBar - 0.5 + (g.right - x) / Math.max(newSlot, 1e-6);
    clampView();
    requestDraw();
  }, { passive: false });

  window.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      state.activeDrawTool = null;
      state.draftPoints = [];
      state.draftPreviewPoint = null;
      state.selectedDrawingIdx = null;
      closeAllPopups();
      requestDraw();
    } else if ((ev.key === "Delete" || ev.key === "Backspace") && state.selectedDrawingIdx !== null) {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const list = getDrawings();
      list.splice(state.selectedDrawingIdx, 1);
      state.selectedDrawingIdx = null;
      symbolState.setDrawings(list, state.symbol);
      scheduleSavePrefs();
      requestDraw();
    }
  });

  function renderDrawList() {
    const box = document.getElementById("draw-active-list");
    if (!box) return;
    const list = getDrawings();
    if (list.length === 0) {
      box.innerHTML = `<div style="color:${THEME.muted};font-size:12px;padding:6px 0;">No drawings on ${state.symbol}.</div>`;
      return;
    }
    box.innerHTML = "";
    list.forEach((d, i) => {
      const row = document.createElement("div");
      row.className = "draw-item-row";
      const lbl = DRAWING_TOOL_MAP[d.type]?.label || d.type;
      row.innerHTML = `<span>${i + 1}. ${lbl}</span>`;
      const del = document.createElement("button");
      del.className = "btn-panel";
      del.textContent = "Delete";
      del.onclick = () => {
        list.splice(i, 1);
        if (state.selectedDrawingIdx === i) state.selectedDrawingIdx = null;
        else if (state.selectedDrawingIdx > i) state.selectedDrawingIdx -= 1;
        symbolState.setDrawings(list, state.symbol);
        scheduleSavePrefs();
        renderDrawList();
        requestDraw();
      };
      row.appendChild(del);
      box.appendChild(row);
    });
  }

  function buildDrawModal() {
    const modal = document.getElementById("draw-modal");
    if (!modal) return;
    modal.innerHTML = `
      <div class="modal-card" style="max-width:640px;">
        <div class="modal-head">
          <span>Drawing Tools</span>
          <button id="close-draw-modal" class="btn-panel">✕</button>
        </div>
        <div id="draw-tools-body" class="modal-body"></div>
      </div>
    `;
    document.getElementById("close-draw-modal").onclick = () => modal.classList.add("hidden");
    const body = document.getElementById("draw-tools-body");
    for (const cat of DRAWING_CATEGORIES) {
      const h = document.createElement("div");
      h.style.cssText = "font-weight:700;font-size:11px;color:var(--muted);margin:8px 0 4px;";
      h.textContent = cat;
      body.appendChild(h);
      const wrap = document.createElement("div");
      wrap.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;";
      for (const [key, label, cName] of DRAWING_TOOLS) {
        if (cName !== cat) continue;
        const b = document.createElement("button");
        b.className = "btn-panel";
        b.textContent = label;
        b.onclick = () => {
          state.activeDrawTool = key;
          state.draftPoints = [];
          state.draftPreviewPoint = null;
          modal.classList.add("hidden");
          requestDraw();
        };
        wrap.appendChild(b);
      }
      body.appendChild(wrap);
    }
    const activeWrap = document.createElement("div");
    activeWrap.innerHTML = `<div style="font-weight:700;font-size:11px;color:var(--muted);margin:12px 0 4px;">Active Drawings</div><div id="draw-active-list"></div>`;
    body.appendChild(activeWrap);
    renderDrawList();
  }

  const drawBtn = document.getElementById("draw-btn");
  if (drawBtn) {
    drawBtn.onclick = () => {
      closeAllPopups("draw-modal");
      buildDrawModal();
      renderDrawList();
      document.getElementById("draw-modal").classList.remove("hidden");
    };
  }

  const autoBtn = document.getElementById("auto-btn");
  if (autoBtn) {
    autoBtn.onclick = () => {
      setAutoScale(!state.autoScale);
      if (state.candles.length > 0) {
        state.rightIdx = state.candles.length - 1 + PAD_BARS;
        state.following = true;
        clampView();
        requestDraw();
      }
    };
  }

  const newsBtn = document.getElementById("news-btn");
  if (newsBtn) {
    const syncNewsBtn = () => {
      newsBtn.className = state.newsEnabled ? "btn-primary" : "btn-panel";
    };
    syncNewsBtn();
    newsBtn.onclick = () => {
      state.newsEnabled = !state.newsEnabled;
      syncNewsBtn();
      scheduleSavePrefs();
      requestDraw();
    };
  }

  function ensureSuperCoinTableEl() {
    let el = document.getElementById("super-coin-table");
    if (!el) {
      el = document.createElement("div");
      el.id = "super-coin-table";
      el.className = "super-coin-table hidden";
      chartContainer.appendChild(el);
    }
    return el;
  }

  function positionSuperCoinTable() {
    const el = document.getElementById("super-coin-table");
    if (!el) return;
    const g = getGeometry();
    const s = state.uiScale;
    const maxW = Math.min(340 * s, Math.max(200, g.width * 0.48));
    const maxH = Math.max(110, g.priceHeight * 0.72);
    el.style.left = `${Math.round(g.left + 8)}px`;
    el.style.top = `${Math.round(g.priceTop + 6)}px`;
    el.style.maxWidth = `${Math.round(maxW)}px`;
    el.style.maxHeight = `${Math.round(maxH)}px`;
  }

  function renderSuperCoinRows() {
    const el = ensureSuperCoinTableEl();
    positionSuperCoinTable();
    if (!state.superCoinOpen) {
      el.classList.add("hidden");
      return;
    }
    el.classList.remove("hidden");

    const rows = Array.isArray(state.superCoinCoins) ? state.superCoinCoins.slice(0, 10) : [];
    const statusTxt = state.superCoinStale ? "CACHED" : (state.superCoinUpdatedIso || "LIVE");

    let html = `<div class="sc-head">
      <span>Mid/Low Cap OI</span>
      <span class="sc-meta">${statusTxt}</span>
    </div>`;

    if (rows.length > 0) {
      html += `<table class="sc-tbl"><thead><tr><th>#</th><th>Coin</th><th>OI 24h</th><th>24h%</th></tr></thead><tbody>`;
      for (const r of rows) {
        const sym = String(r.symbol || "");
        const contract = String(r.contract || `${sym}_USDT`);
        const oiVal = Number(r.oi_change_24h_pct);
        const chgVal = Number(r.change_24h);
        const oiStr = Number.isFinite(oiVal) ? `${oiVal >= 0 ? "+" : ""}${oiVal.toFixed(1)}%` : "--";
        const chgStr = Number.isFinite(chgVal) ? `${chgVal >= 0 ? "+" : ""}${chgVal.toFixed(1)}%` : "--";
        const chgCol = Number.isFinite(chgVal) && chgVal < 0 ? RED : GREEN;
        const activeCls = state.symbol === contract ? " sc-active" : "";
        html += `<tr class="sc-row${activeCls}" data-contract="${contract}">
          <td>${r.rank ?? ""}</td>
          <td><b>${sym}</b></td>
          <td style="color:${GREEN}">${oiStr}</td>
          <td style="color:${chgCol}">${chgStr}</td>
        </tr>`;
      }
      html += `</tbody></table>`;
    }

    el.innerHTML = html;
    el.querySelectorAll(".sc-row").forEach((tr) => {
      tr.onclick = () => {
        const target = tr.getAttribute("data-contract");
        if (target && target !== state.symbol) {
          switchSymbol(target);
        }
      };
    });
  }

  function syncSuperCoinUi() {
    const btn = document.getElementById("super-coin-btn");
    if (btn) {
      btn.className = state.superCoinOpen ? "btn-primary" : "btn-panel";
    }
    renderSuperCoinRows();
  }

  async function pollSuperCoins(force = false) {
    const nowMs = Date.now();
    if (!force && nowMs - state.superCoinLastFetchMs < 4000) return;
    state.superCoinLastFetchMs = nowMs;
    try {
      const resp = await fetch("/api/super-coins", { cache: "no-store" });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data && Array.isArray(data.coins)) {
        const changed = data.version && data.version !== state.superCoinVersion;
        state.superCoinCoins = data.coins;
        state.superCoinVersion = data.version || state.superCoinVersion;
        state.superCoinUpdatedAt = data.updated_at || state.superCoinUpdatedAt;
        state.superCoinUpdatedIso = data.updated_iso || state.superCoinUpdatedIso;
        state.superCoinStale = Boolean(data.stale);
        if (changed) {
          state.superCoinGlowUntil = Date.now() + 2500;
        }
        renderSuperCoinRows();
      }
    } catch (_) {}
  }

  const superCoinBtn = document.getElementById("super-coin-btn");
  if (superCoinBtn) {
    superCoinBtn.onclick = () => {
      state.superCoinOpen = !state.superCoinOpen;
      syncSuperCoinUi();
      scheduleSavePrefs();
      if (state.superCoinOpen) {
        pollSuperCoins(true);
      }
    };
  }

  async function fetchIndicators() {
    const n = state.candles.length;
    if (n === 0) return;
    const activeList = Array.from(state.activeOverlays).map((k) => ({
      id: k,
      kind: OVERLAY_MAP[k]?.kind,
      params: state.params[k] || {},
    }));
    try {
      const resp = await fetch("/api/indicators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candles: state.candles,
          overlays: activeList,
          pane: state.pane,
          paneParams: state.params[state.pane] || {},
        }),
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data && typeof data.overlays === "object") {
        state.indData = data.overlays;
      }
      if (data && Array.isArray(data.pane)) {
        state.paneData = data.pane;
      }
      requestDraw();
    } catch (_) {}
  }

  async function fetchNews() {
    try {
      const resp = await fetch(`/api/news?symbol=${encodeURIComponent(state.symbol)}`, { cache: "no-store" });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data && Array.isArray(data.items)) {
        state.rawNewsItems = data.items;
        mapNewsToBars();
        requestDraw();
      }
    } catch (_) {}
  }

  async function switchSymbol(newSym) {
    if (!newSym) return;
    savePrefs();
    syncStateFromSymbolManager(newSym);
    state.candles = [];
    state.dataKey = null;
    state.indData = {};
    state.paneData = [];
    state.historyDone = false;
    state.selectedDrawingIdx = null;
    state.activeDrawTool = null;
    state.draftPoints = [];
    state.draftPreviewPoint = null;
    const symBtn = document.getElementById("symbol-btn");
    if (symBtn) symBtn.textContent = state.symbol.replace("_USDT", "USDT.P");
    renderSuperCoinRows();
    scheduleSavePrefs();
    await loadInitialCandles();
    fetchNews();
  }

  async function loadInitialCandles() {
    const key = `${state.symbol}:${state.interval}`;
    try {
      const resp = await fetch(`/api/klines?symbol=${encodeURIComponent(state.symbol)}&interval=${encodeURIComponent(state.interval)}&limit=500`, { cache: "no-store" });
      if (!resp.ok) return;
      const data = await resp.json();
      const rows = Array.isArray(data?.candles) ? data.candles.filter(isValidCandleRow) : [];
      if (rows.length > 0) {
        state.candles = rows.slice(-MAX_CANDLES);
        state.dataKey = key;
        state.rightIdx = state.candles.length - 1 + PAD_BARS;
        state.following = true;
        clampView();
        mapNewsToBars();
        requestDraw();
        fetchIndicators();
      }
    } catch (_) {}
  }

  async function pollTick() {
    if (!state.symbol || !state.interval) return;
    try {
      const resp = await fetch(`/api/tick?symbol=${encodeURIComponent(state.symbol)}&interval=${encodeURIComponent(state.interval)}`, { cache: "no-store" });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data && Number.isFinite(Number(data.price))) {
        state.lastPrice = Number(data.price);
      }
      if (data && isValidCandleRow(data.candle) && state.candles.length > 0) {
        const lastIdx = state.candles.length - 1;
        const lastC = state.candles[lastIdx];
        if (data.candle.time === lastC.time) {
          state.candles[lastIdx] = data.candle;
        } else if (data.candle.time > lastC.time) {
          state.candles.push(data.candle);
          if (state.candles.length > MAX_CANDLES) state.candles.shift();
          if (state.following) {
            state.rightIdx = state.candles.length - 1 + PAD_BARS;
            clampView();
          }
          fetchIndicators();
        }
      }
      requestDraw();
    } catch (_) {}
  }

  function buildTfBar() {
    const tfBar = document.getElementById("tf-bar");
    if (!tfBar) return;
    tfBar.innerHTML = "";
    for (const [lbl, iv] of TIMEFRAMES) {
      const b = document.createElement("button");
      b.className = state.interval === iv ? "tf-btn active" : "tf-btn";
      b.textContent = lbl;
      b.onclick = async () => {
        if (state.interval === iv) return;
        state.interval = iv;
        state.historyDone = false;
        buildTfBar();
        scheduleSavePrefs();
        await loadInitialCandles();
      };
      tfBar.appendChild(b);
    }
  }

  function buildSettingsModal() {
    const modal = document.getElementById("settings-modal");
    if (!modal) return;
    modal.innerHTML = `
      <div class="modal-card" style="max-width:420px;">
        <div class="modal-head">
          <span>Chart Settings</span>
          <button id="close-settings-modal" class="btn-panel">✕</button>
        </div>
        <div class="modal-body">
          <div style="font-size:12px;font-weight:700;margin-bottom:6px;">Background Theme</div>
          <div id="bg-swatches" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;"></div>
          <button id="reset-view-btn" class="btn-panel">Reset Scale & View</button>
        </div>
      </div>
    `;
    document.getElementById("close-settings-modal").onclick = () => modal.classList.add("hidden");
    const swBox = document.getElementById("bg-swatches");
    for (const hex of BG_PRESETS) {
      const sw = document.createElement("button");
      sw.style.cssText = `width:26px;height:26px;border-radius:4px;border:1px solid var(--grid);background:${hex};cursor:pointer;`;
      sw.onclick = () => {
        state.bgCustom = true;
        applyTheme(hex);
        scheduleSavePrefs();
        requestDraw();
      };
      swBox.appendChild(sw);
    }
    document.getElementById("reset-view-btn").onclick = () => {
      setAutoScale(true);
      if (state.candles.length > 0) {
        state.rightIdx = state.candles.length - 1 + PAD_BARS;
        state.following = true;
        clampView();
      }
      requestDraw();
    };
  }

  const settingsBtn = document.getElementById("settings-btn");
  if (settingsBtn) {
    settingsBtn.onclick = () => {
      closeAllPopups("settings-modal");
      buildSettingsModal();
      document.getElementById("settings-modal").classList.remove("hidden");
    };
  }

  refreshAutoBtn();
  buildTfBar();
  syncSuperCoinUi();
  updateResponsiveScale();
  loadInitialCandles();
  fetchNews();
  pollSuperCoins(true);

  setInterval(pollTick, 2500);
  setInterval(() => {
    if (state.superCoinOpen) pollSuperCoins(false);
    else renderSuperCoinRows();
  }, 5000);
  setInterval(() => {
    if (state.newsEnabled && state.newsMarkers.length > 0) requestDraw();
  }, 1000);
})();
