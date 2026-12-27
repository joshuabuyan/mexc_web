import { SymbolChartStateManager, normalizeSymbol } from "./chartSymbolState.js";
import { NewsCirclePopupController } from "./newsCirclePopup.js";
import {
  POSITION_TOOLS,
  RECTANGLE_LIKE_TOOLS,
  getPositionLevels,
  hitTestDrawings,
  applyDrawingDrag,
  drawTradingViewOverlays,
} from "./tradingViewDrawingEngine.js";

(() => {
  // =====================================================================
  // 1. Exact Constants, Palette, Indicators & Drawing Tools
  // =====================================================================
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
  const TF_LABELS = {
    Min1: "1m", Min5: "5m", Min15: "15m", Min60: "1H",
    Hour4: "4H", Day1: "1D", Week1: "1W", Month1: "1M",
  };
  const TIMEFRAMES = [
    ["1m", "Min1"], ["5m", "Min5"], ["15m", "Min15"], ["1H", "Min60"],
    ["4H", "Hour4"], ["1D", "Day1"], ["1W", "Week1"], ["1M", "Month1"],
  ];

  const PAD_BARS = 4;
  const MIN_VISIBLE = 15;
  const MAX_VISIBLE = 3000;
  const MAX_CANDLES = 50000;

  const SWATCHES = [
    "#000000", "#f2f2f2", "#338cff", "#40c7f2", "#ffb838",
    "#a87ae8", "#fa8cbf", "#8cd973", "#ff7333", "#f0544f",
  ];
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
  const NO_COLOR_KINDS = new Set(["supertrend"]);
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
    oi: { name: "Open Interest", params: [], defaults: {} },
    funding: { name: "Funding %", params: [], defaults: {} },
    basis: { name: "Basis %", params: [], defaults: {} },
    lsr: { name: "Long/Short", params: [], defaults: {} },
  };
  const DERIV_PANES = new Set(["oi", "funding", "basis", "lsr"]);
  const PANE_ORDER = [
    "volume", "rsi", "macd", "stoch", "stochrsi", "mfi", "roc", "mom",
    "uo", "trix", "ao", "ac", "ppo", "apo", "dpo", "cmo", "adx", "aroon",
    "vortex", "tsi", "cmf", "adl", "atr", "cci", "obv", "willr", "oi", "funding", "basis", "lsr", "off"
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
    oi: { lines: [["v", "#3db8f5"]], levels: [], fixed: null },
    funding: { lines: [], hist: "v", levels: [0], fixed: null },
    basis: { lines: [["v", "#f0b90b"]], levels: [0], fixed: null },
    lsr: { lines: [["v", "#c58bff"]], levels: [1], fixed: null },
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

  // =====================================================================
  // 2. Helper Functions (Formatting, Color Math, Labels)
  // =====================================================================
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
  function rgbToHsv(r, g, b) {
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, s = max === 0 ? 0 : d / max, v = max;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h, s, v];
  }
  function hsvToRgb(h, s, v) {
    const i = Math.floor(h * 6), f = h * 6 - i;
    const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
    switch (i % 6) {
      case 0: return [v, t, p];
      case 1: return [q, v, p];
      case 2: return [p, v, t];
      case 3: return [p, q, v];
      case 4: return [t, p, v];
      default: return [v, p, q];
    }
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

  function overlayLabel(key, p) {
    const kind = OVERLAY_MAP[key].kind;
    if (["ema", "sma", "wma", "hma", "tema", "dema", "vwma", "mcginley", "linreg", "donchian"].includes(kind)) {
      return `${kind.toUpperCase()} ${p.period}`;
    }
    if (kind === "alma") return `ALMA ${p.period}, ${p.sigma}, ${p.offset}`;
    if (kind === "regchan") return `RegChan ${p.period}, ${p.mult}`;
    if (kind === "pivots") return "Pivots D";
    if (kind === "ichimoku") return `Ichimoku ${p.tenkan},${p.kijun},${p.senkou}`;
    if (kind === "chandelier") return `Chandelier ${p.period}, ${p.mult}`;
    if (kind === "bb") return `BB ${p.period}, ${p.mult}`;
    if (kind === "vwap") return "VWAP";
    if (kind === "supertrend") return `Supertrend ${p.period}, ${p.mult}`;
    if (kind === "psar") return `PSAR ${p.step}, ${p.max}`;
    if (kind === "keltner") return `Keltner ${p.period}, ${p.mult}`;
    return key;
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

  function fmtNum(val) {
    const v = Number(val);
    if (!Number.isFinite(v)) return "--";
    if (Math.abs(v) >= 1e9) return (v / 1e9).toFixed(2) + "B";
    if (Math.abs(v) >= 1e6) return (v / 1e6).toFixed(2) + "M";
    if (Math.abs(v) >= 1e4) return (v / 1e3).toFixed(2) + "K";
    if (Math.abs(v) >= 1) return v.toFixed(2);
    return v.toFixed(6);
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

  const DISPLAY_TZ_OFFSET_SEC = 8 * 3600; // UTC+8 (Asia/Manila / Singapore / HK)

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

  // =====================================================================
  // 3. Fullscreen / Mobile URL Bar Hide Enforcement
  // =====================================================================
  function requestFullview() {
    window.scrollTo(0, 1);
    const el = document.documentElement;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      const fn = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (fn) {
        fn.call(el).catch(() => {});
      }
    }
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock("landscape").catch(() => {});
    }
  }

  let autoFsTriggered = false;
  function tryAutoFullscreen() {
    if (autoFsTriggered) return;
    autoFsTriggered = true;
    requestFullview();
  }
  window.addEventListener("pointerdown", tryAutoFullscreen, { once: true, passive: true });
  window.addEventListener("touchstart", tryAutoFullscreen, { once: true, passive: true });
  window.addEventListener("load", () => {
    setTimeout(() => window.scrollTo(0, 1), 100);
  });

  // =====================================================================
  // 4. Application State & Integrity-Secured Dual-Layer Cache (v4)
  // =====================================================================
  const PREFS_KEY = "mexc_chart_secure_v4";
  const CACHE_SALT = "MEXC_CHART_INTEGRITY_2026_V4";
  const IDB_NAME = "mexc_chart_vault";
  const IDB_STORE = "snapshots";

  const state = {
    symbol: "ZEC_USDT",
    interval: "Min15",
    coins: [{ symbol: "ZEC_USDT", label: "ZECUSDT.P", base: "ZEC" }],
    coinsOk: false,
    coinsLoading: true,

    candles: [], // [{time, open, high, low, close, volume}]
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
    olderBusy: false,
    olderRetryAt: 0,

    activeOverlays: new Set(["EMA1", "EMA2"]),
    panes: ["volume"], // lower panes, top to bottom (up to MAX_PANES)
    paneHeights: {}, // pane key -> fraction of chart height, set by dragging
    params: {},
    colors: {},
    indData: {},
    paneData: {}, // pane key -> rows
    sessions: { asia: false, london: false, ny: false },
    oiSignals: false,
    oiSigSens: "normal",
    tpl: {}, // Template indicators on/off by key (key "plan" = the entry/SL/TP indicator)
    tplCfg: { sweep: true, ema: true, kzGate: false, htf: true, pivLb: 2, swingLeg: true, pdGate: true, bounce: true, pdWeekly: false, h4Hard: false, be: true, panel: true, compr: 1, minScore: 50, minSetup: 15, minZone: 40, minRR: 1, fee: 0.08, rev: 5, entry: 0.382, entryMax: 0.79, slBuf: 0.2, maxSlAtr: 1.8, maxRiskPctOfLeg: 0.28, colEntry: "#000000", colSl: "#000000", colTp: "#000000", fibTp1: 1.272, fibTp3: 2.618, expiry: 12, hist: 5, idm: true, idm2h: true, idmLb: 2, idmEntry: 0.382, idmTp: 2.382, idmBufTk: 1, idmMinLeg: 1.5, idmExpiry: 12, idmCloseOnly: true, lock: true, idm30m: true, idmSkipLow: true, idmMaxFeeR: 0.1, idmNeedTrend: true, regimeGate: true, liqAware: true, macroGate: true },
    indTab: "std",
    htfLevels: null,
    tplStruct: null,
    oiSigData: null, // {key, map}

    lastPrice: null,
    lastTickTime: 0,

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
    drawCursorPos: null,
    selectedDrawingIdx: null,
    wasAlreadySelected: false,
    draggingDrawing: false,
    draggingHandleId: null,
    draggingAnchorIdx: null,
    dragMoved: false,
    dragLastTime: 0,
    dragLastPrice: 0,

    // Super Coin OI Conviction state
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
    tickFails: 0,
  };

  for (const [k, _kind, defaults, color] of OVERLAYS) {
    state.params[k] = { ...defaults };
    state.colors[k] = color;
  }
  for (const [k, spec] of Object.entries(PANE_DEFS)) {
    state.params[k] = { ...spec.defaults };
  }

  const MAX_PANES = 3;
  const MIN_PANE_PX = 36;
  const cleanPanes = (list) =>
    [...new Set(list)].filter((k) => k !== "off" && PANE_ORDER.includes(k)).slice(0, MAX_PANES);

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

  // Indicators, their settings and panes are shared by all coins (saved in prefs).
  // Only drawings are kept per symbol.
  function syncStateFromSymbolManager(sym = state.symbol) {
    const snap = symbolState.switchSymbol(sym);
    state.symbol = snap.symbol;
    state.drawingsBySymbol[snap.symbol] = snap.drawings;
  }

  function getDrawings() {
    const list = symbolState.getDrawings(state.symbol);
    state.drawingsBySymbol[state.symbol] = list;
    return list;
  }

  // Hydrate initial per-symbol drawings/indicators from SymbolChartStateManager
  syncStateFromSymbolManager(state.symbol);

  function isValidCandleRow(r) {
    if (!r || !Number.isFinite(r.time) || !Number.isFinite(r.open) || !Number.isFinite(r.high) ||
      !Number.isFinite(r.low) || !Number.isFinite(r.close)) return false;
    return r.low > 0 && r.open > 0 && r.high > 0 && r.close > 0 &&
      r.high >= Math.max(r.open, r.close) && r.low <= Math.min(r.open, r.close);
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
      console.warn("Chart cache integrity verification failed — discarding corrupted/tampered cache.");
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
      pane: state.panes[0] || "off",
      panes: state.panes,
      paneHeights: state.paneHeights,
      sessions: state.sessions,
      oiSignals: state.oiSignals,
      oiSigSens: state.oiSigSens,
      tpl: state.tpl,
      tplCfg: state.tplCfg,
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
      const cachedPaneData = {};
      for (const key of state.panes) {
        const arr = state.paneData[key];
        if (Array.isArray(arr) && arr.length > 0) {
          cachedPaneData[key] = arr.filter((r) => r && r.time >= minCachedTs);
        }
      }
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
    if (Array.isArray(data.panes)) {
      state.panes = cleanPanes(data.panes);
    } else if (data.pane && PANE_ORDER.includes(data.pane)) {
      state.panes = cleanPanes([data.pane]); // saved by the single-pane version
    }
    if (data.sessions && typeof data.sessions === "object") {
      for (const k of ["asia", "london", "ny"]) state.sessions[k] = data.sessions[k] === true;
    }
    if (typeof data.oiSignals === "boolean") state.oiSignals = data.oiSignals;
    if (data.tpl && typeof data.tpl === "object") {
      for (const k of Object.keys(data.tpl)) if (data.tpl[k] === true) state.tpl[k] = true;
    }
    if (data.tplCfg && typeof data.tplCfg === "object") {
      for (const k of Object.keys(state.tplCfg)) {
        const v = data.tplCfg[k];
        if (typeof state.tplCfg[k] === "boolean" ? typeof v === "boolean" : Number.isFinite(v) && v >= 0 && v <= 50) state.tplCfg[k] = v;
      }
      if (data.tplCfg.rev !== 5) { state.tplCfg.swingLeg = true; state.tplCfg.entry = 0.382; state.tplCfg.maxSlAtr = 1.8; state.tplCfg.maxRiskPctOfLeg = 0.28; state.tplCfg.rev = 5; } // saved before the multi-scenario & ATR-capped SL update
      for (const k of ["colEntry", "colSl", "colTp"]) if (/^#[0-9a-f]{6}$/i.test(data.tplCfg[k])) state.tplCfg[k] = data.tplCfg[k];
    }
    if (typeof data.oiSigSens === "string" && data.oiSigSens in SIG_SENS) state.oiSigSens = data.oiSigSens;
    if (data.paneHeights && typeof data.paneHeights === "object") {
      for (const [k, v] of Object.entries(data.paneHeights)) {
        if (PANE_ORDER.includes(k) && Number.isFinite(v) && v > 0 && v < 1) state.paneHeights[k] = v;
      }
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
    syncStateFromSymbolManager(state.symbol);
    if (data.view && typeof data.view === "object") {
      state.restoredView = data.view;
    }

    const mc = data.marketCache;
    if (hydrateCandles && mc && mc.key === `${state.symbol}:${state.interval}` && Array.isArray(mc.candles) && mc.candles.length > 0) {
      state.candles = mc.candles.filter(isValidCandleRow).map((r) => (Number.isFinite(r.volume) ? r : { ...r, volume: 0 }));
      state.dataKey = mc.key;
      state.indData = mc.indData && typeof mc.indData === "object" ? mc.indData : {};
      state.paneData = mc.paneData && !Array.isArray(mc.paneData) ? mc.paneData : {};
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

  // =====================================================================
  // 5. Canvas & Responsive Geometry + Time <-> Bar Coordinate Mapping
  // =====================================================================
  const canvas = document.getElementById("chart-canvas");
  const ctx = canvas.getContext("2d");
  const chartContainer = document.getElementById("chart-container");

  function updateResponsiveScale() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const s = clamp(Math.min(w / 560, h / 300), 0.65, 1.2);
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
    const paneOn = state.panes.length > 0;

    let priceTop = 52 * s;
    let priceBottom, paneTop, paneBottom;
    const panes = [];
    if (paneOn) {
      const n = state.panes.length;
      const defFrac = n === 1 ? 0.18 : n === 2 ? 0.15 : 0.13;
      const sizes = state.panes.map((k) => Math.max(MIN_PANE_PX, H * (state.paneHeights[k] || defFrac)));
      // the price chart always keeps at least 35% of the room
      const maxTotal = Math.max(MIN_PANE_PX, (H - timeBand - priceTop) * 0.65);
      const total = sizes.reduce((a, v) => a + v, 0);
      const fit = total > maxTotal ? maxTotal / total : 1;
      paneBottom = H - timeBand - 2;
      let bottom = paneBottom;
      for (let i = n - 1; i >= 0; i--) {
        const size = sizes[i] * fit;
        const top = bottom - (size - 1);
        panes.unshift({ key: state.panes[i], top, bottom, height: Math.max(1, bottom - top), size });
        bottom = top - 7;
      }
      paneTop = panes[0].top;
      priceBottom = paneTop - 7;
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
      panes,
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

  // =====================================================================
  // 6. Scale Mode & News Mapping
  // =====================================================================
  function refreshAutoBtn() {
    const btn = document.getElementById("auto-btn");
    btn.className = state.autoScale ? "btn-primary" : "btn-panel";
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

  // =====================================================================
  // 7. Canvas Rendering Engine
  // =====================================================================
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
      drawTradingViewOverlays(ctx, d, g, makeDrawingMapper(g), s, isSelected, computeRiskPlan(d));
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
    } else if (["circle", "ellipse", "fib_circles"].includes(tool) && screenPts.length >= 2) {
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
    } else if (["text", "note", "anchored_note", "signpost", "callout", "price_label", "arrow_marker", "flag_mark"].includes(tool)) {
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
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      const hr = 5 * s, ir = 2.4 * s;
      for (const [sx, sy] of screenPts) {
        ctx.fillStyle = BLUE;
        ctx.beginPath(); ctx.arc(sx, sy, hr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(sx, sy, ir, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  const SESSION_DEFS = [
    ["asia", "Asia", 0, 8, "#e0a43a"],
    ["london", "London", 7, 16, "#3db8f5"],
    ["ny", "New York", 13, 21, "#e0558f"],
  ];

  function computeSessionBoxes(loI, hiI) {
    const tf = INTERVAL_SECONDS[state.interval] || 900;
    if (tf > 14400) return [];
    const out = [];
    const start = Math.max(0, loI - Math.ceil(86400 / tf));
    for (const [id, name, h0, h1, col] of SESSION_DEFS) {
      if (!state.sessions[id]) continue;
      let cur = null;
      for (let i = start; i <= hiI; i++) {
        const c = state.candles[i];
        const hour = (c.time % 86400) / 3600;
        const day = Math.floor(c.time / 86400);
        if (hour >= h0 && hour < h1) {
          if (cur && cur.day === day) {
            cur.last = i;
            if (c.high > cur.high) cur.high = c.high;
            if (c.low < cur.low) cur.low = c.low;
          } else {
            if (cur) out.push(cur);
            cur = { id, name, col, day, first: i, last: i, high: c.high, low: c.low };
          }
        } else if (cur) {
          out.push(cur);
          cur = null;
        }
      }
      if (cur) out.push(cur);
    }
    return out;
  }

  const SIG_SENS = {
    // price-move percentile, minimum move in ATRs, minimum OI drop
    low: { pct: 0.95, minMove: 2.0, minOi: 0.005, label: "Low" },
    normal: { pct: 0.90, minMove: 1.5, minOi: 0.003, label: "Normal" },
    high: { pct: 0.80, minMove: 1.2, minOi: 0.002, label: "High" },
  };

  function percentile(sorted, q) {
    if (sorted.length === 0) return NaN;
    const pos = (sorted.length - 1) * q;
    const lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  // Thresholds are learned from this coin's own loaded history, so a quiet coin and a wild one both
  // get a sensible number of signals: the price move must be in the top slice of this coin's 12-bar
  // moves and OI must fall in the bottom slice of its 12-bar OI changes, each above a small floor.
  function computeOiSignals() {
    const d = state.oiSigData;
    const n = state.candles.length;
    if (!d || !d.map || n < 30) return [];
    const sens = SIG_SENS[state.oiSigSens] || SIG_SENS.normal;
    const ck = `${d.key}|${state.oiSigSens}|${n}|${state.candles[n - 1].time}|${state.candles[n - 1].close}|${d.map.size}`;
    if (state._sigKey === ck) return state._sigList;
    const W = 12;
    const rows = [];
    let atrSum = 0;
    for (let i = 0; i < n; i++) {
      const c = state.candles[i];
      atrSum += c.high - c.low;
      if (i >= 14) atrSum -= state.candles[i - 14].high - state.candles[i - 14].low;
      if (i < W + 14) continue;
      const p = state.candles[i - W];
      const oiNow = d.map.get(c.time), oiThen = d.map.get(p.time);
      const atr = atrSum / 14;
      if (!(oiNow > 0) || !(oiThen > 0) || !(atr > 0)) continue;
      rows.push({ i, move: (c.close - p.close) / atr, oiChg: oiNow / oiThen - 1 });
    }
    const out = [];
    let tMove = 2.0, tOi = 0.01;
    if (rows.length >= 120) {
      const absMoves = rows.map((r) => Math.abs(r.move)).sort((a, b) => a - b);
      const oiSorted = rows.map((r) => r.oiChg).sort((a, b) => a - b);
      tMove = Math.max(sens.minMove, percentile(absMoves, sens.pct));
      tOi = Math.min(-sens.minOi, percentile(oiSorted, 1 - sens.pct));
    }
    let lastAt = -1e9;
    for (const r of rows) {
      if (Math.abs(r.move) < tMove || r.oiChg > tOi) continue;
      if (r.i - lastAt < W) continue;
      lastAt = r.i;
      out.push({ i: r.i, dir: r.move > 0 ? "weak" : "flush", oiChg: r.oiChg });
    }
    state._sigKey = ck;
    state._sigList = out;
    state._sigStats = { rows: rows.length, tMove, tOi, adaptive: rows.length >= 120 };
    return out;
  }

  async function refreshOiSignalData() {
    if (!state.oiSignals) return;
    const sym = state.symbol, iv = state.interval, key = `${sym}:${iv}`;
    if (state.oiSigData && state.oiSigData.key === key && Date.now() - (state.oiSigData.at || 0) < 60000) return;
    try {
      const rows = await apiJson(`/api/indicator/oi?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(iv)}&params=%7B%7D`);
      if (state.dataKey !== key) return;
      const map = new Map();
      if (Array.isArray(rows)) for (const r of rows) if (r && Number.isFinite(r.v)) map.set(r.time, r.v);
      const src = Array.isArray(rows) && rows.length ? (rows[rows.length - 1].src || null) : null;
      state.oiSigData = { key, map, src, at: Date.now() };
    } catch (_) {
      state.oiSigData = { key, map: new Map(), at: Date.now() };
    }
    requestDraw();
  }

  // Short plain-language read shown beside a derivatives pane's number.
  // Percent thresholds are the usual BTC-like levels scaled by how much this coin normally moves in 4 hours.
  function paneNote(key, j) {
    const n = state.candles.length;
    if (j < 0 || j >= n) return null;
    const GOOD = GREEN, BAD = RED, WARN = "#f0b90b";
    const pct = (v) => `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}%`;
    const fundingPer8h = (jj) => {
      const arr = state.paneData.funding;
      const row = rowAt(arr, jj);
      if (!row || !Number.isFinite(row.v)) return null;
      const m = /(\d+)h$/.exec((arr[arr.length - 1] && arr[arr.length - 1].src) || "");
      return (row.v * 8) / (m ? Math.max(1, parseInt(m[1], 10)) : 8);
    };
    if (key === "funding") {
      const f = fundingPer8h(j);
      if (f === null) return null;
      if (f > 0.05) return ["overleveraged longs", WARN];
      if (f >= 0.01) return ["moderately bullish", GOOD];
      if (f > -0.01) return ["neutral", THEME.muted];
      if (f >= -0.05) return ["moderately bearish", BAD];
      return ["shorts dominate, squeeze or bottom potential", WARN];
    }
    if (key === "basis") {
      const row = rowAt(state.paneData.basis, j);
      if (!row || !Number.isFinite(row.v)) return null;
      if (row.v > 0.1) return ["premium to index, bullish demand", GOOD];
      if (row.v < -0.1) return ["discount to index, bearish", BAD];
      return ["in line with index", THEME.muted];
    }
    if (key === "lsr") {
      const row = rowAt(state.paneData.lsr, j);
      if (!row || !Number.isFinite(row.v)) return null;
      if (row.v > 1.5) return ["longs crowded", WARN];
      if (row.v < 0.75) return ["shorts crowded", WARN];
      return ["balanced", THEME.muted];
    }
    if (key === "oi") {
      const tf = INTERVAL_SECONDS[state.interval] || 900;
      const L = Math.max(1, Math.round(14400 / tf));
      if (j < L) return null;
      const now = rowAt(state.paneData.oi, j), then = rowAt(state.paneData.oi, j - L);
      if (!now || !then || !(now.v > 0) || !(then.v > 0)) return null;
      const moves = [];
      for (let k = L; k < n; k += Math.max(1, Math.floor(L / 2))) moves.push(Math.abs(state.candles[k].close / state.candles[k - L].close - 1));
      moves.sort((x, y) => x - y);
      const k = Math.min(3, Math.max(0.5, (moves.length ? moves[Math.floor(moves.length / 2)] : 0.01) / 0.01));
      const tP = 0.01 * k, tO = 0.015 * k;
      const price = state.candles[j].close / state.candles[j - L].close - 1;
      const oiChg = now.v / then.v - 1;
      const f = fundingPer8h(j);
      const head = `${pct(oiChg)} OI`;
      const up = price >= tP, down = price <= -tP, oiUp = oiChg >= tO, oiDown = oiChg <= -tO;
      if (up && oiUp && f !== null && f > 0.05) return [`${head}, crowded longs, correction risk`, WARN];
      if (up && oiUp && f !== null && f < -0.01) return [`${head}, short squeeze setup`, GOOD];
      if (up && oiUp) return [`${head}, new longs, healthy trend`, GOOD];
      if (up && oiDown) return [`${head}, short covering, weak`, GOOD];
      if (down && oiUp && f !== null && f > 0.03) return [`${head}, trapped longs, liquidation risk`, BAD];
      if (down && oiUp) return [`${head}, aggressive new shorts`, BAD];
      if (down && oiDown && f !== null && f < -0.05) return [`${head}, shorts closing, possible reversal up`, WARN];
      if (down && oiDown) return [`${head}, longs closing, weak`, BAD];
      if (oiUp) return [`${head}, positions building`, THEME.muted];
      if (oiDown) return [`${head}, positions closing`, THEME.muted];
      return [`${head}, flat`, THEME.muted];
    }
    return null;
  }

  // =====================================================================
  // Template indicators: the ICT/SMC chart template from the Cryptex engine
  // (order blocks, FVG, BOS/CHoCH, liquidity, VWAP, kill zones, OTE, Ichimoku, SAR, fractals).
  // Everything is computed from the loaded candles; formulas follow TechnicalAnalysis_v9_6.
  // =====================================================================
  const TPL_GROUPS = [
    ["Structure", [["ob", "Order Blocks"], ["fvg", "Fair Value Gaps"], ["bos", "BOS / CHoCH"], ["swing", "Swing HH HL LH LL"]]],
    ["Liquidity", [["pd", "PDH / PDL"], ["pw", "PWH / PWL"], ["eq", "EQH / EQL (BSL, SSL)"]]],
    ["VWAP and Kill Zones", [["vwap", "Daily VWAP ±1σ 2σ"], ["kz", "Kill Zones"]]],
    ["Bot extras", [["ote", "OTE zone"], ["ichi", "Ichimoku cloud"], ["sar", "Parabolic SAR"], ["frac", "Fractals"]]],
  ];
  const TPL_KEYS = TPL_GROUPS.flatMap((g) => g[1].map((x) => x[0]));
  const KZ_DEFS = [
    // name, start minute (UTC), end minute (UTC), colour, label — windows from the bot's _SMC_KILLZONES
    ["Asian", 0, 420, "#8b9bb4", "ASIA"],
    ["London KZ", 420, 600, "#3db8f5", "LON KZ"],
    ["NY KZ", 720, 900, "#e0a43a", "NY KZ"],
    ["Silver Bullet", 840, 900, "#e0558f", "SB"],
    ["London Close", 900, 960, "#c58bff", "LON CL"],
    ["PM Reset", 1050, 1200, "#7f8fa6", "PM"],
  ];

  function tplPivots(C, lb) {
    // fractal pivots: the high (low) is strictly above (below) every neighbour within lb bars
    const hi = [], lo = [], n = C.length;
    for (let i = lb; i < n - lb; i++) {
      let isH = true, isL = true;
      for (let k = i - lb; k <= i + lb; k++) {
        if (k === i) continue;
        if (!(C[i].high > C[k].high)) isH = false;
        if (!(C[i].low < C[k].low)) isL = false;
        if (!isH && !isL) break;
      }
      if (isH) hi.push({ i, p: C[i].high });
      if (isL) lo.push({ i, p: C[i].low });
    }
    return { hi, lo };
  }

  function tplModel() {
    const C = state.candles, n = C.length;
    if (n < 12) return null;
    const on = state.tpl;
    if (!on.plan || !TPL_KEYS.some((k) => on[k])) return null;
    const last = C[n - 1];
    const key = [state.symbol, state.interval, n, last.time, last.high, last.low, last.close, TPL_KEYS.map((k) => (on[k] ? 1 : 0)).join(""),
      state.htfLevels ? state.htfLevels.key : ""].join("|");
    if (state._tplKey === key) return state._tpl;
    const tf = INTERVAL_SECONDS[state.interval] || 900;
    const m = { tf };

    // ATR(14) as a simple average of the true range
    const atr = new Array(n).fill(0);
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const tr = i === 0 ? C[i].high - C[i].low : Math.max(C[i].high - C[i].low, Math.abs(C[i].high - C[i - 1].close), Math.abs(C[i].low - C[i - 1].close));
      acc += tr;
      if (i >= 14) acc -= i - 14 === 0 ? C[0].high - C[0].low : Math.max(C[i - 14].high - C[i - 14].low, Math.abs(C[i - 14].high - C[i - 15].close), Math.abs(C[i - 14].low - C[i - 15].close));
      atr[i] = acc / Math.min(i + 1, 14);
    }

    // suffix helpers: lowest close / highest close / lowest low / highest high from index j to the end
    const needZones = on.ob || on.fvg;
    let sMinC, sMaxC, sMinL, sMaxH;
    if (needZones) {
      sMinC = new Array(n + 1).fill(Infinity); sMaxC = new Array(n + 1).fill(-Infinity);
      sMinL = new Array(n + 1).fill(Infinity); sMaxH = new Array(n + 1).fill(-Infinity);
      for (let i = n - 1; i >= 0; i--) {
        sMinC[i] = Math.min(sMinC[i + 1], C[i].close); sMaxC[i] = Math.max(sMaxC[i + 1], C[i].close);
        sMinL[i] = Math.min(sMinL[i + 1], C[i].low); sMaxH[i] = Math.max(sMaxH[i + 1], C[i].high);
      }
    }

    if (on.ob) {
      // bot rule: the last opposite candle before a displacement candle whose body exceeds half its range;
      // the block dies when any later candle closes beyond its 50% midpoint (CE)
      const bull = [], bear = [];
      for (let i = 2; i < n - 1; i++) {
        const c = C[i], nx = C[i + 1], rng = c.high - c.low, ce = (c.high + c.low) / 2;
        if (!(rng > 0)) continue;
        if (c.close < c.open && nx.close > nx.open && nx.close - nx.open > rng * 0.5 && (i + 2 > n - 1 || sMinC[i + 2] >= ce)) bull.push({ i, lo: c.low, hi: c.high, dir: 1 });
        if (c.close > c.open && nx.close < nx.open && nx.open - nx.close > rng * 0.5 && (i + 2 > n - 1 || sMaxC[i + 2] <= ce)) bear.push({ i, lo: c.low, hi: c.high, dir: -1 });
      }
      m.ob = bull.slice(-4).concat(bear.slice(-4));
    }

    if (on.fvg) {
      // bullish: low[i] > high[i-2]; bearish: high[i] < low[i-2]; shrinks as price fills it, dies when filled
      const out = { 1: [], [-1]: [] };
      for (let i = 2; i < n; i++) {
        const minGap = 0.1 * atr[i];
        if (C[i].low > C[i - 2].high && C[i].low - C[i - 2].high >= minGap) {
          const lo = C[i - 2].high, hi = C[i].low, minAfter = i + 1 <= n - 1 ? sMinL[i + 1] : Infinity;
          if (minAfter > lo) out[1].push({ i: i - 1, lo, hi: Math.min(hi, minAfter), ce: (lo + hi) / 2, dir: 1 });
        }
        if (C[i].high < C[i - 2].low && C[i - 2].low - C[i].high >= minGap) {
          const lo = C[i].high, hi = C[i - 2].low, maxAfter = i + 1 <= n - 1 ? sMaxH[i + 1] : -Infinity;
          if (maxAfter < hi) out[-1].push({ i: i - 1, lo: Math.max(lo, maxAfter), hi, ce: (lo + hi) / 2, dir: -1 });
        }
      }
      m.fvg = out[1].slice(-5).concat(out[-1].slice(-5));
    }

    if (on.bos || on.eq || on.frac) m.p2 = tplPivots(C, 2);

    if (on.bos) {
      // bot rule: close beyond the last swing by > 0.3 ATR with a body > 0.5 ATR; CHoCH when it flips the trend
      const ev = [];
      let lastH = null, lastL = null, pi = 0, qi = 0, trend = 0;
      const { hi, lo } = m.p2;
      for (let i = 0; i < n; i++) {
        while (pi < hi.length && hi[pi].i + 2 <= i) { lastH = { ...hi[pi], used: false }; pi++; }
        while (qi < lo.length && lo[qi].i + 2 <= i) { lastL = { ...lo[qi], used: false }; qi++; }
        const a = atr[i] > 0 ? atr[i] : 1e-9, body = Math.abs(C[i].close - C[i].open);
        if (lastH && !lastH.used && C[i].close > lastH.p && C[i].close - lastH.p > 0.3 * a && body > 0.5 * a) {
          ev.push({ i, from: lastH.i, price: lastH.p, dir: 1, choch: trend === -1 }); lastH.used = true; trend = 1;
        }
        if (lastL && !lastL.used && C[i].close < lastL.p && lastL.p - C[i].close > 0.3 * a && body > 0.5 * a) {
          ev.push({ i, from: lastL.i, price: lastL.p, dir: -1, choch: trend === 1 }); lastL.used = true; trend = -1;
        }
      }
      m.bos = ev;
    }

    if (on.swing || on.ote) m.p5 = tplPivots(C, on.swing ? 3 : 5);
    if (on.swing) {
      const lab = [];
      let ph = null, pl = null;
      for (const p of m.p5.hi) { lab.push({ i: p.i, p: p.p, t: ph !== null && p.p > ph ? "HH" : "LH", up: true }); ph = p.p; }
      for (const p of m.p5.lo) { lab.push({ i: p.i, p: p.p, t: pl !== null && p.p > pl ? "HL" : "LL", up: false }); pl = p.p; }
      m.swing = lab;
    }

    if (on.eq) {
      // cluster fractal pivots within 0.25% of price; two or more pivots = equal highs / lows still unswept
      const price = last.close, tol = price * 0.0025;
      const cluster = (piv, isHigh) => {
        const src = piv.filter((p) => p.i >= n - 400).sort((a, b) => a.p - b.p);
        const res = [];
        let grp = [];
        const flush = () => {
          if (grp.length >= 2) {
            const lvl = grp.reduce((s, x) => s + x.p, 0) / grp.length;
            const lastI = Math.max(...grp.map((x) => x.i)), firstI = Math.min(...grp.map((x) => x.i));
            let swept = false;
            for (let k = lastI + 1; k < n && !swept; k++) swept = isHigh ? C[k].high > lvl : C[k].low < lvl;
            if (!swept) res.push({ p: lvl, i0: firstI, n: grp.length });
          }
        };
        for (const x of src) {
          if (grp.length && Math.abs(x.p - grp[0].p) > tol) { flush(); grp = []; }
          grp.push(x);
        }
        flush();
        return res;
      };
      const eqh = cluster(m.p2.hi, true), eql = cluster(m.p2.lo, false);
      const bsl = eqh.filter((z) => z.p > price).sort((a, b) => a.p - b.p)[0];
      const ssl = eql.filter((z) => z.p < price).sort((a, b) => b.p - a.p)[0];
      m.eq = [
        ...eqh.map((z) => ({ ...z, t: z === bsl ? "BSL" : "EQH", up: true })),
        ...eql.map((z) => ({ ...z, t: z === ssl ? "SSL" : "EQL", up: false })),
      ].slice(-8);
    }

    if (on.vwap && tf < 86400) {
      const vw = new Array(n).fill(NaN), sd = new Array(n).fill(NaN);
      let day = -1, pv = 0, v = 0, pv2 = 0;
      for (let i = 0; i < n; i++) {
        const d = Math.floor(C[i].time / 86400);
        if (d !== day) { day = d; pv = 0; v = 0; pv2 = 0; }
        const tp = (C[i].high + C[i].low + C[i].close) / 3, vol = C[i].volume > 0 ? C[i].volume : 1;
        pv += tp * vol; v += vol; pv2 += tp * tp * vol;
        vw[i] = pv / v;
        sd[i] = Math.sqrt(Math.max(0, pv2 / v - vw[i] * vw[i]));
      }
      m.vwap = { vw, sd };
    }

    if (on.ote && m.p5 && m.p5.hi.length && m.p5.lo.length) {
      // bot compute_ote on the latest meaningful swing leg (at least 3 ATR); 0.618-0.786 is the entry zone
      const piv = [...m.p5.hi.map((x) => ({ ...x, h: true })), ...m.p5.lo.map((x) => ({ ...x, h: false }))].sort((a, b) => a.i - b.i);
      let pair = null;
      for (let k = piv.length - 1; k > 0 && !pair; k--) {
        for (let q = k - 1; q >= 0 && q >= k - 6; q--) {
          if (piv[q].h !== piv[k].h && Math.abs(piv[k].p - piv[q].p) >= 3 * atr[piv[k].i]) { pair = [piv[q], piv[k]]; break; }
        }
      }
      if (!pair) pair = [piv[piv.length - 2], piv[piv.length - 1]];
      const sh = pair[0].h ? pair[0] : pair[1], sl = pair[0].h ? pair[1] : pair[0];
      const leg = sh.p - sl.p;
      if (leg > 0) {
        const bull = sl.i < sh.i; // low then high: a rally, so pullbacks into the zone are buys
        const lv = (r) => (bull ? sh.p - r * leg : sl.p + r * leg);
        m.ote = { bull, from: Math.max(sh.i, sl.i), levels: [0.5, 0.618, 0.705, 0.786].map((r) => ({ r, p: lv(r) })) };
      }
    }

    if (on.ichi && n >= 52) {
      const mid = (i, len) => {
        let h = -Infinity, l = Infinity;
        for (let k = i - len + 1; k <= i; k++) { if (C[k].high > h) h = C[k].high; if (C[k].low < l) l = C[k].low; }
        return (h + l) / 2;
      };
      const ten = new Array(n).fill(NaN), kij = new Array(n).fill(NaN), sa = new Array(n).fill(NaN), sb = new Array(n).fill(NaN);
      for (let i = 0; i < n; i++) {
        if (i >= 8) ten[i] = mid(i, 9);
        if (i >= 25) kij[i] = mid(i, 26);
        if (i >= 25) sa[i] = (ten[i] + kij[i]) / 2;
        if (i >= 51) sb[i] = mid(i, 52);
      }
      m.ichi = { ten, kij, sa, sb };
    }

    if (on.sar && n >= 5) {
      // bot compute_parabolic_sar parameters: af 0.02 start, 0.02 step, 0.20 max
      const sar = new Array(n).fill(NaN), up = new Array(n).fill(true);
      let rising = C[1].close >= C[0].close, s = rising ? C[0].low : C[0].high, ep = rising ? C[0].high : C[0].low, af = 0.02;
      sar[0] = s; up[0] = rising;
      for (let i = 1; i < n; i++) {
        let sn = s + af * (ep - s);
        if (rising) {
          sn = Math.min(sn, C[i - 1].low, C[Math.max(0, i - 2)].low);
          if (C[i].low < sn) { rising = false; sn = ep; ep = C[i].low; af = 0.02; }
          else if (C[i].high > ep) { ep = C[i].high; af = Math.min(af + 0.02, 0.2); }
        } else {
          sn = Math.max(sn, C[i - 1].high, C[Math.max(0, i - 2)].high);
          if (C[i].high > sn) { rising = true; sn = ep; ep = C[i].high; af = 0.02; }
          else if (C[i].low < ep) { ep = C[i].low; af = Math.min(af + 0.02, 0.2); }
        }
        s = sn; sar[i] = s; up[i] = rising;
      }
      m.sar = { sar, up };
    }

    state._tplKey = key;
    state._tpl = m;
    return m;
  }

  // Previous-day / previous-week highs and lows come from the exchange's own Day and Week candles,
  // so they are right on any timeframe, even when the chart holds only a few hours of 1m bars.
  async function refreshHtfLevels() {
    if (!state.tpl.pd && !state.tpl.pw) return;
    const sym = state.symbol, key = sym;
    if (state.htfLevels && state.htfLevels.key === key && Date.now() - state.htfLevels.at < 300000) return;
    const prev = async (iv) => {
      try {
        const rows = await apiJson(`/api/candles?symbol=${encodeURIComponent(sym)}&interval=${iv}`);
        const ok = Array.isArray(rows) ? rows.filter(isValidCandleRow) : [];
        return ok.length >= 2 ? ok[ok.length - 2] : null;
      } catch (_) { return null; }
    };
    const [d, w] = await Promise.all([prev("Day1"), prev("Week1")]);
    if (sym !== state.symbol) return;
    state.htfLevels = { key, at: Date.now(), pd: d ? { h: d.high, l: d.low } : null, pw: w ? { h: w.high, l: w.low } : null };
    requestDraw();
  }

  // 4H / 1D / 1W candles for the unified Template v1 plan. Always the exchange's own candles, so the
  // same higher-timeframe picture is used whatever execution timeframe the chart is on.
  async function refreshTplStruct() {
    if (!state.tpl.plan || !(state.tplCfg.htf || state.tplCfg.idmNeedTrend)) return; // the sweep trend gate needs these too
    const sym = state.symbol;
    if (state.tplStruct && state.tplStruct.sym === sym && Date.now() - state.tplStruct.at < 300000) return;
    const get = async (iv) => {
      try {
        const rows = await apiJson(`/api/candles?symbol=${encodeURIComponent(sym)}&interval=${iv}`);
        return Array.isArray(rows) ? rows.filter(isValidCandleRow) : [];
      } catch (_) { return null; }
    };
    const [h4, d1, w1, h1, m15, m5] = await Promise.all(["Hour4", "Day1", "Week1", "Min60", "Min15", "Min5"].map(get));
    if (sym !== state.symbol || !h4 || !d1) return;
    state.tplStruct = { sym, at: Date.now(), h4, d1, w1: w1 || [], h1: h1 || [], m15: m15 || [], m5: m5 || [] };
    requestDraw();
  }

  // Zones, kill-zone bands, OTE and the Ichimoku cloud sit behind the candles.
  function drawTplUnder(ctx, g, py, slot, s, loI, hiI) {
    const m = tplModel();
    if (!m) return;
    const C = state.candles, n = C.length;
    const X = (i) => g.right - (state.rightIdx - i + 0.5) * slot;
    ctx.font = `${Math.round(8.5 * s)}px system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const zone = (i0, lo, hi, col, a, label, ceP) => {
      const x0 = Math.max(g.left, X(i0) - slot / 2), x1 = g.right;
      if (x1 <= x0) return;
      const yT = py(hi), yB = py(lo);
      ctx.fillStyle = hexWithAlpha(col, a);
      ctx.fillRect(x0, yT, x1 - x0, Math.max(1, yB - yT));
      ctx.strokeStyle = hexWithAlpha(col, 0.55);
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      ctx.strokeRect(x0, yT, x1 - x0, Math.max(1, yB - yT));
      if (ceP !== undefined) {
        ctx.setLineDash([4 * s, 3 * s]);
        ctx.beginPath(); ctx.moveTo(x0, py(ceP)); ctx.lineTo(x1, py(ceP)); ctx.stroke();
        ctx.setLineDash([]);
      }
      if (label) { ctx.fillStyle = hexWithAlpha(col, 0.95); ctx.fillText(label, x0 + 3, yT + 2 * s); }
    };

    if (state.tpl.kz && m.tf <= 3600) {
      const t0 = C[Math.max(0, loI)].time, t1 = C[Math.min(n - 1, hiI)].time;
      const idxOf = (t) => {
        let lo = 0, hi = n - 1;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (C[mid].time < t) lo = mid + 1; else hi = mid; }
        return lo;
      };
      for (let day = Math.floor(t0 / 86400) * 86400; day <= t1; day += 86400) {
        for (const [name, a, b, col, lab] of KZ_DEFS) {
          const ts = day + a * 60, te = day + b * 60;
          if (te < t0 || ts > t1) continue;
          const i0 = idxOf(ts), i1 = Math.min(n - 1, idxOf(te));
          const x0 = Math.max(g.left, X(i0) - slot / 2), x1 = Math.min(g.right, X(i1) - slot / 2 + (te > C[n - 1].time ? slot : 0));
          if (x1 <= x0 || ts > C[n - 1].time) continue;
          ctx.fillStyle = hexWithAlpha(col, name === "Silver Bullet" ? 0.12 : 0.06);
          ctx.fillRect(x0, g.priceTop, x1 - x0, g.priceHeight);
          if (x1 - x0 > 34 * s) { ctx.fillStyle = hexWithAlpha(col, 0.9); ctx.fillText(lab, x0 + 3, g.priceTop + 2 * s + (name === "Silver Bullet" ? 10 * s : 0)); }
        }
      }
    }

    if (m.ob) for (const z of m.ob) zone(z.i, z.lo, z.hi, z.dir > 0 ? "#26a69a" : "#ef5350", 0.14, z.dir > 0 ? "Bull OB" : "Bear OB", (z.lo + z.hi) / 2);
    if (m.fvg) for (const z of m.fvg) zone(z.i, z.lo, z.hi, z.dir > 0 ? "#4dd0e1" : "#ff8a65", 0.13, z.dir > 0 ? "FVG" : "FVG", z.ce >= z.lo && z.ce <= z.hi ? z.ce : undefined);

    if (m.ote) {
      const o = m.ote, a = o.levels[1].p, b = o.levels[3].p;
      zone(o.from, Math.min(a, b), Math.max(a, b), o.bull ? "#26a69a" : "#ef5350", 0.10, "");
    }

    if (m.ichi) {
      const { sa, sb } = m.ichi;
      const val = (arr, j) => (j - 26 >= 0 && j - 26 < n ? arr[j - 26] : NaN);
      for (let j = Math.max(26, loI); j < Math.min(n + 26, hiI + 27); j++) {
        const a0 = val(sa, j), b0 = val(sb, j), a1 = val(sa, j + 1), b1 = val(sb, j + 1);
        if (![a0, b0, a1, b1].every(Number.isFinite)) continue;
        ctx.fillStyle = hexWithAlpha(a0 >= b0 ? "#26a69a" : "#ef5350", 0.16);
        ctx.beginPath();
        ctx.moveTo(X(j), py(a0)); ctx.lineTo(X(j + 1), py(a1)); ctx.lineTo(X(j + 1), py(b1)); ctx.lineTo(X(j), py(b0));
        ctx.closePath(); ctx.fill();
      }
    }
  }

  // Lines, labels and markers drawn above the candles.
  function drawTplOver(ctx, g, py, slot, s, loI, hiI) {
    const m = tplModel();
    if (!m) return;
    const C = state.candles, n = C.length, on = state.tpl;
    const X = (i) => g.right - (state.rightIdx - i + 0.5) * slot;
    const fs = Math.round(8.5 * s);
    ctx.font = `${fs}px system-ui, sans-serif`;
    const fmt = (p) => (formatPrice(p));
    const hline = (p, col, dash, label, x0) => {
      const y = py(p);
      ctx.strokeStyle = hexWithAlpha(col, 0.9);
      ctx.lineWidth = 1;
      ctx.setLineDash(dash);
      ctx.beginPath(); ctx.moveTo(Math.max(g.left, x0 === undefined ? g.left : x0), y); ctx.lineTo(g.right, y); ctx.stroke();
      ctx.setLineDash([]);
      if (label) {
        ctx.fillStyle = hexWithAlpha(col, 1);
        ctx.textAlign = "right"; ctx.textBaseline = "bottom";
        ctx.fillText(`${label} ${fmt(p)}`, g.right - 4, y - 1);
      }
    };

    if (m.ote) {
      let lastY = -1e9;
      for (const lv of m.ote.levels) {
        const y = py(lv.p), showLabel = lv.r !== 0.705 && Math.abs(y - lastY) > fs + 2;
        if (showLabel) lastY = y;
        hline(lv.p, m.ote.bull ? "#26a69a" : "#ef5350", lv.r === 0.5 || lv.r === 0.705 ? [3 * s, 3 * s] : [], showLabel ? `OTE ${lv.r}` : "", X(m.ote.from));
      }
    }

    if (on.pd && state.htfLevels && state.htfLevels.pd) { hline(state.htfLevels.pd.h, "#f0b90b", [6 * s, 3 * s], "PDH"); hline(state.htfLevels.pd.l, "#f0b90b", [6 * s, 3 * s], "PDL"); }
    if (on.pw && state.htfLevels && state.htfLevels.pw) { hline(state.htfLevels.pw.h, "#c58bff", [8 * s, 3 * s], "PWH"); hline(state.htfLevels.pw.l, "#c58bff", [8 * s, 3 * s], "PWL"); }
    if (m.eq) for (const z of m.eq) hline(z.p, z.up ? "#ff8a65" : "#4dd0e1", [2 * s, 3 * s], z.t, X(z.i0));

    if (m.vwap) {
      const { vw, sd } = m.vwap;
      const series = [[0, "#ffd54f", [], 1.4], [1, "#ffd54f", [4 * s, 3 * s], 1], [-1, "#ffd54f", [4 * s, 3 * s], 1], [2, "#ff8a65", [2 * s, 3 * s], 1], [-2, "#4dd0e1", [2 * s, 3 * s], 1]];
      for (const [k, col, dash, lw] of series) {
        ctx.strokeStyle = hexWithAlpha(col, 0.9); ctx.lineWidth = lw * s; ctx.setLineDash(dash);
        ctx.beginPath();
        let pen = false, day = -1;
        for (let i = Math.max(0, loI - 1); i <= Math.min(n - 1, hiI + 1); i++) {
          const d = Math.floor(C[i].time / 86400);
          if (!Number.isFinite(vw[i])) { pen = false; continue; }
          if (d !== day) { pen = false; day = d; }
          const y = py(vw[i] + k * sd[i]);
          if (!pen) { ctx.moveTo(X(i), y); pen = true; } else ctx.lineTo(X(i), y);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]); ctx.lineWidth = 1;
      if (Number.isFinite(vw[n - 1])) { ctx.fillStyle = "#ffd54f"; ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillText(`VWAP ${fmt(vw[n - 1])}`, g.right - 4, py(vw[n - 1]) - 1); }
    }

    if (m.ichi) {
      const { ten, kij, sa, sb } = m.ichi;
      const line = (arr, col, shift, lw) => {
        ctx.strokeStyle = hexWithAlpha(col, 0.95); ctx.lineWidth = lw * s; ctx.setLineDash([]); ctx.beginPath();
        let pen = false;
        for (let i = Math.max(0, loI - 30); i <= Math.min(n - 1, hiI + 30); i++) {
          if (!Number.isFinite(arr[i])) { pen = false; continue; }
          const x = X(i + shift);
          if (x < g.left - slot || x > g.right + slot) { pen = false; continue; }
          if (!pen) { ctx.moveTo(x, py(arr[i])); pen = true; } else ctx.lineTo(x, py(arr[i]));
        }
        ctx.stroke();
      };
      line(ten, "#3db8f5", 0, 1.2); line(kij, "#e0558f", 0, 1.2);
      line(sa, "#26a69a", 26, 0.8); line(sb, "#ef5350", 26, 0.8);
      const ch = C.map((c) => c.close);
      line(ch, "#8bc34a", -26, 0.8);
      ctx.lineWidth = 1;
    }

    if (m.bos) {
      ctx.textAlign = "center"; ctx.textBaseline = "bottom";
      for (const e of m.bos) {
        if (e.i < loI - 5 && e.from < loI - 5) continue;
        if (e.from > hiI) continue;
        const x0 = X(e.from), x1 = X(e.i), y = py(e.price), col = e.dir > 0 ? "#26a69a" : "#ef5350";
        ctx.strokeStyle = hexWithAlpha(col, 0.95); ctx.lineWidth = 1; ctx.setLineDash(e.choch ? [] : [5 * s, 3 * s]);
        ctx.beginPath(); ctx.moveTo(Math.max(g.left, x0), y); ctx.lineTo(x1, y); ctx.stroke(); ctx.setLineDash([]);
        if (x1 > g.left && (x1 - Math.max(g.left, x0)) > 22 * s) {
          ctx.fillStyle = col; ctx.font = `${e.choch ? "bold " : ""}${fs}px system-ui, sans-serif`;
          ctx.fillText(e.choch ? "CHoCH" : "BOS", (Math.max(g.left, x0) + x1) / 2, e.dir > 0 ? y - 1 : y + fs + 2);
        }
      }
      ctx.font = `${fs}px system-ui, sans-serif`;
    }

    if (m.swing) {
      ctx.textAlign = "center";
      for (const p of m.swing) {
        if (p.i < loI || p.i > hiI) continue;
        const x = X(p.i), y = py(p.p);
        ctx.fillStyle = p.t === "HH" || p.t === "HL" ? "#26a69a" : "#ef5350";
        ctx.textBaseline = p.up ? "bottom" : "top";
        ctx.fillText(p.t, x, p.up ? y - 2 * s : y + 2 * s);
      }
    }

    if (on.frac && m.p2) {
      const r = 3 * s;
      for (const p of m.p2.hi) {
        if (p.i < loI || p.i > hiI) continue;
        const x = X(p.i), y = py(p.p) - 3 * s;
        ctx.fillStyle = "#ffb74d"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - r, y - r * 1.5); ctx.lineTo(x + r, y - r * 1.5); ctx.closePath(); ctx.fill();
      }
      for (const p of m.p2.lo) {
        if (p.i < loI || p.i > hiI) continue;
        const x = X(p.i), y = py(p.p) + 3 * s;
        ctx.fillStyle = "#4dd0e1"; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - r, y + r * 1.5); ctx.lineTo(x + r, y + r * 1.5); ctx.closePath(); ctx.fill();
      }
    }

    if (m.sar) {
      const { sar, up } = m.sar;
      for (let i = Math.max(0, loI); i <= Math.min(n - 1, hiI); i++) {
        ctx.fillStyle = up[i] ? "#26a69a" : "#ef5350";
        ctx.beginPath(); ctx.arc(X(i), py(sar[i]), 1.7 * s, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.lineWidth = 1; ctx.setLineDash([]);
  }

  function drawChart() {

    drawPending = false;
    const g = getGeometry();
    const s = state.uiScale;
    ctx.fillStyle = THEME.bg;
    ctx.fillRect(0, 0, g.W, g.H);

    positionSuperCoinTable(g);

    const count = state.candles.length;
    if (count === 0 || g.W <= 10 || g.H <= 10) return;

    const slot = getSlot(g);
    const loI = Math.max(0, Math.floor(state.rightIdx - state.viewCount));
    const hiI = Math.min(count - 1, Math.ceil(state.rightIdx));
    if (!state.historyDone && loI <= 120) {
      requestOlderHistory();
    }

    const vis = [];
    for (let i = loI; i <= hiI; i++) {
      const x = g.right - (state.rightIdx - i + 0.5) * slot;
      if (x >= g.left && x <= g.right) {
        vis.push({ i, x, c: state.candles[i] });
      }
    }
    if (vis.length === 0) return;

    let low, high, animating = false;
    if (!state.autoScale && state.manLow !== null && state.manHigh !== null && state.manHigh > state.manLow) {
      low = state.manLow;
      high = state.manHigh;
      state.dispRange = null;
    } else {
      low = Infinity;
      high = -Infinity;
      for (const v of vis) {
        if (v.c.low < low) low = v.c.low;
        if (v.c.high > high) high = v.c.high;
      }
      if (high === low) high = low + Math.max(Math.abs(low) * 0.001, 1e-8);
      const pad = (high - low) * 0.04;
      low -= pad;
      high += pad;
      if (state.dispRange) {
        const span = Math.max(high - low, 1e-12);
        const dLo = low - state.dispRange[0];
        const dHi = high - state.dispRange[1];
        if (Math.abs(dLo) + Math.abs(dHi) > span * 0.003) {
          low = state.dispRange[0] + dLo * 0.4;
          high = state.dispRange[1] + dHi * 0.4;
          animating = true;
        }
      }
      state.dispRange = [low, high];
    }
    if (animating) requestDraw();

    const priceRange = high - low;
    state.range = [low, high];
    const scale = g.priceHeight / priceRange;
    const py = (val) => g.priceBottom - (val - low) * scale;

    const bodyW = Math.max(1.0, Math.min(14 * s, slot * 0.75));
    const wickW = Math.max(1.0, Math.min(1.2 * s, bodyW * 0.5));

    ctx.strokeStyle = THEME.grid;
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    for (let i = 0; i < 5; i++) {
      const y = g.priceBottom - (i / 4) * g.priceHeight;
      ctx.beginPath();
      ctx.moveTo(g.left, y);
      ctx.lineTo(g.right, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, g.H - 23 * s);
    ctx.lineTo(g.W, g.H - 23 * s);
    ctx.stroke();

    // ----- Lower Panes (Volume and/or Oscillators) -----
    for (const pane of g.panes) {
      const pt = pane.top, pb = pane.bottom, ph = pane.height;
      // divider line with a grip: drag it to resize
      ctx.strokeStyle = THEME.grid;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, pt - 3.5); ctx.lineTo(g.W, pt - 3.5); ctx.stroke();
      ctx.fillStyle = hexWithAlpha(THEME.muted, 0.7);
      ctx.fillRect((g.left + g.right) / 2 - 16 * s, pt - 5, 32 * s, 3);
      if (pane.key === "volume") {
        let vmax = 1e-12;
        for (const v of vis) if (v.c.volume > vmax) vmax = v.c.volume;
        for (const v of vis) {
          const rising = v.c.close >= v.c.open;
          const bh = Math.max(1, (v.c.volume / vmax) * ph);
          ctx.fillStyle = hexWithAlpha(rising ? GREEN : RED, 0.55);
          ctx.fillRect(v.x - bodyW * 0.42, pb - bh, bodyW * 0.84, bh);
        }
      } else {
        const spec = PANE_DRAW[pane.key];
        const pArr = state.paneData[pane.key];
        if (spec && pArr && pArr.length > 0) {
          let loP, hiP;
          if (spec.fixed) {
            [loP, hiP] = spec.fixed;
          } else {
            loP = Infinity; hiP = -Infinity;
            for (const lv of spec.levels) { if (lv < loP) loP = lv; if (lv > hiP) hiP = lv; }
            for (const v of vis) {
              const row = rowAt(pArr, v.i);
              if (!row) continue;
              for (const [name] of spec.lines) {
                const val = row[name];
                if (val !== null && val !== undefined && Number.isFinite(val)) { if (val < loP) loP = val; if (val > hiP) hiP = val; }
              }
              if (spec.hist && row[spec.hist] !== null && row[spec.hist] !== undefined && Number.isFinite(row[spec.hist])) {
                const hv = row[spec.hist];
                if (hv < loP) loP = hv; if (hv > hiP) hiP = hv;
                if (0 < loP) loP = 0; if (0 > hiP) hiP = 0;
              }
            }
            if (!Number.isFinite(loP) || !Number.isFinite(hiP)) { loP = -1; hiP = 1; }
            if (hiP - loP < 1e-12) hiP = loP + Math.max(Math.abs(loP) * 0.01, 1e-6);
            const padP = (hiP - loP) * 0.08;
            loP -= padP; hiP += padP;
          }
          const spanP = Math.max(hiP - loP, 1e-12);
          const pyy = (val) => pb - ((val - loP) / spanP) * ph;

          ctx.strokeStyle = THEME.grid;
          ctx.setLineDash([4 * s, 3 * s]);
          for (const lv of spec.levels) {
            const y = pyy(lv);
            if (y >= pt && y <= pb) {
              ctx.beginPath(); ctx.moveTo(g.left, y); ctx.lineTo(g.right, y); ctx.stroke();
            }
          }
          ctx.setLineDash([]);

          if (spec.hist) {
            const zeroY = clamp(pyy(0), pt, pb);
            for (const v of vis) {
              const hv = rowAt(pArr, v.i)?.[spec.hist];
              if (hv === null || hv === undefined || !Number.isFinite(hv)) continue;
              const y = clamp(pyy(hv), pt, pb);
              ctx.fillStyle = hexWithAlpha(hv >= 0 ? GREEN : RED, 0.6);
              ctx.fillRect(v.x - bodyW * 0.42, Math.min(zeroY, y), bodyW * 0.84, Math.max(1, Math.abs(y - zeroY)));
            }
          }

          for (const [name, col] of spec.lines) {
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.1 * s;
            ctx.beginPath();
            let started = false;
            for (const v of vis) {
              const val = rowAt(pArr, v.i)?.[name];
              if (val === null || val === undefined || !Number.isFinite(val)) { started = false; continue; }
              const y = clamp(pyy(val), pt, pb);
              if (!started) { ctx.moveTo(v.x, y); started = true; }
              else ctx.lineTo(v.x, y);
            }
            ctx.stroke();
          }
        } else if (DERIV_PANES.has(pane.key) && !Array.isArray(pArr)) {
          ctx.fillStyle = hexWithAlpha(THEME.muted, 0.9);
          ctx.font = `${Math.round(10 * s)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("Loading…", (g.left + g.right) / 2, (pt + pb) / 2);
        } else if (DERIV_PANES.has(pane.key) && Array.isArray(pArr) && pArr.length === 0) {
          ctx.fillStyle = hexWithAlpha(THEME.muted, 0.9);
          ctx.font = `${Math.round(10 * s)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("No exchange has this data for this coin", (g.left + g.right) / 2, (pt + pb) / 2);
        }
      }
    }

    // ----- Clipped Price Area -----
    ctx.save();
    ctx.beginPath();
    ctx.rect(g.left, g.priceTop, g.width + 1, g.priceHeight);
    ctx.clip();

    drawTplUnder(ctx, g, py, slot, s, loI, hiI);
    if (state.sessions.asia || state.sessions.london || state.sessions.ny) {
      const boxes = computeSessionBoxes(loI, hiI);
      ctx.font = `${Math.round(9 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      for (const b of boxes) {
        const x0 = g.right - (state.rightIdx - b.first + 0.5) * slot - slot / 2;
        const x1 = g.right - (state.rightIdx - b.last + 0.5) * slot + slot / 2;
        const yH = py(b.high), yL = py(b.low);
        ctx.fillStyle = hexWithAlpha(b.col, 0.07);
        ctx.fillRect(x0, yH, x1 - x0, yL - yH);
        ctx.strokeStyle = hexWithAlpha(b.col, 0.65);
        ctx.lineWidth = 1;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(x0, yH); ctx.lineTo(x1, yH);
        ctx.moveTo(x0, yL); ctx.lineTo(x1, yL);
        ctx.stroke();
        if (x1 - x0 > 40 * s) {
          ctx.fillStyle = hexWithAlpha(b.col, 0.9);
          ctx.fillText(b.name, Math.max(x0, g.left) + 3, yH + 2);
        }
      }
    }

    for (const v of vis) {
      const rising = v.c.close >= v.c.open;
      ctx.fillStyle = rising ? GREEN : RED;
      const yo = py(v.c.open), yc = py(v.c.close);
      const yh = py(v.c.high), yl = py(v.c.low);
      const topB = Math.min(yo, yc);
      const hB = Math.max(1, Math.abs(yc - yo));
      ctx.fillRect(v.x - wickW / 2, yh, wickW, Math.max(1, yl - yh));
      ctx.fillRect(v.x - bodyW / 2, topB, bodyW, hB);
    }

    for (const [key, kind] of OVERLAYS) {
      if (!state.activeOverlays.has(key)) continue;
      const arr = state.indData[key];
      if (!arr || arr.length === 0) continue;
      const seriesList = KIND_SERIES[kind] || [];
      for (const [sName, fixedCol, style] of seriesList) {
        const col = fixedCol || state.colors[key];
        ctx.fillStyle = col;
        ctx.strokeStyle = col;
        if (style === "dots") {
          const r = 1.5 * s;
          for (const v of vis) {
            const val = rowAt(arr, v.i)?.[sName];
            if (val !== null && val !== undefined && Number.isFinite(val)) {
              ctx.fillRect(v.x - r, py(val) - r, r * 2, r * 2);
            }
          }
        } else {
          ctx.lineWidth = style * s;
          ctx.beginPath();
          let started = false;
          for (const v of vis) {
            const val = rowAt(arr, v.i)?.[sName];
            if (val !== null && val !== undefined && Number.isFinite(val)) {
              const sy = py(val);
              if (!started) { ctx.moveTo(v.x, sy); started = true; }
              else ctx.lineTo(v.x, sy);
            } else {
              started = false;
            }
          }
          ctx.stroke();
        }
      }
    }

    if (state.oiSignals) {
      const sigs = computeOiSignals();
      const r = 5 * s;
      for (const sg of sigs) {
        const c = state.candles[sg.i];
        const x = g.right - (state.rightIdx - sg.i + 0.5) * slot;
        if (x < g.left || x > g.right) continue;
        ctx.fillStyle = sg.dir === "weak" ? RED : GREEN;
        ctx.beginPath();
        if (sg.dir === "weak") {
          const y = py(c.high) - 4 * s;
          ctx.moveTo(x, y); ctx.lineTo(x - r, y - r * 1.6); ctx.lineTo(x + r, y - r * 1.6);
        } else {
          const y = py(c.low) + 4 * s;
          ctx.moveTo(x, y); ctx.lineTo(x - r, y + r * 1.6); ctx.lineTo(x + r, y + r * 1.6);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.font = `${Math.round(9 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = hexWithAlpha(THEME.muted, 0.95);
      const d = state.oiSigData;
      const cover = d ? Math.round((d.map.size / Math.max(1, state.candles.length)) * 100) : 0;
      const note = !d ? "OI signals: loading…" : d.map.size === 0 ? "OI signals: no OI data for this coin"
        : `▼ weak rally  ▲ long flush (OI falling) · ${SIG_SENS[state.oiSigSens].label} · OI ${d.src || ""} covers ${cover}% of bars`;
      ctx.fillText(note, g.left + 6 * s, g.priceTop + 4 * s);
    }

    drawTplOver(ctx, g, py, slot, s, loI, hiI);
    drawTplPlan(ctx, g, py, slot, s);

    state.newsHitboxes = [];
    if (state.newsEnabled && state.rawNewsItems.length > 0) {
      const refreshed = selectCurrentAndFutureNews(state.rawNewsItems, 5);
      if (refreshed.length !== state.newsItems.length || refreshed[0]?.timestamp !== state.newsItems[0]?.timestamp) {
        mapNewsToBars();
      }
    }
    if (state.newsEnabled && state.newsMarkers.length > 0) {
      const rCircle = 9.5 * s;
      const fixedCy = g.priceBottom - rCircle - 4 * s;
      const showTs = slot >= 12 * s;
      const pulsePhase = 0.5 + 0.5 * Math.sin(performance.now() * 0.0085);
      let hasUrgentBlink = false;

      const isUrgentNews = (ev) => {
        if (!ev) return false;
        if (ev.urgent === true || ev.important === true || ev.is_urgent === true || ev.watch === true || ev.focus === true) return true;
        const txt = `${ev.title || ""} ${ev.details || ""} ${ev.sentiment || ""} ${ev.badge || ""} ${ev.impact || ""}`.toLowerCase();
        return /\b(urgent|important|watch|focus|boom|breaking|alert|critical|high impact|high-impact|surge|spike|crash|dump|liquidation|fomc|cpi|nfp|rate decision)\b/.test(txt);
      };

      const getBlinkPalette = (ev) => {
        const sent = String(ev?.sentiment || "").toUpperCase();
        const combined = `${sent} ${String(ev?.title || "")} ${String(ev?.details || "")} ${String(ev?.badge || "")}`.toLowerCase();
        if (sent === "BULLISH" || /\b(bullish|boom|surge|rally|soar|pump|beat|dovish|breakout up)\b/.test(combined)) {
          return { core: "#22c55e", mid: "#16a34a", edge: "#15803d" };
        }
        if (sent === "BEARISH" || /\b(bearish|crash|dump|plunge|drop|miss|hawkish|liquidation|breakdown)\b/.test(combined)) {
          return { core: "#ef4444", mid: "#dc2626", edge: "#b91c1c" };
        }
        return { core: "#fde047", mid: "#facc15", edge: "#eab308" };
      };

      const formatPh12h = (tsSec) => {
        const phDate = new Date((tsSec + 8 * 3600) * 1000);
        let h24 = phDate.getUTCHours();
        const mins = String(phDate.getUTCMinutes()).padStart(2, "0");
        const ampm = h24 >= 12 ? "PM" : "AM";
        let h12 = h24 % 12;
        if (h12 === 0) h12 = 12;
        return `${h12}:${mins} ${ampm}`;
      };

      for (const marker of state.newsMarkers) {
        const cx = timeToX(marker.time, g);
        if (cx < g.left - rCircle || cx > g.right + rCircle) continue;
        const events = marker.items;
        const topEv = events[0];
        const sent = String(topEv.sentiment || "NEUTRAL").toUpperCase();
        const ringCol = sent === "BULLISH" ? GREEN : (sent === "BEARISH" || sent === "HIGH IMPACT") ? RED : BLUE;
        const urgent = events.some(isUrgentNews);
        if (urgent) hasUrgentBlink = true;

        ctx.strokeStyle = hexWithAlpha(urgent ? getBlinkPalette(topEv).mid : ringCol, 0.45);
        ctx.lineWidth = 1;
        ctx.setLineDash([2 * s, 2 * s]);
        ctx.beginPath();
        ctx.moveTo(cx, fixedCy + rCircle);
        ctx.lineTo(cx, g.priceBottom);
        ctx.stroke();
        ctx.setLineDash([]);

        if (urgent) {
          const pal = getBlinkPalette(topEv);
          const outerAlpha = 0.25 + 0.72 * pulsePhase;
          const haloRadius = rCircle * (1.18 + 0.35 * pulsePhase);

          const haloGrad = ctx.createRadialGradient(cx, fixedCy, rCircle * 0.35, cx, fixedCy, haloRadius);
          haloGrad.addColorStop(0, hexWithAlpha(pal.core, outerAlpha));
          haloGrad.addColorStop(0.6, hexWithAlpha(pal.mid, outerAlpha * 0.75));
          haloGrad.addColorStop(1, hexWithAlpha(pal.edge, 0));
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(cx, fixedCy, haloRadius, 0, Math.PI * 2);
          ctx.fill();

          const bodyGrad = ctx.createRadialGradient(
            cx - rCircle * 0.25,
            fixedCy - rCircle * 0.25,
            rCircle * 0.1,
            cx,
            fixedCy,
            rCircle
          );
          bodyGrad.addColorStop(0, hexWithAlpha(pal.core, 0.35 + 0.65 * pulsePhase));
          bodyGrad.addColorStop(0.65, hexWithAlpha(pal.mid, 0.30 + 0.65 * pulsePhase));
          bodyGrad.addColorStop(1, hexWithAlpha(pal.edge, 0.40 + 0.60 * pulsePhase));
          ctx.fillStyle = bodyGrad;
          ctx.beginPath();
          ctx.arc(cx, fixedCy, rCircle, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = hexWithAlpha(pal.core, 0.45 + 0.55 * pulsePhase);
          ctx.lineWidth = 1.6 * s;
          ctx.beginPath();
          ctx.arc(cx, fixedCy, rCircle, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = ringCol;
          ctx.beginPath();
          ctx.arc(cx, fixedCy, rCircle, 0, Math.PI * 2);
          ctx.fill();

          const innerR = rCircle - 1.6 * s;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(cx, fixedCy, innerR, 0, Math.PI * 2);
          ctx.fill();
        }

        const rawBadge = events.length > 1 ? String(events.length) : String(topEv.badge || "N");
        const maxInnerW = (rCircle - 2.5 * s) * 1.7;
        let fontPx = Math.max(6, Math.round(7.8 * s));
        ctx.font = `700 ${fontPx}px system-ui, sans-serif`;
        while (fontPx > 5.5 && ctx.measureText(rawBadge).width > maxInnerW) {
          fontPx -= 0.5;
          ctx.font = `700 ${fontPx.toFixed(1)}px system-ui, sans-serif`;
        }
        let fittedBadge = rawBadge;
        if (ctx.measureText(fittedBadge).width > maxInnerW) {
          fittedBadge = rawBadge.slice(0, 2);
        }

        ctx.fillStyle = "#000000";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(fittedBadge, cx, fixedCy + 0.35 * s);

        if (showTs && fixedCy - rCircle - 14 * s >= g.priceTop) {
          const tsTxt = formatPh12h(topEv.timestamp);
          ctx.font = `700 ${Math.round(8.5 * s)}px system-ui, sans-serif`;
          const tw = ctx.measureText(tsTxt).width + 6;
          ctx.fillStyle = hexWithAlpha(THEME.panel, 0.9);
          ctx.fillRect(cx - tw / 2, fixedCy - rCircle - 14 * s, tw, 12 * s);
          ctx.fillStyle = THEME.text;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(tsTxt, cx, fixedCy - rCircle - 8 * s);
        }

        state.newsHitboxes.push({ cx, cy: fixedCy, r: rCircle + 7, item: topEv });
      }

      if (hasUrgentBlink) {
        requestDraw();
      }
    }

    const curDrawings = getDrawings();
    curDrawings.forEach((d, idx) => drawSingleDrawing(d, g, idx === state.selectedDrawingIdx));
    if (state.activeDrawTool && state.draftPoints.length > 0) {
      const pts = [...state.draftPoints];
      if (state.draftPreviewPoint) pts.push(state.draftPreviewPoint);
      drawSingleDrawing({ type: state.activeDrawTool, points: pts, color: "#000000", width: 1.0, line_style: "Solid" }, g, true);
    }

    ctx.restore();

    const lastC = state.candles[count - 1];
    const lastPrice = lastC.close;
    const prevC = count > 1 ? state.candles[count - 2].close : lastPrice;
    const lastColor = lastPrice < prevC ? RED : GREEN;
    const curY = py(lastPrice);
    if (curY >= g.priceTop && curY <= g.priceBottom) {
      ctx.strokeStyle = lastColor;
      ctx.lineWidth = 1;
      ctx.setLineDash([5 * s, 3 * s]);
      ctx.beginPath();
      ctx.moveTo(g.left, curY);
      ctx.lineTo(g.right, curY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (state.activeDrawTool && state.drawCursorPos) {
      const cx = clamp(state.drawCursorPos[0], g.left, g.right);
      const cy = clamp(state.drawCursorPos[1], g.priceTop, g.priceBottom);
      ctx.strokeStyle = "rgba(90, 102, 128, 0.75)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4 * s, 3 * s]);
      ctx.beginPath(); ctx.moveTo(cx, g.priceTop); ctx.lineTo(cx, g.paneBottom); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(g.left, cy); ctx.lineTo(g.right, cy); ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = BLUE;
      ctx.beginPath(); ctx.arc(cx, cy, 4 * s, 0, Math.PI * 2); ctx.fill();

      const pVal = yToPrice(cy, g);
      const tagW = g.axisW - 6;
      const tagH = 18 * s;
      const tagY = clamp(cy - tagH / 2, g.priceTop, g.priceBottom - tagH);
      ctx.fillStyle = "#141923";
      ctx.fillRect(g.right + 4, tagY, tagW, tagH);
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.round(9.5 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(formatPrice(pVal), g.right + 4 + tagW / 2, tagY + tagH / 2);
    }

    if (state.crosshairActive && state.crosshairIndex !== null) {
      const crossX = g.right - (state.rightIdx - state.crosshairIndex + 0.5) * slot;
      const crossY = clamp(state.crosshairY, g.priceTop, g.priceBottom);
      if (crossX >= g.left && crossX <= g.right) {
        ctx.strokeStyle = hexWithAlpha(THEME.text, 0.8);
        ctx.lineWidth = 1;
        ctx.setLineDash([4 * s, 3 * s]);
        ctx.beginPath(); ctx.moveTo(crossX, g.priceTop); ctx.lineTo(crossX, g.paneBottom); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(g.left, crossY); ctx.lineTo(g.right, crossY); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    const axisX = g.right + 4;
    const axisWidth = Math.max(36, g.W - axisX - 2);
    ctx.fillStyle = THEME.muted;
    ctx.font = `${Math.round(10 * s)}px system-ui, sans-serif`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 5; i++) {
      const ratio = i / 4;
      const val = low + ratio * priceRange;
      const y = g.priceBottom - ratio * g.priceHeight;
      ctx.fillText(formatPrice(val), g.W - 5, y);
    }

    const isDaily = INTERVAL_SECONDS[state.interval] >= 86400;
    ctx.fillStyle = THEME.muted;
    ctx.font = `${Math.round(9 * s)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 5; i++) {
      if (g.width < 88 * 5 * s && i % 2 === 1) continue;
      const x = g.left + (i / 4) * g.width;
      const bar = Math.round(state.rightIdx + 0.5 - (g.right - x) / slot);
      if (bar < 0) continue;
      const ts = barToTime(bar);
      const lbl = formatTimeLabel(ts, isDaily);
      const lx = clamp(x, g.left + 38 * s, g.right - 38 * s);
      ctx.fillText(lbl, lx, g.H - 11 * s);
    }

    // ----- Price tags on the right axis: selected drawing's points, draft points, touch/click crosshair -----
    {
      const tags = [];
      const addTag = (price, color) => {
        if (!Number.isFinite(price)) return;
        const y = py(price);
        if (y < g.priceTop - 1 || y > g.priceBottom + 1) return;
        if (tags.some((t) => Math.abs(t.y - y) < 0.5 && t.price === price)) return;
        tags.push({ price, y, color });
      };
      const sel = state.selectedDrawingIdx !== null ? curDrawings[state.selectedDrawingIdx] : null;
      if (sel) {
        let col = typeof sel.color === "string" && /^#[0-9a-fA-F]{6}$/.test(sel.color) ? sel.color : BLUE;
        if (col.toLowerCase() === "#000000" || col.toLowerCase() === "#ffffff") col = BLUE;
        for (const p of sel.points || []) addTag(p.price, col);
        for (const k of ["entryPrice", "tpPrice", "slPrice"]) if (sel[k] !== undefined) addTag(sel[k], col);
      }
      if (state.activeDrawTool) {
        for (const p of state.draftPoints) addTag(p.price, BLUE);
      }
      if (tags.length) {
        const tW = g.axisW - 6;
        const tH = 18 * s;
        tags.sort((a, b) => a.y - b.y);
        let prevBottom = -Infinity;
        for (const t of tags) {
          let ty = clamp(t.y - tH / 2, g.priceTop, g.priceBottom - tH);
          if (ty < prevBottom + 1) ty = prevBottom + 1;
          prevBottom = ty + tH;
          ctx.fillStyle = t.color;
          ctx.fillRect(g.right + 4, ty, tW, tH);
          ctx.fillStyle = "#ffffff";
          ctx.font = `700 ${Math.round(9.5 * s)}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(formatPrice(t.price), g.right + 4 + tW / 2, ty + tH / 2);
          // small notch line so the tag reads as attached to its level
          ctx.strokeStyle = t.color;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(g.right, t.y); ctx.lineTo(g.right + 4, t.y); ctx.stroke();
        }
      }
    }

    const tagW = Math.max(42, axisWidth - 2);
    const tagH = 19 * s;
    const tagY = clamp(curY - tagH / 2, 2, g.H - 25 * s - tagH);
    ctx.fillStyle = lastColor;
    ctx.fillRect(axisX, tagY, tagW, tagH);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${Math.round(10 * s)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(formatPrice(lastPrice), axisX + tagW / 2, tagY + tagH / 2);

    // Touch / click crosshair: show the price at the crosshair on the axis (drawn last so it is always readable)
    if (!state.activeDrawTool && state.crosshairActive && state.crosshairIndex !== null) {
      const cy2 = clamp(state.crosshairY, g.priceTop, g.priceBottom);
      const xW = g.axisW - 6, xH = 18 * s;
      const xY = clamp(cy2 - xH / 2, g.priceTop, g.priceBottom - xH);
      ctx.fillStyle = "#3b4256";
      ctx.fillRect(g.right + 4, xY, xW, xH);
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.round(9.5 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(formatPrice(yToPrice(cy2, g)), g.right + 4 + xW / 2, xY + xH / 2);
    }

    const nowSec = Math.floor(Date.now() / 1000);
    let nextCandleClose = null;
    if (state.interval === "Month1") {
      const d = new Date(lastC.time * 1000);
      nextCandleClose = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000);
    } else {
      const tfSec = INTERVAL_SECONDS[state.interval];
      if (tfSec) {
        nextCandleClose = lastC.time + tfSec;
        while (nextCandleClose <= nowSec) {
          nextCandleClose += tfSec;
        }
      }
    }
    if (nextCandleClose !== null) {
      const closeIn = nextCandleClose - nowSec;
      const timerH = 16 * s;
      ctx.fillStyle = lastColor;
      ctx.fillRect(axisX, tagY + tagH, tagW, timerH);
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.round(9 * s)}px system-ui, sans-serif`;
      ctx.fillText(fmtCountdown(closeIn), axisX + tagW / 2, tagY + tagH + timerH / 2);
    }

    if (state.newsEnabled && state.newsItems.length > 0) {
      const upcoming = state.newsItems.filter((x) => x.timestamp > nowSec);
      if (upcoming.length > 0) {
        const nextTs = Math.min(...upcoming.map((x) => x.timestamp));
        const newsIn = nextTs - nowSec;
        const nh = 28 * s;
        ctx.fillStyle = newsIn < 300 ? RED : NEWS_TIMER_COLOR;
        ctx.fillRect(axisX, 2, tagW, nh);
        ctx.fillStyle = "#ffffff";
        ctx.font = `700 ${Math.round(8.5 * s)}px system-ui, sans-serif`;
        ctx.fillText("NEWS", axisX + tagW / 2, 2 + nh * 0.32);
        ctx.fillText(fmtCountdown(newsIn), axisX + tagW / 2, 2 + nh * 0.72);
      }
    }

    const j = state.crosshairActive && state.crosshairIndex !== null
      ? clamp(state.crosshairIndex, 0, count - 1)
      : count - 1;
    const barC = state.candles[j];

    let topOffset = 10 * s;
    if (state.crosshairActive) {
      ctx.fillStyle = THEME.text;
      ctx.font = `${Math.round(10 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `O ${formatPrice(barC.open)}   H ${formatPrice(barC.high)}   L ${formatPrice(barC.low)}   C ${formatPrice(barC.close)}`,
        g.left + 2, topOffset
      );
      topOffset += 16 * s;
    }

    const legItems = [];
    for (const [key, kind] of OVERLAYS) {
      if (!state.activeOverlays.has(key)) continue;
      const arr = state.indData[key];
      const arow = rowAt(arr, j);
      if (!arow) continue;
      const lbl = overlayLabel(key, state.params[key]);
      if (BAND_KINDS.has(kind)) {
        const up = arow.up, lw = arow.low;
        if (up != null && lw != null) legItems.push({ text: `${lbl} ${formatPrice(up)} / ${formatPrice(lw)}`, color: state.colors[key] });
      } else if (kind === "supertrend") {
        if (arow.up != null) legItems.push({ text: `${lbl} ${formatPrice(arow.up)}`, color: GREEN });
        else if (arow.dn != null) legItems.push({ text: `${lbl} ${formatPrice(arow.dn)}`, color: RED });
      } else {
        const val = arow.v;
        if (val != null) legItems.push({ text: `${lbl} ${formatPrice(val)}`, color: state.colors[key] });
      }
    }
    if (legItems.length > 0) {
      ctx.font = `${Math.round(10 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      let lx = g.left + 2, ly = topOffset;
      for (const item of legItems) {
        const wTxt = ctx.measureText(item.text).width + 12 * s;
        if (lx + wTxt > g.right && lx > g.left + 4) {
          lx = g.left + 2;
          ly += 14 * s;
        }
        ctx.fillStyle = item.color;
        ctx.fillText(item.text, lx, ly);
        lx += wTxt;
      }
    }

    for (const pane of g.panes) {
      let pTxt = "";
      if (pane.key === "volume") {
        pTxt = `Vol  ${formatVolume(barC.volume)}`;
      } else {
        const name = paneLabel(pane.key, state.params[pane.key]);
        const spec = PANE_DRAW[pane.key];
        const row = rowAt(state.paneData[pane.key], j);
        const vals = [];
        const fmtPaneVal = (val) => {
          if (pane.key === "oi") return `$${fmtNum(val)}`;
          if (pane.key === "funding") return `${val >= 0 ? "+" : ""}${val.toFixed(4)}%`;
          if (pane.key === "basis") return `${val >= 0 ? "+" : ""}${val.toFixed(3)}%`;
          if (pane.key === "lsr") return val.toFixed(2);
          return fmtNum(val);
        };
        if (spec && row) {
          for (const [n] of spec.lines) if (row[n] != null && Number.isFinite(row[n])) vals.push(fmtPaneVal(row[n]));
          if (spec.hist && row[spec.hist] != null && Number.isFinite(row[spec.hist])) vals.push(fmtPaneVal(row[spec.hist]));
        }
        pTxt = name + (vals.length ? "  " + vals.join("  ") : "");
        const pArrL = state.paneData[pane.key];
        const srcTag = DERIV_PANES.has(pane.key) && Array.isArray(pArrL) && pArrL.length ? pArrL[pArrL.length - 1].src : null;
        if (srcTag) pTxt += `  · ${srcTag}`;
      }
      ctx.fillStyle = THEME.muted;
      ctx.font = `${Math.round(9 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      const note = DERIV_PANES.has(pane.key) ? paneNote(pane.key, j) : null;
      const maxW = g.right - g.left - 8;
      let lx0 = g.left + 4;
      if (note) {
        // the data venue goes last and is dropped first when the line is too long for a phone screen
        const srcPart = pTxt.includes("  · ") ? pTxt.slice(pTxt.lastIndexOf("  · ")) : "";
        const mainTxt = srcPart ? pTxt.slice(0, pTxt.length - srcPart.length) : pTxt;
        ctx.fillText(mainTxt, lx0, pane.top + 2);
        lx0 += ctx.measureText(mainTxt).width;
        ctx.fillStyle = note[1];
        const noteTxt = `  · ${note[0]}`;
        ctx.fillText(noteTxt, lx0, pane.top + 2, Math.max(20, g.left + 4 + maxW - lx0));
        lx0 += Math.min(ctx.measureText(noteTxt).width, Math.max(20, g.left + 4 + maxW - lx0));
        ctx.fillStyle = THEME.muted;
        if (srcPart && lx0 + ctx.measureText(srcPart).width <= g.left + 4 + maxW) ctx.fillText(srcPart, lx0, pane.top + 2);
      } else {
        ctx.fillText(pTxt, lx0, pane.top + 2);
      }
    }
  }

  // =====================================================================
  // 8. Touch, Trackpad, Mouse Wheel & Fling Physics
  // =====================================================================
  const activePointers = new Map();
  let dragPointerId = null; // finger that is moving or resizing a drawing
  let lockedTapIdx = null; // locked drawing under the finger, selected if it is a tap
  let paneResize = null; // divider being dragged
  let axisPointerId = null;
  let axisY0 = 0;
  let axisRange0 = null;
  let lastAxisTapT = 0;
  let dragLastX = 0, dragLastY = 0, startX = 0, startY = 0, startInPrice = false, vdrag = false;
  let pinchDist0 = 1, pinchCount0 = 80, pinchAnchor = 0;
  let pinchSpanY0 = 1, pinchPrice0 = null;
  let vel = 0, lastMoveT = 0, flingRaf = null;
  let tapStartPos = [0, 0], tapStartT = 0;
  let cursorPress = null;
  let touchMode = false;

  // Drag the divider above a pane. The top divider trades space with the price
  // chart; the others trade space with the pane above.
  function startPaneResize(e, x, y, g) {
    const pad = (e.pointerType === "touch" ? 14 : 5) * state.uiScale;
    if (x < g.left || x > g.right - 16 * state.uiScale) return false;
    let index = -1, best = pad;
    g.panes.forEach((pane, i) => {
      const dist = Math.abs(y - (pane.top - 3.5));
      if (dist <= best) { best = dist; index = i; }
    });
    if (index < 0) return false;
    // news circles and drawings sitting on the divider keep priority
    if (state.newsHitboxes.some((hb) => Math.hypot(x - hb.cx, y - hb.cy) <= hb.r)) return false;
    if (index === 0 && findDrawingAt(x, y, g).index !== null) return false;
    const total = g.panes.reduce((a, p) => a + p.size, 0);
    paneResize = {
      id: e.pointerId,
      index,
      y0: y,
      H: g.H,
      sizes: g.panes.map((p) => p.size),
      keys: g.panes.map((p) => p.key),
      room: Math.max(0, (g.H - 24 * state.uiScale - g.priceTop) * 0.65 - total),
      moved: false,
    };
    return true;
  }

  function movePaneResize(y) {
    const r = paneResize;
    let delta = r.y0 - y; // dragging up makes the pane taller
    if (!r.moved && Math.abs(delta) < 3) return;
    r.moved = true;
    const sizes = r.sizes.slice();
    const i = r.index;
    delta = Math.max(delta, Math.min(0, MIN_PANE_PX - sizes[i]));
    if (i === 0) {
      delta = Math.min(delta, r.room);
    } else {
      delta = Math.min(delta, Math.max(0, sizes[i - 1] - MIN_PANE_PX));
      sizes[i - 1] -= delta;
    }
    sizes[i] += delta;
    r.keys.forEach((k, n) => { state.paneHeights[k] = sizes[n] / r.H; });
    requestDraw();
  }

  function stopFling() {
    if (flingRaf !== null) {
      cancelAnimationFrame(flingRaf);
      flingRaf = null;
    }
    vel = 0;
  }

  function startFling() {
    if (flingRaf !== null) return;
    let prevT = performance.now();
    const step = (now) => {
      const dt = Math.min((now - prevT) / 1000, 0.05);
      prevT = now;
      vel *= Math.exp(-3.5 * dt);
      const target = state.rightIdx + vel * dt;
      state.rightIdx = target;
      clampView();
      requestDraw();
      if (Math.abs(vel) < 0.8 || Math.abs(state.rightIdx - target) > 1e-6) {
        stopFling();
        scheduleSavePrefs();
      } else {
        flingRaf = requestAnimationFrame(step);
      }
    };
    flingRaf = requestAnimationFrame(step);
  }

  function commitCursorAnchor() {
    if (!state.drawCursorPos || state.candles.length === 0) return;
    const g = getGeometry();
    const [cx, cy] = state.drawCursorPos;
    state.draftPoints.push({ time: xToTime(cx, g), price: yToPrice(cy, g) });
    state.draftPreviewPoint = null;
    const reqPts = DRAWING_TOOL_MAP[state.activeDrawTool]?.pts || 2;
    const list = getDrawings();
    if (state.draftPoints.length >= reqPts) {
      const newObj = {
        type: state.activeDrawTool,
        points: state.draftPoints.slice(0, reqPts),
        color: "#000000",
        width: 1.0,
        line_style: "Solid",
        visible: true,
        locked: false,
      };
      if (POSITION_TOOLS.has(newObj.type)) {
        const levels = getPositionLevels(newObj);
        Object.assign(newObj, levels);
      }
      list.push(newObj);
      state.selectedDrawingIdx = list.length - 1;
      state.draftPoints = [];
      state.activeDrawTool = null;
      state.drawCursorPos = null;
      updateDrawingQuickBar();
      savePrefs();
    }
    requestDraw();
  }

  function makeDrawingMapper(g) {
    return {
      timeToX: (ts) => timeToX(ts, g),
      priceToY: (price) => priceToY(price, g),
      right: g.right,
      // screen points of an Anchored VWAP curve, so the curve itself can be tapped
      vwapPath: (d) => {
        const pts = [];
        const startB = clamp(Math.round(timeToBar(d.points[0].time)), 0, state.candles.length - 1);
        const endB = clamp(Math.round(state.rightIdx), 0, state.candles.length - 1);
        let cumV = 0, cumPV = 0;
        for (let b = startB; state.candles.length > 0 && b <= endB; b++) {
          const c = state.candles[b];
          const tp = (c.high + c.low + c.close) / 3;
          cumV += c.volume;
          cumPV += tp * c.volume;
          pts.push([barToX(b, g), priceToY(cumV > 0 ? cumPV / cumV : tp, g)]);
        }
        return pts;
      },
    };
  }

  function findDrawingAt(x, y, g) {
    return hitTestDrawings(
      getDrawings(),
      x,
      y,
      makeDrawingMapper(g),
      state.uiScale,
      state.selectedDrawingIdx
    );
  }

  function localXY(e) {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (state.candles.length === 0) return;
    const [x, y] = localXY(e);
    const g = getGeometry();
    const factor = e.deltaY > 0 ? 1.12 : 0.89;
    if (x > g.right && y <= g.priceBottom) {
      scalePriceAxis(factor);
    } else {
      const slotOld = getSlot(g);
      const anchor = state.rightIdx + 0.5 - (g.right - x) / slotOld;
      state.viewCount *= factor;
      clampView();
      const slotNew = getSlot(g);
      state.rightIdx = anchor + (g.right - x) / slotNew - 0.5;
      clampView();
      scheduleSavePrefs();
      requestDraw();
    }
  }, { passive: false });

  canvas.addEventListener("dblclick", (e) => {
    const [x, y] = localXY(e);
    const g = getGeometry();
    if (x > g.right && y <= g.priceBottom) {
      setAutoScale(true);
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    const [x, y] = localXY(e);

    if (paneResize) {
      if (e.pointerId === paneResize.id) {
        e.preventDefault();
        movePaneResize(y);
      }
      return;
    }

    if (e.pointerId === axisPointerId && axisRange0) {
      e.preventDefault();
      const [lo0, hi0] = axisRange0;
      const ph = Math.max(40, getGeometry().priceHeight);
      const factor = Math.exp((y - axisY0) / (0.55 * ph));
      const mid = (lo0 + hi0) / 2;
      setManualRange(mid - (mid - lo0) * factor, mid + (hi0 - mid) * factor);
      return;
    }

    if (!activePointers.has(e.pointerId)) {
      if (state.activeDrawTool && state.candles.length > 0 && !touchMode && !cursorPress) {
        const g = getGeometry();
        const cx = clamp(x, g.left, g.right);
        const cy = clamp(y, g.priceTop, g.priceBottom);
        state.drawCursorPos = [cx, cy];
        if (state.draftPoints.length > 0) {
          state.draftPreviewPoint = { time: xToTime(cx, g), price: yToPrice(cy, g) };
        }
        requestDraw();
      }
      return;
    }

    if (cursorPress && e.pointerId === cursorPress.id) {
      if (!cursorPress.moved) {
        if (Math.hypot(x - cursorPress.start[0], y - cursorPress.start[1]) < 8 * state.uiScale) return;
        cursorPress.moved = true;
        cursorPress.last = [x, y];
        return;
      }
      const g = getGeometry();
      let [cx, cy] = state.drawCursorPos || [x, y];
      cx = clamp(cx + (x - cursorPress.last[0]), g.left, g.right);
      cy = clamp(cy + (y - cursorPress.last[1]), g.priceTop, g.priceBottom);
      cursorPress.last = [x, y];
      state.drawCursorPos = [cx, cy];
      if (state.draftPoints.length > 0) {
        state.draftPreviewPoint = { time: xToTime(cx, g), price: yToPrice(cy, g) };
      }
      requestDraw();
      return;
    }

    const list = getDrawings();
    if (state.draggingDrawing && state.selectedDrawingIdx !== null) {
      if (e.pointerId !== dragPointerId) return;
      if (Math.hypot(x - tapStartPos[0], y - tapStartPos[1]) > 4 * state.uiScale) {
        state.dragMoved = true;
      }
      if (!state.dragMoved) return;
      const obj = list[state.selectedDrawingIdx];
      if (!obj || obj.locked) return;
      const g = getGeometry();
      const curTime = xToTime(x, g);
      const curPrice = yToPrice(y, g);
      const dTime = curTime - state.dragLastTime;
      const dPrice = curPrice - state.dragLastPrice;
      state.dragLastTime = curTime;
      state.dragLastPrice = curPrice;
      applyDrawingDrag(
        obj,
        { handleId: state.draggingHandleId, anchorIndex: state.draggingAnchorIdx },
        curTime,
        curPrice,
        dTime,
        dPrice,
        makeDrawingMapper(g)
      );
      requestDraw();
      return;
    }

    activePointers.set(e.pointerId, [x, y]);
    if (activePointers.size >= 2) {
      const [a, b] = Array.from(activePointers.values());
      const dist = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
      const g = getGeometry();
      state.viewCount = (pinchCount0 * pinchDist0) / dist;
      clampView();
      const midX = (a[0] + b[0]) / 2;
      state.rightIdx = pinchAnchor + (g.right - midX) / getSlot(g) - 0.5;
      clampView();

      const spanY = Math.abs(a[1] - b[1]);
      if (pinchPrice0 && pinchSpanY0 > 24 * state.uiScale && spanY > 16 * state.uiScale) {
        const yFactor = clamp(pinchSpanY0 / spanY, 0.25, 4.0);
        const [lo0, hi0] = pinchPrice0;
        const midP = (lo0 + hi0) / 2;
        setManualRange(midP - (midP - lo0) * yFactor, midP + (hi0 - midP) * yFactor);
      }

      state.crosshairActive = false;
      requestDraw();
    } else {
      const g = getGeometry();
      const deltaX = x - dragLastX;
      dragLastX = x;
      const bars = deltaX / getSlot(g);
      state.rightIdx -= bars;
      const now = performance.now() / 1000;
      const dt = now - lastMoveT;
      if (dt > 0.001) {
        const inst = clamp(-bars / dt, -400, 400);
        vel = 0.5 * vel + 0.5 * inst;
      }
      lastMoveT = now;
      clampView();

      const moveThresh = (e.pointerType === "touch" ? 6 : 10) * state.uiScale;
      if (!vdrag && startInPrice && state.range && Math.abs(y - startY) > moveThresh) {
        vdrag = true;
        setAutoScale(false, false);
        dragLastY = y;
      }
      if (vdrag && state.manLow !== null) {
        const dy = y - dragLastY;
        dragLastY = y;
        const shift = (dy * (state.manHigh - state.manLow)) / g.priceHeight;
        state.manLow += shift;
        state.manHigh += shift;
        state.crosshairActive = false;
        requestDraw();
      } else {
        state.crosshairIndex = clamp(Math.round(xToBar(x, g)), 0, state.candles.length - 1);
        state.crosshairY = clamp(y, g.priceTop, g.priceBottom);
        state.crosshairActive = true;
        requestDraw();
      }
    }
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (state.candles.length === 0) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    const [x, y] = localXY(e);
    const g = getGeometry();
    const axisHitPad = e.pointerType === "touch" ? 16 * state.uiScale : 4;
    const onAxis = x >= (g.right - axisHitPad) && y <= g.priceBottom;

    if (paneResize) return; // ignore extra fingers while resizing
    if (!state.activeDrawTool && !state.draggingDrawing && activePointers.size === 0 &&
        (e.pointerType !== "mouse" || e.button === 0) && startPaneResize(e, x, y, g)) {
      stopFling();
      return;
    }

    if (onAxis) {
      if (!state.range) return;
      const nowT = performance.now();
      if (nowT - lastAxisTapT < 350) {
        lastAxisTapT = 0;
        axisPointerId = null;
        axisRange0 = null;
        setAutoScale(true);
        return;
      }
      lastAxisTapT = nowT;
      stopFling();
      axisPointerId = e.pointerId;
      axisY0 = y;
      if (state.autoScale) {
        setAutoScale(false, false);
      }
      if (state.manLow === null) {
        [state.manLow, state.manHigh] = state.range;
      }
      axisRange0 = [state.manLow, state.manHigh];
      return;
    }

    if (e.pointerType === "touch") touchMode = true;

    if (state.activeDrawTool) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      stopFling();
      const cx = clamp(x, g.left, g.right);
      const cy = clamp(y, g.priceTop, g.priceBottom);
      if (e.pointerType === "touch") {
        cursorPress = { id: e.pointerId, start: [x, y], last: [x, y], moved: false };
        if (!state.drawCursorPos) state.drawCursorPos = [cx, cy];
        activePointers.set(e.pointerId, [x, y]);
      } else {
        state.drawCursorPos = [cx, cy];
        commitCursorAnchor();
      }
      requestDraw();
      return;
    }

    if (state.draggingDrawing) return; // second finger during a drag
    stopFling();
    state.dragMoved = false;
    lockedTapIdx = null;
    tapStartPos = [x, y];
    tapStartT = performance.now();

    if (activePointers.size === 0) {
      const prevSel = state.selectedDrawingIdx;
      const hit = findDrawingAt(x, y, g);
      const hitLocked = hit.index !== null && Boolean(getDrawings()[hit.index]?.locked);
      if (hit.index !== null && !hitLocked) {
        activePointers.set(e.pointerId, [x, y]);
        dragPointerId = e.pointerId;
        state.selectedDrawingIdx = hit.index;
        state.wasAlreadySelected = prevSel === hit.index;
        state.draggingDrawing = true;
        state.draggingHandleId = hit.handleId;
        state.draggingAnchorIdx = hit.anchorIndex;
        state.dragLastTime = xToTime(x, g);
        state.dragLastPrice = yToPrice(y, g);
        updateDrawingQuickBar();
        requestDraw();
        return;
      }
      // Locked: carry on as a normal chart gesture; a tap selects it on release
      if (hitLocked) lockedTapIdx = hit.index;
      if (prevSel !== null && prevSel !== lockedTapIdx) {
        state.selectedDrawingIdx = null;
        state.wasAlreadySelected = false;
        updateDrawingQuickBar();
        requestDraw();
      }
    }

    activePointers.set(e.pointerId, [x, y]);
    if (activePointers.size === 1) {
      dragLastX = x;
      dragLastY = y;
      startX = x;
      startY = y;
      startInPrice = y <= g.priceBottom;
      vdrag = false;
      lastMoveT = performance.now() / 1000;
      vel = 0;
    } else if (activePointers.size === 2) {
      lockedTapIdx = null;
      const [a, b] = Array.from(activePointers.values());
      pinchDist0 = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
      pinchCount0 = state.viewCount;
      const midX = (a[0] + b[0]) / 2;
      pinchAnchor = state.rightIdx + 0.5 - (g.right - midX) / getSlot(g);
      pinchSpanY0 = Math.abs(a[1] - b[1]);
      if (state.range) {
        if (state.autoScale) {
          setAutoScale(false, false);
          [state.manLow, state.manHigh] = state.range;
        }
        pinchPrice0 = [state.manLow, state.manHigh];
      } else {
        pinchPrice0 = null;
      }
    }
  });

  function onPointerFinish(e) {
    if (paneResize) {
      if (e.pointerId === paneResize.id) {
        const moved = paneResize.moved;
        paneResize = null;
        if (moved) savePrefs();
      }
      return;
    }
    if (e.pointerId === axisPointerId) {
      axisPointerId = null;
      axisRange0 = null;
      scheduleSavePrefs();
      return;
    }

    const [x, y] = localXY(e);
    if (cursorPress && e.pointerId === cursorPress.id) {
      const wasMoved = cursorPress.moved;
      cursorPress = null;
      activePointers.delete(e.pointerId);
      if (!wasMoved) commitCursorAnchor();
      return;
    }

    if (state.draggingDrawing && e.pointerId !== dragPointerId) return;
    const wasDraggingDrawing = state.draggingDrawing;
    const wasDragMoved = state.dragMoved;
    if (state.draggingDrawing) {
      state.draggingDrawing = false;
      state.draggingHandleId = null;
      state.draggingAnchorIdx = null;
      if (wasDragMoved) savePrefs();
    }

    const hadPointer = activePointers.has(e.pointerId);
    activePointers.delete(e.pointerId);
    if (activePointers.size === 1) {
      const [rem] = Array.from(activePointers.values());
      dragLastX = rem[0];
      dragLastY = rem[1];
      startX = rem[0];
      startY = rem[1];
      lastMoveT = performance.now() / 1000;
      vel = 0;
      return;
    }

    if (hadPointer && activePointers.size === 0 && !wasDraggingDrawing) {
      const dt = performance.now() - tapStartT;
      const dist = Math.hypot(x - tapStartPos[0], y - tapStartPos[1]);
      if (dt < 260 && dist < 10 * state.uiScale) {
        const hitNews = state.newsHitboxes.find((hb) => Math.hypot(x - hb.cx, y - hb.cy) <= hb.r);
        if (hitNews) {
          openNewsModal(hitNews.item);
          return;
        }
      }
      if (lockedTapIdx !== null) {
        const idx = lockedTapIdx;
        lockedTapIdx = null;
        if (e.type === "pointerup" && dt < 600 && dist < 10 * state.uiScale) {
          state.selectedDrawingIdx = idx;
          state.crosshairActive = false;
          updateDrawingQuickBar();
          requestDraw();
          return;
        }
      }
      if (dt < 260 && dist < 10 * state.uiScale) {
        if (state.crosshairActive && state.crosshairIndex !== null) {
          const g = getGeometry();
          const cx = g.right - (state.rightIdx - state.crosshairIndex + 0.5) * getSlot(g);
          if (Math.hypot(x - cx, y - state.crosshairY) < 16 * state.uiScale) {
            state.crosshairActive = false;
            requestDraw();
            return;
          }
        }
        const g = getGeometry();
        if (x >= g.left && x <= g.right && y >= g.priceTop && y <= g.paneBottom) {
          state.crosshairIndex = clamp(Math.round(xToBar(x, g)), 0, state.candles.length - 1);
          state.crosshairY = clamp(y, g.priceTop, g.priceBottom);
          state.crosshairActive = true;
          requestDraw();
          return;
        }
      }
      if (!vdrag && Math.abs(vel) > 1.5 && (performance.now() / 1000 - lastMoveT) < 0.12) {
        startFling();
      } else {
        scheduleSavePrefs();
      }
    } else if (activePointers.size === 0) {
      scheduleSavePrefs();
    }
  }

  canvas.addEventListener("pointerup", onPointerFinish);
  canvas.addEventListener("pointercancel", onPointerFinish);

  // =====================================================================
  // 9. Data Fetching, Live Polling & Indicators
  // =====================================================================
  let loadSeq = 0;

  async function apiJson(url) {
    const resp = await fetch(url, { cache: "no-store" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  }

  function setStatus(txt) {
    document.getElementById("status-label").textContent = txt;
  }

  function updateHeaderPrice(price, rate) {
    const el = document.getElementById("price-label");
    if (!Number.isFinite(price)) return;
    el.textContent = formatPrice(price);
    if (rate !== null && rate !== undefined && Number.isFinite(rate)) {
      el.style.color = rate >= 0 ? GREEN : RED;
    } else {
      el.style.color = THEME.text;
    }
  }

  async function loadCoinLogo(base) {
    const clean = (base || "ZEC").replace(/^\d+/, "") || "ZEC";
    const img = document.getElementById("coin-logo-img");
    const badge = document.getElementById("coin-logo-badge");
    badge.textContent = clean.slice(0, 4);
    try {
      const data = await apiJson(`/api/logo?base=${encodeURIComponent(clean)}`);
      if (data.url) {
        img.onload = () => {
          img.classList.remove("hidden");
          badge.classList.add("hidden");
        };
        img.onerror = () => {
          img.classList.add("hidden");
          badge.classList.remove("hidden");
        };
        img.src = data.url;
      }
    } catch (_) {
      img.classList.add("hidden");
      badge.classList.remove("hidden");
    }
  }

  function updateCoinButtonLabel() {
    const found = state.coins.find((c) => c.symbol === state.symbol);
    const lbl = found ? found.label : `${state.symbol.replace("_", "")}.P`;
    const base = found ? found.base : state.symbol.split("_")[0];
    document.getElementById("coin-btn").innerHTML = `${lbl} <span class="arrow">▼</span>`;
    loadCoinLogo(base);
  }

  async function loadContracts() {
    state.coinsLoading = true;
    try {
      const data = await apiJson("/api/contracts");
      if (Array.isArray(data.coins) && data.coins.length > 0) {
        state.coins = data.coins;
        state.coinsOk = Boolean(data.ok);
        updateCoinButtonLabel();
      }
    } catch (_) {}
    state.coinsLoading = false;
  }

  async function refreshIndicators() {
    const sym = state.symbol, iv = state.interval;
    const key = `${sym}:${iv}`;
    const overlays = Array.from(state.activeOverlays);
    const panes = state.panes.filter((k) => k !== "volume");

    const tasks = [];
    for (const oKey of overlays) {
      const spec = OVERLAY_MAP[oKey];
      tasks.push(
        apiJson(`/api/indicator/${spec.kind}?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(iv)}&params=${encodeURIComponent(JSON.stringify(state.params[oKey]))}`)
          .then((rows) => ["overlay", oKey, rows])
          .catch(() => ["overlay", oKey, null])
      );
    }
    for (const pane of panes) {
      tasks.push(
        apiJson(`/api/indicator/${pane}?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(iv)}&params=${encodeURIComponent(JSON.stringify(state.params[pane]))}`)
          .then((rows) => ["pane", pane, rows])
          .catch(() => ["pane", pane, null])
      );
    }
    const results = await Promise.all(tasks);
    if (state.dataKey !== key) return;
    for (const [kind, k, rows] of results) {
      if (!rows) continue;
      if (kind === "overlay") state.indData[k] = rows;
      else if (kind === "pane" && state.panes.includes(k)) state.paneData[k] = rows;
    }
    scheduleSavePrefs();
    requestDraw();
    refreshOiSignalData();
    refreshHtfLevels();
    refreshTplStruct();
  }

  async function loadNews() {
    const sym = state.symbol;
    try {
      const payload = await apiJson(`/api/news?symbol=${encodeURIComponent(sym)}`);
      if (state.symbol !== sym) return;
      const items = Array.isArray(payload) ? payload : (Array.isArray(payload?.items) ? payload.items : []);
      state.rawNewsItems = items;
      if (payload && !Array.isArray(payload) && payload.degraded && items.length === 0) {
        setStatus(`${sym.replace("_", "")} • ${TF_LABELS[state.interval]} • News feeds temporarily unavailable`);
      }
      mapNewsToBars();
      scheduleSavePrefs();
      requestDraw();
    } catch (_) {}
  }

  async function loadChart(symbol = state.symbol, interval = state.interval, keepView = false) {
    const seq = ++loadSeq;
    const prevRightTs = keepView && state.candles.length > 0 && !state.following ? barToTime(state.rightIdx) : null;
    const prevViewCount = state.viewCount;
    const prevFollowing = state.following;

    const normSym = normalizeSymbol(symbol);
    if (normSym !== state.symbol) {
      syncStateFromSymbolManager(normSym);
    } else {
      state.symbol = normSym;
    }
    symbol = state.symbol;
    state.interval = interval;
    state.historyDone = false;
    state.olderEmptyStepDone = false;
    state.olderBusy = false;
    state.olderRetryAt = 0;
    state.crosshairIndex = null;
    state.crosshairActive = false;
    state.draftPoints = [];
    state.draftPreviewPoint = null;
    state.drawCursorPos = null;
    state.selectedDrawingIdx = null;
    updateDrawingQuickBar();
    updateCoinButtonLabel();
    document.getElementById("tf-btn").innerHTML = `${TF_LABELS[interval]} <span class="arrow">▼</span>`;

    const hasCachedForTarget = state.dataKey === `${symbol}:${interval}` && state.candles.length > 0;
    if (!hasCachedForTarget) {
      state.candles = [];
      state.dataKey = null;
      state.indData = {};
      state.paneData = {};
      state.range = null;
      state.dispRange = null;
      setStatus(`Loading ${symbol.replace("_", "")} (${TF_LABELS[interval]})…`);
    } else {
      setStatus(`Updating ${symbol.replace("_", "")} (${TF_LABELS[interval]})…`);
    }
    requestDraw();

    try {
      const rows = await apiJson(`/api/candles?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}`);
      if (seq !== loadSeq) return;
      const validRows = Array.isArray(rows) ? rows.filter(isValidCandleRow) : [];
      state.candles = validRows;
      state.dataKey = `${symbol}:${interval}`;
      state.viewCount = keepView ? prevViewCount : 80;

      if (keepView && prevRightTs !== null && !prevFollowing && state.candles.length > 0) {
        state.rightIdx = timeToBar(prevRightTs);
        state.following = false;
      } else {
        state.rightIdx = Math.max(0, state.candles.length - 1 + PAD_BARS);
        state.following = true;
      }
      clampView();

      if (state.candles.length > 0) {
        const last = state.candles[state.candles.length - 1];
        state.lastPrice = last.close;
        state.lastTickTime = last.time;
        updateHeaderPrice(last.close, null);
      }
      setStatus(`${symbol.replace("_", "")} • ${TF_LABELS[interval]} • ${state.candles.length} bars`);
      scheduleSavePrefs();
      requestDraw();
      refreshIndicators();
      loadNews();
    } catch (err) {
      if (seq !== loadSeq) return;
      setStatus(`Failed to load ${symbol}: ${err.message}`);
    }
  }

  async function requestOlderHistory() {
    if (state.historyDone || state.olderBusy || state.candles.length === 0) return;
    if (Date.now() < state.olderRetryAt) return;
    if (state.candles.length >= MAX_CANDLES) {
      state.historyDone = true;
      return;
    }
    state.olderBusy = true;
    const sym = state.symbol, iv = state.interval;
    const key = `${sym}:${iv}`;
    const oldest = state.candles[0].time;
    const endTs = oldest - 1;
    const sec = INTERVAL_SECONDS[iv];
    const startTs = Math.max(0, endTs - 1999 * sec);

    try {
      const older = await apiJson(`/api/candles?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(iv)}&start=${startTs}&end=${endTs}`);
      if (state.dataKey !== key) return;
      const validOlder = Array.isArray(older) ? older.filter(isValidCandleRow) : [];
      if (validOlder.length === 0) {
        if (!state.olderEmptyStepDone) {
          state.olderEmptyStepDone = true;
          state.olderRetryAt = Date.now() + 1000;
        } else {
          state.historyDone = true;
        }
      } else {
        state.olderEmptyStepDone = false;
        const existingTimes = new Set(state.candles.map((c) => c.time));
        const prepended = validOlder.filter((c) => !existingTimes.has(c.time));
        if (prepended.length === 0) {
          state.historyDone = true;
        } else {
          state.candles = prepended.concat(state.candles);
          state.rightIdx += prepended.length;
          if (state.crosshairIndex !== null) state.crosshairIndex += prepended.length;
          clampView();
          setStatus(`${sym.replace("_", "")} • ${TF_LABELS[iv]} • ${state.candles.length} bars`);
          requestDraw();
          refreshIndicators();
        }
      }
    } catch (_) {
      state.olderRetryAt = Date.now() + 3000;
    } finally {
      state.olderBusy = false;
    }
  }

  async function liveTick() {
    if (state.candles.length === 0 || !state.dataKey) return;
    const sym = state.symbol, iv = state.interval;
    const key = `${sym}:${iv}`;
    const sec = INTERVAL_SECONDS[iv];
    let price = null, rate = null;

    try {
      const t = await apiJson(`/api/ticker?symbol=${encodeURIComponent(sym)}`);
      price = Number(t.price);
      rate = t.rate !== null && t.rate !== undefined ? Number(t.rate) : null;
      state.tickFails = 0;
    } catch (_) {
      state.tickFails += 1;
    }

    if (!Number.isFinite(price)) {
      if (state.tickFails >= 2) {
        try {
          const recent = await apiJson(`/api/candles?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(iv)}`);
          if (state.dataKey === key && Array.isArray(recent) && recent.length > 0) {
            const lastRow = recent[recent.length - 1];
            if (isValidCandleRow(lastRow)) {
              price = lastRow.close;
              state.tickFails = 0;
            }
          }
        } catch (_) {}
      }
      if (!Number.isFinite(price)) return;
    }

    if (state.dataKey !== key) return;
    state.lastPrice = price;
    updateHeaderPrice(price, rate);

    const nowSec = Math.floor(Date.now() / 1000);
    const bucket = iv === "Month1"
      ? (() => { const d = new Date(nowSec * 1000); return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000); })()
      : Math.floor(nowSec / sec) * sec;

    const last = state.candles[state.candles.length - 1];
    if (bucket > last.time) {
      state.candles.push({ time: bucket, open: last.close, high: Math.max(last.close, price), low: Math.min(last.close, price), close: price, volume: 0 });
      if (state.following) {
        state.rightIdx = state.candles.length - 1 + PAD_BARS;
        clampView();
      }
      refreshIndicators();
    } else {
      last.close = price;
      if (price > last.high) last.high = price;
      if (price < last.low) last.low = price;
    }
    scheduleSavePrefs();
    requestDraw();
  }

  setInterval(liveTick, 1000);
  setInterval(() => {
    if (state.candles.length > 0) refreshIndicators();
  }, 15000);
  setInterval(() => {
    if (state.newsEnabled) loadNews();
  }, 120000);

  // =====================================================================
  // 10. Super Coin OI Conviction Button, Glow & Fixed Bottom-Right Table
  // =====================================================================
  const superCoinDotBtn = document.getElementById("super-coin-dot");
  const superCoinCard = document.getElementById("super-coin-table-card");
  const superCoinTbody = document.getElementById("super-coin-tbody");
  const superCoinMeta = document.getElementById("super-coin-meta");

  function positionSuperCoinTable(g = null) {
    if (!superCoinCard || superCoinCard.classList.contains("hidden")) return;
    const geom = g || getGeometry();
    const s = state.uiScale;
    const rightOffset = Math.max(8, Math.round(geom.axisW + 8 * s));
    let bottomOffset = Math.round(28 * s);
    if (geom.paneOn) {
      const lowerPaneHeight = Math.max(0, geom.H - geom.paneTop);
      bottomOffset = Math.round(lowerPaneHeight + 8 * s);
      bottomOffset = Math.max(8, Math.min(bottomOffset, geom.H - superCoinCard.offsetHeight - 8));
    }
    superCoinCard.style.right = `${rightOffset}px`;
    superCoinCard.style.bottom = `${bottomOffset}px`;
  }

  function triggerSuperCoinGlow(durationMs = 4500) {
    state.superCoinGlowUntil = Date.now() + durationMs;
    syncSuperCoinUi();
  }

  function formatCompactPct(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "--";
    return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
  }

  function escapeHtml(v) {
    return String(v).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
  }

  function superCoinPct(val, cls) {
    const missing = val === null || val === undefined;
    const tone = missing || Number(val) === 0 ? "flat" : Number(val) > 0 ? "up" : "down";
    return `<span class="${cls} ${tone}">${missing ? "--" : formatCompactPct(val)}</span>`;
  }

  function renderSuperCoinRows(coins, reason = "") {
    if (!superCoinTbody) return;
    if (!Array.isArray(coins) || coins.length === 0) {
      const msg = reason === "open_interest_unavailable" ? "Open interest data unavailable"
        : reason === "mexc_prices_unavailable" ? "MEXC price data unavailable"
        : "No Super Coins right now";
      superCoinTbody.innerHTML = `<tr><td colspan="4" class="super-coin-empty">${msg}</td></tr>`;
      return;
    }
    superCoinTbody.innerHTML = coins.map((c) => {
      const funding = Number.isFinite(c.funding_8h) ? `${(c.funding_8h * 100).toFixed(3)}% per 8h` : "n/a";
      const tip = [
        `${c.label} (score ${c.conviction_score})`,
        `OI 24H ${formatCompactPct(c.oi_change_24h_pct ?? NaN)}`,
        `Funding ${funding}${c.crowded_funding ? " - CROWDED" : ""}`,
        `Sources: ${(c.oi_sources || []).join(", ")}`,
      ].join("\n");
      return `<tr data-symbol="${escapeHtml(c.mexc_symbol || "")}" title="${escapeHtml(tip)}">
        <td class="super-coin-rank">#${Number(c.rank) || 0}</td>
        <td><span class="super-coin-sym">${c.golden_early ? "⚡" : ""}${escapeHtml(c.symbol || "?")}</span>
          <span class="super-coin-sub">${escapeHtml(c.label || "")}${c.crowded_funding ? " ⚠" : ""}</span></td>
        <td>${superCoinPct(c.oi_change_4h_pct, "super-coin-main")}${superCoinPct(c.oi_change_1h_pct, "super-coin-sub")}</td>
        <td>${superCoinPct(c.change_4h, "super-coin-main")}${superCoinPct(c.change_15m, "super-coin-sub")}</td>
      </tr>`;
    }).join("");
  }

  if (superCoinTbody) {
    superCoinTbody.addEventListener("click", (e) => {
      const symbol = e.target.closest("tr[data-symbol]")?.dataset.symbol;
      if (symbol && /^[A-Z0-9_]{1,40}$/.test(symbol)) loadChart(symbol, state.interval, false);
    });
  }

  function syncSuperCoinUi() {
    const now = Date.now();
    const isGlowing = now < state.superCoinGlowUntil;
    if (superCoinDotBtn) {
      superCoinDotBtn.classList.toggle("active", state.superCoinOpen);
      superCoinDotBtn.classList.toggle("glow-yellow", isGlowing);
    }
    if (superCoinCard) {
      superCoinCard.classList.toggle("hidden", !state.superCoinOpen);
      if (state.superCoinOpen) {
        positionSuperCoinTable();
      }
    }
    if (superCoinMeta) {
      const cnt = state.superCoinCoins.length;
      const iso = state.superCoinUpdatedIso || "";
      const tag = state.superCoinStale ? " · cached" : "";
      superCoinMeta.textContent = iso ? `${cnt} · ${iso}${tag}` : `${cnt} coins`;
    }
  }

  async function pollSuperCoins() {
    // Strictly client-throttled polling so CoinGecko API rate limits are never exceeded
    const now = Date.now();
    if (now - state.superCoinLastFetchMs < 14000) return;
    state.superCoinLastFetchMs = now;
    try {
      const data = await apiJson("/api/super-coins");
      if (!data || typeof data !== "object") return;
      const nextCoins = Array.isArray(data.coins) ? data.coins : [];
      const nextVersion = String(data.version || "");
      const hasChanged = state.superCoinVersion !== null && nextVersion && nextVersion !== state.superCoinVersion;

      state.superCoinVersion = nextVersion || state.superCoinVersion;
      state.superCoinUpdatedAt = Number(data.updated_at) || Math.floor(Date.now() / 1000);
      state.superCoinUpdatedIso = String(data.updated_iso || "");
      state.superCoinStale = Boolean(data.stale);
      state.superCoinCoins = nextCoins;

      state.superCoinReason = String(data.reason || "");
      renderSuperCoinRows(nextCoins, state.superCoinReason);
      if (hasChanged) {
        triggerSuperCoinGlow(4500);
      } else {
        syncSuperCoinUi();
      }
    } catch (_) {
      syncSuperCoinUi();
    }
  }

  function toggleSuperCoinTable() {
    state.superCoinOpen = !state.superCoinOpen;
    if (state.superCoinOpen) {
      state.superCoinGlowUntil = 0;
      renderSuperCoinRows(state.superCoinCoins, state.superCoinReason);
      pollSuperCoins();
    }
    syncSuperCoinUi();
    scheduleSavePrefs();
  }

  // 1-second tick loop to keep glow timing, countdown/status & cached poll cadence responsive
  setInterval(() => {
    if (state.superCoinGlowUntil > 0 && Date.now() >= state.superCoinGlowUntil) {
      state.superCoinGlowUntil = 0;
    }
    syncSuperCoinUi();
    if (Date.now() - state.superCoinLastFetchMs >= 15000) {
      pollSuperCoins();
    }
  }, 1000);

  // =====================================================================
  // 11. Modals, Dropdowns, Indicators, Drawings & News UI
  // =====================================================================
  function closeAllPopups(exceptId = null) {
    document.getElementById("tf-menu").classList.add("hidden");
    if (exceptId !== "bg-panel") document.getElementById("bg-panel").classList.add("hidden");
    for (const id of ["coin-modal", "ind-modal", "ind-settings-modal", "draw-modal", "draw-settings-modal", "news-modal", "risk-modal"]) {
      if (id !== exceptId) document.getElementById(id).classList.add("hidden");
    }
  }

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.getAttribute("data-close")).classList.add("hidden");
    });
  });

  document.querySelectorAll(".modal").forEach((modal) => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.add("hidden");
    });
  });

  const tfMenu = document.getElementById("tf-menu");
  for (const [label, iv] of TIMEFRAMES) {
    const b = document.createElement("button");
    b.textContent = label;
    b.dataset.iv = iv;
    b.addEventListener("click", () => {
      tfMenu.classList.add("hidden");
      if (iv !== state.interval) {
        loadChart(state.symbol, iv, true);
      }
    });
    tfMenu.appendChild(b);
  }
  document.getElementById("tf-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    const wasHidden = tfMenu.classList.contains("hidden");
    closeAllPopups();
    if (wasHidden) {
      tfMenu.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.iv === state.interval));
      tfMenu.classList.remove("hidden");
    }
  });

  document.getElementById("auto-btn").addEventListener("click", () => {
    closeAllPopups();
    setAutoScale(true);
  });

  const newsBtn = document.getElementById("news-btn");
  function refreshNewsBtn() {
    newsBtn.className = state.newsEnabled ? "btn-primary" : "btn-panel";
  }
  newsBtn.addEventListener("click", () => {
    closeAllPopups();
    state.newsEnabled = !state.newsEnabled;
    refreshNewsBtn();
    if (state.newsEnabled && state.rawNewsItems.length === 0) loadNews();
    else mapNewsToBars();
    scheduleSavePrefs();
    requestDraw();
  });

  // Touch browsers fire a follow-up "click" where the finger lifted. It lands on
  // the popup that pointerup just opened, so ignore clicks for a short moment.
  let newsOpenedAt = -Infinity;
  document.getElementById("news-modal").addEventListener(
    "click",
    (e) => {
      if (performance.now() - newsOpenedAt < 400) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );

  function openNewsModal(item, nativeEvent = null, triggerEl = null) {
    newsOpenedAt = performance.now();
    newsPopup.open(item, nativeEvent, triggerEl);
  }

  document.getElementById("coin-btn").addEventListener("click", () => {
    closeAllPopups("coin-modal");
    const inp = document.getElementById("coin-search");
    inp.value = "";
    renderCoinList("");
    document.getElementById("coin-modal").classList.remove("hidden");
    setTimeout(() => inp.focus(), 50);
  });
  document.getElementById("coin-search").addEventListener("input", (e) => renderCoinList(e.target.value));

  function renderCoinList(query) {
    const q = (query || "").trim().toUpperCase();
    const box = document.getElementById("coin-results");
    box.innerHTML = "";
    if (state.coinsLoading && !state.coinsOk) {
      const d = document.createElement("div");
      d.className = "muted-lbl";
      d.style.padding = "12px";
      d.textContent = "Loading MEXC futures symbols…";
      box.appendChild(d);
      return;
    }
    const matches = state.coins.filter((c) => !q || c.label.toUpperCase().includes(q) || c.symbol.toUpperCase().includes(q));
    if (matches.length === 0) {
      const d = document.createElement("div");
      d.className = "muted-lbl";
      d.style.padding = "12px";
      d.textContent = "No matching markets";
      box.appendChild(d);
      return;
    }
    for (const c of matches.slice(0, 250)) {
      const b = document.createElement("button");
      b.className = "coin-row";
      b.textContent = c.label;
      b.addEventListener("click", () => {
        document.getElementById("coin-modal").classList.add("hidden");
        loadChart(c.symbol, state.interval, false);
      });
      box.appendChild(b);
    }
  }

  let settingsTarget = null;
  function openIndicatorSettings(isOverlay, key) {
    const kind = isOverlay ? OVERLAY_MAP[key].kind : key;
    const specs = isOverlay ? (OVERLAY_SPECS[kind] || []) : (PANE_DEFS[kind]?.params || []);
    const defaults = isOverlay ? OVERLAY_MAP[key].defaults : (PANE_DEFS[kind]?.defaults || {});
    settingsTarget = { isOverlay, key, kind, specs, defaults };

    document.getElementById("ind-set-title").textContent = `${isOverlay ? overlayLabel(key, state.params[key]) : paneLabel(key, state.params[key])} Settings`;
    const body = document.getElementById("ind-set-body");
    body.innerHTML = "";
    const cur = state.params[key] || {};

    for (const [pName, pLabel, pType, lo, hi] of specs) {
      const row = document.createElement("div");
      row.className = "param-row";
      const lbl = document.createElement("span");
      lbl.textContent = pLabel;
      const inp = document.createElement("input");
      inp.type = "number";
      inp.dataset.param = pName;
      inp.dataset.ptype = pType;
      inp.dataset.lo = lo;
      inp.dataset.hi = hi;
      inp.step = pType === "int" ? "1" : "0.05";
      inp.value = cur[pName] !== undefined ? cur[pName] : defaults[pName];
      row.append(lbl, inp);
      body.appendChild(row);
    }

    if (isOverlay && !NO_COLOR_KINDS.has(kind)) {
      const cTitle = document.createElement("div");
      cTitle.className = "muted-lbl";
      cTitle.textContent = "Line color";
      const grid = document.createElement("div");
      grid.className = "swatch-row-10";
      grid.dataset.selectedColor = state.colors[key];
      for (const hex of SWATCHES) {
        const sb = document.createElement("button");
        sb.className = "swatch-btn";
        sb.style.background = hex;
        sb.textContent = grid.dataset.selectedColor.toLowerCase() === hex.toLowerCase() ? "✓" : "";
        sb.addEventListener("click", () => {
          grid.dataset.selectedColor = hex;
          grid.querySelectorAll("button").forEach((x) => { x.textContent = ""; });
          sb.textContent = "✓";
        });
        grid.appendChild(sb);
      }
      body.append(cTitle, grid);
    }

    document.getElementById("ind-settings-modal").classList.remove("hidden");
  }

  document.getElementById("ind-set-reset").addEventListener("click", () => {
    if (!settingsTarget) return;
    if (settingsTarget.tpl) { tplSettingsReset(); return; }
    const { isOverlay, key, kind, defaults } = settingsTarget;
    document.querySelectorAll("#ind-set-body input[data-param]").forEach((inp) => {
      inp.value = defaults[inp.dataset.param];
    });
    const swGrid = document.querySelector("#ind-set-body .swatch-row-10");
    if (swGrid && isOverlay && !NO_COLOR_KINDS.has(kind)) {
      const defCol = OVERLAY_MAP[key].color;
      swGrid.dataset.selectedColor = defCol;
      swGrid.querySelectorAll("button").forEach((b) => {
        b.textContent = b.style.backgroundColor && rgbHexMatch(b.style.backgroundColor, defCol) ? "✓" : "";
      });
    }
  });

  function rgbHexMatch(rgbStr, hex) {
    const [r, g, b] = hexToRgb(hex);
    const target = `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
    return rgbStr === target;
  }

  document.getElementById("ind-set-cancel").addEventListener("click", () => {
    document.getElementById("ind-settings-modal").classList.add("hidden");
  });

  document.getElementById("ind-set-apply").addEventListener("click", () => {
    if (!settingsTarget) return;
    if (settingsTarget.tpl) {
      tplSettingsApply();
      document.getElementById("ind-settings-modal").classList.add("hidden");
      renderIndicatorModal(); scheduleSavePrefs(); requestDraw();
      return;
    }
    const { isOverlay, key, kind, specs, defaults } = settingsTarget;
    const nextP = {};
    for (const [pName, _l, pType, lo, hi] of specs) {
      const inp = document.querySelector(`#ind-set-body input[data-param="${pName}"]`);
      let val = parseFloat(inp ? inp.value : defaults[pName]);
      if (!Number.isFinite(val)) val = defaults[pName];
      val = clamp(val, lo, hi);
      nextP[pName] = pType === "int" ? Math.round(val) : val;
    }
    if (nextP.fast !== undefined && nextP.slow !== undefined && nextP.fast >= nextP.slow) {
      if (nextP.fast >= 500) nextP.fast = 499;
      nextP.slow = Math.min(500, nextP.fast + 1);
    }
    state.params[key] = nextP;

    const swGrid = document.querySelector("#ind-set-body .swatch-row-10");
    if (swGrid && isOverlay && !NO_COLOR_KINDS.has(kind) && swGrid.dataset.selectedColor) {
      state.colors[key] = swGrid.dataset.selectedColor;
    }
    if (isOverlay) {
      state.activeOverlays.add(key);
    } else if (!state.panes.includes(key) && state.panes.length < MAX_PANES) {
      state.panes.push(key);
    }
    document.getElementById("ind-settings-modal").classList.add("hidden");
    renderIndicatorModal();
    scheduleSavePrefs();
    requestDraw();
    refreshIndicators();
  });


  // ---------------------------------------------------------------------
  // ICT entry / SL / TP indicator, ported from the core of the "Version18" Pine script:
  // PO3 sweep, 2-bar structure break, EMA 20/50/100 stack, A→B Fibonacci limit entry, stop beyond A.
  // Simulated bar by bar, one setup at a time, stop checked before targets.
  // ---------------------------------------------------------------------
  const TPL_LEG_W = [0.33, 0.33, 0.34];

  // ---- 1D market structure for the plan -------------------------------------------------------
  // Walks the daily candles. A close beyond the last confirmed swing is a BOS (same direction) or MSS (flip).
  // Bearish break: the range is [new lower low, highest high between the broken swing low and the break].
  // That high is the "recent high" (the origin of the break); the low keeps extending while price makes new lows.
  // A close beyond the origin high invalidates the structure and flips it (mirror for bullish).
  // snaps[b] is the structure known after daily bar b closed.
  function tplStructure(D, lb) {
    const n = D.length, snaps = new Array(n).fill(null);
    const { hi, lo } = tplPivots(D, lb);
    let pi = 0, qi = 0, lastH = null, lastL = null, S = null, id = 0;
    for (let b = 0; b < n; b++) {
      while (pi < hi.length && hi[pi].i + lb <= b) { lastH = { ...hi[pi], used: false }; pi++; }
      while (qi < lo.length && lo[qi].i + lb <= b) { lastL = { ...lo[qi], used: false }; qi++; }
      const c = D[b];
      const brk = lastL && !lastL.used && c.close < lastL.p ? -1 : lastH && !lastH.used && c.close > lastH.p ? 1 : 0;
      if (brk) {
        const src = brk < 0 ? lastL : lastH;
        src.used = true;
        let o = src.i;
        for (let k = src.i; k <= b; k++) if (brk < 0 ? D[k].high > D[o].high : D[k].low < D[o].low) o = k;
        S = brk < 0
          ? { id: ++id, dir: -1, mss: !S || S.dir > 0, hiP: D[o].high, hiI: o, loP: c.low, loI: b, brkI: b }
          : { id: ++id, dir: 1, mss: !S || S.dir < 0, hiP: c.high, hiI: b, loP: D[o].low, loI: o, brkI: b };
      } else if (S) {
        if (S.dir < 0) {
          if (c.close > S.hiP) S = { id: ++id, dir: 1, mss: true, hiP: c.high, hiI: b, loP: S.loP, loI: S.loI, brkI: b };
          else if (c.low < S.loP) { S.loP = c.low; S.loI = b; }
        } else if (c.close < S.loP) S = { id: ++id, dir: -1, mss: true, hiP: S.hiP, hiI: S.hiI, loP: c.low, loI: b, brkI: b };
        else if (c.high > S.hiP) { S.hiP = c.high; S.hiI = b; }
      }
      snaps[b] = S ? { ...S } : null;
    }
    return snaps;
  }

  // Points of interest for a trade in direction d, searched on the chart candles up to bar b, inside AND
  // outside the 1D range: FVG, IFVG (a gap that price closed through, now flipped), order block and
  // supply / demand (a 2-3 candle base before an impulse). Mitigated zones are dropped.
  function tplPoi(C, atr, b, d) {
    const off = Math.max(2, b - 300), L = b - off + 2, out = [];
    const mxH = new Array(L).fill(-Infinity), mnL = new Array(L).fill(Infinity), mxC = new Array(L).fill(-Infinity), mnC = new Array(L).fill(Infinity);
    for (let j = b; j >= off; j--) {
      const q = j - off;
      mxH[q] = Math.max(mxH[q + 1], C[j].high); mnL[q] = Math.min(mnL[q + 1], C[j].low);
      mxC[q] = Math.max(mxC[q + 1], C[j].close); mnC[q] = Math.min(mnC[q + 1], C[j].close);
    }
    const add = (type, lo, hi, i, extra = null) => { if (hi > lo) out.push({ type, lo, hi, ce: (lo + hi) / 2, i, ...(extra || {}) }); };
    const fvgMeta = (lo, hi, i) => { // Ported from Python update_fvg_age_registry: 30-bar half-life & 3-test auto-expiry
      const age = Math.max(0, b - i);
      let tests = 0;
      for (let j = i + 1; j <= b; j++) {
        if (C[j].low <= hi && C[j].high >= lo) { tests++; if (tests >= 3 && age > 150) return null; }
      }
      if (tests >= 3) return null;
      return { age, tests, ageW: Math.max(0.35, Math.exp(-age / 30)) };
    };
    for (let i = off + 2; i <= b; i++) {
      const c = C[i], c2 = C[i - 2], a = atr[i];
      if (!(a > 0)) continue;
      const bullGap = c.low > c2.high && c.low - c2.high >= 0.1 * a, bearGap = c.high < c2.low && c2.low - c.high >= 0.1 * a;
      if (d < 0) {
        if (bearGap && mxH[i + 1 - off] < c2.low) {
          const zlo = Math.max(c.high, mxH[i + 1 - off]), zhi = c2.low, fm = fvgMeta(zlo, zhi, i);
          if (fm) add("FVG", zlo, zhi, i, fm);
        }
        if (bullGap) { // IFVG: bullish gap closed through to the downside, now resistance
          let j = i + 1;
          while (j <= b && C[j].close >= c2.high) j++;
          if (j <= b && mxC[j + 1 - off] <= c.low) add("IFVG", c2.high, c.low, i);
        }
      } else {
        if (bullGap && mnL[i + 1 - off] > c2.high) {
          const zlo = c2.high, zhi = Math.min(c.low, mnL[i + 1 - off]), fm = fvgMeta(zlo, zhi, i);
          if (fm) add("FVG", zlo, zhi, i, fm);
        }
        if (bearGap) {
          let j = i + 1;
          while (j <= b && C[j].close <= c2.low) j++;
          if (j <= b && mnC[j + 1 - off] >= c.high) add("IFVG", c.high, c2.low, i);
        }
      }
    }
    for (let i = off; i < b; i++) { // order block: last opposite candle before a displacement candle
      const c = C[i], nx = C[i + 1], rng = c.high - c.low, ce = (c.high + c.low) / 2;
      if (!(rng > 0)) continue;
      if (d < 0 && c.close > c.open && nx.close < nx.open && nx.open - nx.close > rng * 0.5 && mxC[i + 2 - off] <= ce) add("OB", c.low, c.high, i);
      if (d > 0 && c.close < c.open && nx.close > nx.open && nx.close - nx.open > rng * 0.5 && mnC[i + 2 - off] >= ce) add("OB", c.low, c.high, i);
    }
    for (let j = off + 2; j <= b; j++) { // supply / demand: 2-3 small candles right before a strong impulse
      const c = C[j], a = atr[j], rng = c.high - c.low;
      if (!(a > 0) || rng < 1.5 * a || Math.abs(c.close - c.open) < 0.6 * rng || (c.close < c.open) !== (d < 0)) continue;
      let lo = Infinity, hi = -Infinity, k = j - 1, cnt = 0;
      while (k >= off && cnt < 3 && C[k].high - C[k].low <= 0.9 * a) { lo = Math.min(lo, C[k].low); hi = Math.max(hi, C[k].high); k--; cnt++; }
      if (cnt < 2) continue;
      if (d < 0 ? mxC[j + 1 - off] <= hi : mnC[j + 1 - off] >= lo) add("SD", lo, hi, j - cnt);
    }
    return out;
  }

  // =====================================================================
  // Unified Template v1 engine (Steps 0-8 of the specification)
  // =====================================================================
  const TPL_MODELS = ["CRT + MSS", "CRT + FVG", "CRT + OB", "CRT + EQ", "CRT + CISD"];

  function tplTick(C) { // price tick inferred from all OHLC decimals the exchange prints (not close-only)
    let dec = 0;
    for (let i = Math.max(0, C.length - 60); i < C.length; i++) {
      const c = C[i];
      for (const p of [c.open, c.high, c.low, c.close]) {
        if (!Number.isFinite(p)) continue;
        const t = String(p), m = t.match(/e-(\d+)/);
        dec = Math.max(dec, Math.min(m ? +m[1] : (t.split(".")[1] || "").length, 12));
      }
    }
    return Math.pow(10, -dec);
  }

  // ---- Cross-pollinated institutional helpers from TechnicalAnalysis_v9_6 ----
  // 1) Adaptive ATR SL buffer (regime percentile x timeframe multiplier)
  function tplAdaptiveSlBuf(atrArr, b, tfSec, baseCfgBuf) {
    const cur = atrArr[b];
    if (!(cur > 0)) return baseCfgBuf || 0.2;
    const win = [];
    for (let j = Math.max(0, b - 100); j <= b; j++) if (atrArr[j] > 0) win.push(atrArr[j]);
    let pctile = 50;
    if (win.length >= 10) {
      let le = 0;
      for (const v of win) if (v <= cur) le++;
      pctile = (le / win.length) * 100;
    }
    const baseMult = pctile < 30 ? 0.25 : pctile < 70 ? 0.40 : 0.65;
    const tfMult = tfSec >= 86400 ? 1.20 : tfSec >= 14400 ? 1.00 : tfSec >= 3600 ? 0.80 : tfSec >= 900 ? 0.65 : tfSec >= 300 ? 0.50 : 0.40;
    return Math.max(baseCfgBuf || 0.2, +(baseMult * tfMult).toFixed(4));
  }

  // 2) Regime coherence gate (CUSUM volatility-shift veto + Hurst + Autocorr + Shannon Entropy)
  function tplRegimeCoherence(C, atrArr, b) {
    const out = { pass: true, cusumVeto: false, score: 4, hurst: 0.55, entropy: 0.5, autocorr: 0.0, note: "Regime: OK" };
    if (b < 45 || !(atrArr[b] > 0)) return out;
    // CUSUM on ATR (last 5 vs prior 20)
    const base = [];
    for (let j = b - 25; j < b - 5; j++) if (atrArr[j] > 0) base.push(atrArr[j]);
    if (base.length >= 10) {
      const mu = base.reduce((s, v) => s + v, 0) / base.length;
      const sd = Math.sqrt(base.reduce((s, v) => s + (v - mu) * (v - mu), 0) / base.length) || 1e-9;
      let cp = 0, cn = 0;
      for (let j = b - 4; j <= b; j++) {
        const z = ((atrArr[j] || mu) - mu) / sd;
        cp = Math.max(0, cp + z - 0.5);
        cn = Math.max(0, cn - z - 0.5);
      }
      if (cp > 5.0 || cn > 5.0) out.cusumVeto = true;
    }
    // Log returns over last 40 bars
    const rets = [];
    for (let j = b - 39; j <= b; j++) {
      if (C[j - 1].close > 0 && C[j].close > 0) rets.push(Math.log(C[j].close / C[j - 1].close));
    }
    if (rets.length >= 20) {
      const n = rets.length, mu = rets.reduce((s, v) => s + v, 0) / n;
      const vr = rets.reduce((s, v) => s + (v - mu) * (v - mu), 0) / n;
      // Lag-1 autocorrelation
      if (vr > 0) {
        let cov = 0;
        for (let i = 1; i < n; i++) cov += (rets[i] - mu) * (rets[i - 1] - mu);
        out.autocorr = cov / ((n - 1) * vr);
      }
      // Shannon entropy (8 bins, normalized 0-1)
      let rMin = Infinity, rMax = -Infinity;
      for (const r of rets) { if (r < rMin) rMin = r; if (r > rMax) rMax = r; }
      if (rMax > rMin) {
        const bins = 8, step = (rMax - rMin) / bins, cnt = new Array(bins).fill(0);
        for (const r of rets) cnt[Math.min(bins - 1, Math.floor((r - rMin) / step))]++;
        let ent = 0;
        for (const k of cnt) if (k > 0) { const p = k / n; ent -= p * Math.log2(p); }
        out.entropy = ent / Math.log2(bins);
      }
      // Simplified R/S Hurst across two lags (10 & 20)
      const rsAt = (lag) => {
        const chunks = Math.floor(n / lag);
        if (chunks < 1) return NaN;
        let sumRS = 0, good = 0;
        for (let c = 0; c < chunks; c++) {
          const sl = rets.slice(c * lag, (c + 1) * lag);
          const m = sl.reduce((s, v) => s + v, 0) / lag;
          let run = 0, mx = 0, mn = 0, v2 = 0;
          for (const x of sl) { const dv = x - m; run += dv; if (run > mx) mx = run; if (run < mn) mn = run; v2 += dv * dv; }
          const sd = Math.sqrt(v2 / lag);
          if (sd > 0) { sumRS += (mx - mn) / sd; good++; }
        }
        return good ? sumRS / good : NaN;
      };
      const rs1 = rsAt(10), rs2 = rsAt(20);
      if (rs1 > 0 && rs2 > 0) out.hurst = clamp(Math.log(rs2 / rs1) / Math.log(2), 0, 1);
    }
    const okHurst = out.hurst >= 0.45, okEnt = out.entropy <= 0.85, okAc = out.autocorr >= -0.20, okCusum = !out.cusumVeto;
    out.score = (okHurst ? 1 : 0) + (okEnt ? 1 : 0) + (okAc ? 1 : 0) + (okCusum ? 1 : 0);
    out.pass = okCusum && out.score >= 2;
    out.note = `Regime ${out.score}/4 (H=${out.hurst.toFixed(2)} Ent=${out.entropy.toFixed(2)}${out.cusumVeto ? " CUSUM-VETO" : ""})`;
    return out;
  }

  // 3) Liquidity-aware SL shielding (liquidation tiers + round numbers) & liquidity-first TP snapping (EQH/EQL, PDH/PDL, PWH/PWL)
  function tplApplyLiquidityLevels(ep, sl, tp, d, aRef, tick, A, capDist, C, b) {
    let slOut = sl, tpOut = [...tp];
    const snaps = [];
    if (!(aRef > 0) || !(ep > 0)) return { sl: slOut, tp: tpOut, snaps };
    // A) Push SL past 10x/25x/50x liquidation tiers if within 0.30*ATR
    for (const lev of [10, 25, 50]) {
      const liqLv = d > 0 ? ep * (1 - 1 / lev) : ep * (1 + 1 / lev);
      if (Math.abs(slOut - liqLv) < 0.30 * aRef) {
        const cand = d > 0 ? liqLv - 0.25 * aRef : liqLv + 0.25 * aRef;
        const candRisk = (ep - cand) * d;
        if (candRisk > 0 && candRisk <= capDist + tick && (cand - A) * d >= 0) {
          if ((d > 0 && cand < slOut) || (d < 0 && cand > slOut)) {
            slOut = d > 0 ? Math.floor(cand / tick + 1e-9) * tick : Math.ceil(cand / tick - 1e-9) * tick;
            snaps.push(`SL past ${lev}x liq`);
          }
        }
      }
    }
    // B) Push SL off round-number magnets if within 0.15*ATR
    if (slOut > 0) {
      const mag = Math.pow(10, Math.floor(Math.log10(Math.max(slOut, 1e-9))));
      for (const mult of [0.5, 1, 2, 5, 10]) {
        const rn = mag * mult;
        if (Math.abs(slOut - rn) < 0.15 * aRef) {
          const cand = d > 0 ? rn - 0.12 * aRef : rn + 0.12 * aRef;
          const candRisk = (ep - cand) * d;
          if (candRisk > 0 && candRisk <= capDist + tick && (cand - A) * d >= 0) {
            slOut = d > 0 ? Math.floor(cand / tick + 1e-9) * tick : Math.ceil(cand / tick - 1e-9) * tick;
            snaps.push("SL off round#");
          }
          break;
        }
      }
    }
    // C) Snap TPs to real liquidity pools (EQH/EQL -> TP1, PDH/PDL -> TP2, PWH/PWL -> TP3)
    const isLiveBar = C && b >= C.length - 3;
    const htf = isLiveBar && state.htfLevels && state.htfLevels.key === state.symbol ? state.htfLevels : null;
    const eqList = isLiveBar && state._tpl && Array.isArray(state._tpl.eq) ? state._tpl.eq : [];
    const risk = (ep - slOut) * d;
    if (risk > 0) {
      if (eqList.length) {
        const eqCands = eqList.filter((z) => (d > 0 ? z.up && z.p > ep + risk : !z.up && z.p < ep - risk)).map((z) => z.p);
        if (eqCands.length) {
          const nearestEq = d > 0 ? Math.min(...eqCands) : Math.max(...eqCands);
          if ((d > 0 && nearestEq < tpOut[1] && nearestEq >= tpOut[0] * 0.95) || (d < 0 && nearestEq > tpOut[1] && nearestEq <= tpOut[0] * 1.05)) {
            tpOut[0] = nearestEq; snaps.push("TP1->EQ");
          }
        }
      }
      if (htf && htf.pd) {
        const pdT = d > 0 ? htf.pd.h : htf.pd.l;
        if (Number.isFinite(pdT) && ((d > 0 && pdT > tpOut[0] && pdT < tpOut[2] * 1.08) || (d < 0 && pdT < tpOut[0] && pdT > tpOut[2] * 0.92))) {
          tpOut[1] = d > 0 ? pdT * 0.9995 : pdT * 1.0005; snaps.push("TP2->PD");
        }
      }
      if (htf && htf.pw) {
        const pwT = d > 0 ? htf.pw.h : htf.pw.l;
        if (Number.isFinite(pwT) && ((d > 0 && pwT > tpOut[1] + 0.3 * aRef) || (d < 0 && pwT > 0 && pwT < tpOut[1] - 0.3 * aRef))) {
          tpOut[2] = d > 0 ? pwT * 0.9995 : pwT * 1.0005; snaps.push("TP3->PW");
        }
      }
      // Re-enforce monotonic TP ladder anchored to entry
      const minGap = Math.max(tick, 0.25 * aRef);
      if (d > 0) {
        tpOut[0] = Math.max(tpOut[0], ep + minGap);
        tpOut[1] = Math.max(tpOut[1], tpOut[0] + minGap);
        tpOut[2] = Math.max(tpOut[2], tpOut[1] + minGap);
      } else {
        tpOut[0] = Math.max(tick * 3, Math.min(tpOut[0], ep - minGap));
        tpOut[1] = Math.max(tick * 2, Math.min(tpOut[1], tpOut[0] - minGap));
        tpOut[2] = Math.max(tick, Math.min(tpOut[2], tpOut[1] - minGap));
      }
    }
    return { sl: slOut, tp: tpOut, snaps };
  }

  // 4) Macro / FOMC / Urgent-News Blackout Gate (ported from Python check_fomc_calendar_2026 + live news feed)
  const TPL_FOMC_2026 = new Set(["1-28","1-29","3-18","3-19","5-6","5-7","6-17","6-18","7-29","7-30","9-16","9-17","10-28","10-29","12-9","12-10"]);
  const TPL_MACRO_2026 = new Set(["1-14","2-11","3-11","4-10","5-13","6-11","7-15","8-12","9-9","10-14","11-12","12-11","1-9","2-6","3-6","4-3","5-1","6-5","7-10","8-7","9-4","10-2","11-6","12-4","1-30","2-27","3-27","4-24","5-29","6-26","7-31","8-28","9-25","10-30","11-25","12-18"]);
  function tplMacroBlackout(nowSec) {
    const dt = new Date(nowSec * 1000);
    const key = `${dt.getUTCMonth() + 1}-${dt.getUTCDate()}`, hr = dt.getUTCHours();
    if (TPL_FOMC_2026.has(key) && hr >= 17 && hr <= 23) return "FOMC window (17-23 UTC)";
    if (TPL_MACRO_2026.has(key) && hr >= 12 && hr <= 15) return "CPI/NFP/PCE window (12-15 UTC)";
    for (const ev of state.rawNewsItems || []) {
      if (!ev || !Number.isFinite(ev.timestamp)) continue;
      if (Math.abs(ev.timestamp - nowSec) > 3600) continue;
      const txt = `${ev.title || ""} ${ev.details || ""} ${ev.impact || ""}`.toLowerCase();
      if (ev.urgent || ev.important || /(fomc|cpi|nfp|pce|rate decision|high impact)/.test(txt)) {
        return `Urgent macro event (${ev.title ? String(ev.title).slice(0, 32) : "news"})`;
      }
    }
    return "";
  }

  // 5) Isolated-margin liquidation vs. SL check for automated locked plans (reusing riskEffective)
  function tplCheckLiqBeforeSl(ep, sl, dir) {
    if (!(ep > 0) || !(sl > 0) || typeof riskEffective !== "function") return null;
    const c = riskEffective();
    const liq = dir < 0 ? ep * (1 + 1 / c.lev - c.mmr) : ep * (1 - 1 / c.lev + c.mmr);
    const liqFirst = dir < 0 ? liq <= sl : liq >= sl;
    return { liq, lev: c.lev, liqFirst };
  }

  // EMA 20/50/100/200, EMA20 slope (5 bars), ATR14 (Wilder) and the strict stack class on one timeframe.
  // st: +1 full bullish / -1 full bearish / 0 neutral (partial or compressed). o3: 20>50>100 order only.
  function tplEmaPack(X, thr) {
    const n = X.length, per = [20, 50, 100, 200], e = per.map(() => new Array(n)), atr = new Array(n).fill(NaN), st = new Array(n).fill(0), o3 = new Array(n).fill(0);
    let a = 0;
    for (let i = 0; i < n; i++) {
      const c = X[i], pc = i ? X[i - 1].close : c.close;
      for (let q = 0; q < 4; q++) e[q][i] = i ? e[q][i - 1] + (c.close - e[q][i - 1]) * (2 / (per[q] + 1)) : c.close;
      const tr = Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
      if (i < 14) { a += tr; if (i === 13) atr[i] = a / 14; } else atr[i] = (atr[i - 1] * 13 + tr) / 14;
      const x = e[0][i], y = e[1][i], z = e[2][i], w = e[3][i];
      const slope = i >= 5 ? x - e[0][i - 5] : 0, spread = atr[i] > 0 ? (Math.max(x, y, z, w) - Math.min(x, y, z, w)) / atr[i] : 0;
      o3[i] = x > y && y > z ? 1 : x < y && y < z ? -1 : 0;
      st[i] = x > y && y > z && z > w && spread > thr && slope >= 0 ? 1 : x < y && y < z && z < w && spread > thr && slope <= 0 ? -1 : 0;
    }
    return { e200: e[3], atr, st, o3 };
  }

  // 4H parent POI: on a closed 4H BOS / MSS, the first displacement candle (body > 1 ATR) after the protected
  // swing, traced back to the last opposite-coloured candle. Locked until a 4H close breaks its far edge
  // or a new BOS / MSS replaces it. out[j] is the lock known after 4H bar j closed.
  function tplParentPoi(H, atr, snaps) {
    const out = new Array(H.length).fill(null);
    let cur = null, lastId = -1;
    for (let j = 0; j < H.length; j++) {
      if (cur && (cur.dir > 0 ? H[j].close < cur.lo : H[j].close > cur.hi)) cur = null;
      const sn = snaps[j];
      if (sn && sn.brkI === j && sn.id !== lastId) {
        lastId = sn.id; cur = null;
        const d = sn.dir, o = d > 0 ? sn.loI : sn.hiI;
        let dj = -1;
        for (let k = o + 1; k <= j; k++) if (atr[k] > 0 && (H[k].close - H[k].open) * d > atr[k]) { dj = k; break; }
        if (dj > 0) {
          let q = dj - 1;
          while (q >= o && (H[q].close - H[q].open) * d >= 0) q--;
          if (q >= o) cur = { dir: d, lo: H[q].low, hi: H[q].high, i: q, lock: j, id: sn.id };
        }
      }
      out[j] = cur ? { ...cur } : null;
    }
    return out;
  }

  function tplStats(R) {
    let w = 0, gw = 0, gl = 0, sum = 0;
    for (const r of R) { sum += r; if (r > 0) { w++; gw += r; } else gl -= r; }
    const N = R.length;
    return { N, wr: N ? w / N : 0, pf: gl > 0 ? gw / gl : gw > 0 ? Infinity : 0, exp: N ? sum / N : 0 };
  }

  function tplLastClosed(A, tfs, t) { for (let i = A.length - 1; i >= 0; i--) if (A[i].time + tfs <= t) return i; return -1; }

  function tplMtf() {
    const T = state.tplStruct && state.tplStruct.sym === state.symbol ? state.tplStruct : null;
    const pick = (iv, f) => (state.interval === iv ? state.candles : T ? T[f] : null);
    const H4 = pick("Hour4", "h4"), D1 = pick("Day1", "d1"), W1 = pick("Week1", "w1") || [];
    if (!H4 || !D1 || !H4.length || !D1.length) return null;
    const lt = (A) => (A.length ? A[A.length - 1].time : 0);
    return { H4, D1, W1, key: [H4.length, lt(H4), D1.length, lt(D1), W1.length, lt(W1)].join(",") };
  }

  function tplUnified() {
    const C = state.candles, n = C.length, cfg = state.tplCfg, nb = n - 1; // the forming bar is never used
    const tf = INTERVAL_SECONDS[state.interval] || 900;
    const S = tplMtf(), last = C[n - 1], prev = C[n - 2];
    const key = ["U", state.symbol, state.interval, n, last.time, prev.open, prev.high, prev.low, prev.close, JSON.stringify(cfg), S ? S.key : "-"].join("|");
    if (state._planKey === key) return state._plan;
    const lb = clamp(Math.round(cfg.pivLb) || 2, 1, 10);
    const P = { trades: [], n: 0, winRate: 0, totalR: 0, tf, unified: true, msg: "", panel: [], struct: null, D: null, structW: null, W: null, parent: null, H4: null, struct4: null, D4: null };
    const done = () => { state._planKey = key; state._plan = P; return P; };
    if (!S) { P.msg = "Loading 4H / 1D / 1W candles..."; return done(); }

    // Step 0: higher-timeframe closed-bar snapshots for the overlays, then the hierarchy and warm-up checks
    const snD = tplStructure(S.D1, lb), snW = S.W1.length >= 2 * lb + 6 ? tplStructure(S.W1, lb) : null;
    const id1e = tplLastClosed(S.D1, 86400, last.time), iwe = tplLastClosed(S.W1, 604800, last.time), i4e = tplLastClosed(S.H4, 14400, last.time);
    if (id1e >= 0 && snD[id1e]) { P.struct = snD[id1e]; P.D = S.D1; }
    if (snW && iwe >= 0 && snW[iwe]) { P.structW = snW[iwe]; P.W = S.W1; }
    if (tf > 14400) { P.msg = "Hierarchy: execution timeframe must be 4H or lower (5M default)"; return done(); }
    // Adaptive warm-up: 250 closed bars when the history allows it, less for young listings
    const have4h = i4e + 1, have1d = id1e + 1;
    if (nb < 80 || have4h < 60 || have1d < 60) { P.msg = `Warm-up: needs 80 exec / 60 4H / 60 1D closed bars (have ${nb} / ${have4h} / ${have1d})`; return done(); }
    const floorOf = (have, min) => Math.min(250, Math.max(min, Math.floor(have * 0.7)));
    const needEx = floorOf(nb, 80), need4h = floorOf(have4h, 60), need1d = floorOf(have1d, 60);
    if (have1d < 250) P.msg = `Short history: ${have1d} closed 1D bars (EMA 200 less reliable)`;
    const E = tplEmaPack(C, cfg.compr), E4 = tplEmaPack(S.H4, cfg.compr), ED = tplEmaPack(S.D1, cfg.compr), EW = S.W1.length ? tplEmaPack(S.W1, cfg.compr) : null;
    const sn4 = tplStructure(S.H4, lb), snX = tplStructure(C, lb), par4 = tplParentPoi(S.H4, E4.atr, sn4);
    if (i4e >= 0 && sn4[i4e]) { P.struct4 = sn4[i4e]; P.D4 = S.H4; }
    if (i4e >= 0 && par4[i4e]) { P.parent = par4[i4e]; P.H4 = S.H4; }

    const atr = E.atr, tick = tplTick(C), useSweep = tf <= 3600;
    const mk = (idx) => ({ idx, t: null, trades: [], closedR: [], arms: new Map(), filled: new Set(), lastExit: -1 });
    const M = TPL_MODELS.map((_, i) => mk(i)), L = mk(-1), ALL = [...M, L];
    let selIdx = -1, i4 = -1, i1 = -1, iw = -1, cyc = -1, rHi = -Infinity, rLo = Infinity, bars = 0, eqUsed = false;
    let swLo = NaN, swHi = NaN, swLoT = 0, swHiT = 0, swLoI = -1, swHiI = -1, info = null;
    let zb = -1, zd = 0, zones = [];
    const zoneCache = new Map();
    const zonesAt = (d) => { const k = `${i4}:${d}`; if (!zoneCache.has(k)) zoneCache.set(k, tplPoi(S.H4, E4.atr, i4, d)); return zoneCache.get(k); }; // 4H POIs as of the last closed 4H bar, computed once per 4H bar
    const getZones = (b, d) => { if (zb !== b || zd !== d) { zones = tplPoi(C, atr, b, d); zb = b; zd = d; } return zones; };

    const finish = (m, t, j) => { // net R after round-trip fee + spread; legs weighted 33 / 33 / 34
      t.exit = j; t.open = false; m.lastExit = j;
      const costR = (t.ep * cfg.fee / 100) / t.risk;
      t.r = t.tp.reduce((x, p, q) => x + TPL_LEG_W[q] * (t.hits[q] ? Math.abs(p - t.ep) / t.risk : (t.xp - t.ep) * t.dir / t.risk), 0) - costR;
      m.closedR.push(t.r); m.t = null;
    };
    const cancel = (m) => { m.trades.pop(); m.t = null; };
    // Step 7: pending lifecycle, fill rules, SL before targets, no targets on the fill bar
    const manage = (m, k, b) => {
      const t = m.t;
      if (!t) return;
      const d = t.dir;
      if (t.pending) {
        if (t.A !== undefined && (d > 0 ? k.close < t.A : k.close > t.A)) { cancel(m); return; } // structure broke: closed beyond the origin of the leg (S3), the limit is invalid
        if (d > 0 ? k.low <= t.ep : k.high >= t.ep) {
          t.pending = false; t.i = b;
          if (d > 0 ? k.open < t.ep && k.open > t.sl : k.open > t.ep && k.open < t.sl) t.ep = k.open; // favourable gap fills at the open
          t.risk = Math.abs(t.ep - t.sl); m.filled.add(t.sid);
          if (d > 0 ? k.low <= t.sl : k.high >= t.sl) { t.stopped = true; t.xp = t.sl; finish(m, t, b); } // fill bar: stop price, kept conservative
          return;
        }
        if ((d > 0 ? k.high >= t.tp[0] : k.low <= t.tp[0]) || b - t.sig >= cfg.expiry) cancel(m); // missed move or expiry
        return;
      }
      const stopLv = cfg.be && t.hits[0] ? t.ep + d * t.ep * cfg.fee / 100 : t.sl;
      if (d > 0 ? k.low <= stopLv : k.high >= stopLv) {
        t.stopped = true; t.beStop = cfg.be && t.hits[0];
        t.xp = d > 0 ? Math.min(stopLv, k.open) : Math.max(stopLv, k.open); // a gap through the stop exits at the open, not the stop
        finish(m, t, b); return;
      }
      t.tp.forEach((p, q) => { if (d > 0 ? k.high >= p : k.low <= p) t.hits[q] = true; });
      if (t.hits[2]) finish(m, t, b);
    };
    const canArm = (m, sid, b) => b > m.lastExit && !m.filled.has(sid) && (m.arms.get(sid) || 0) < 2; // block re-arming filled/exhausted setup IDs
    const arm = (m, o, b, label) => {
      const t = { i: b, sig: b, dir: o.d, ep: o.ep, sl: o.sl, tp: o.tp, rr: o.rr, label, zone: `${label} ${o.poi}`, pending: true, hits: [false, false, false],
        stopped: false, exit: n - 1, open: true, r: null, sid: o.sid, A: o.A, risk: Math.abs(o.ep - o.sl), beStop: false, xp: o.sl };
      m.t = t; m.trades.push(t); m.arms.set(o.sid, (m.arms.get(o.sid) || 0) + 1);
    };

    const pickModel = () => { // Step 6: walk-forward ranking on each model's last 30 closed virtual trades
      const st = M.map((m) => tplStats(m.closedR.slice(-30)));
      const el = [];
      st.forEach((x, i) => { if (x.N >= 10 && x.pf >= 1) el.push(i); });
      const kf = (i) => st[i].exp * Math.sqrt(st[i].N);
      if (!el.length) { selIdx = -1; return { idx: -1, stats: st, mode: "Provisional (<10 trades)" }; }
      let best = el[0];
      for (const i of el) if (kf(i) > kf(best)) best = i;
      if (selIdx < 0 || !el.includes(selIdx) || kf(best) > kf(selIdx) + 0.1 * Math.abs(kf(selIdx))) selIdx = best; // 10% hysteresis
      return { idx: selIdx, stats: st, mode: "Qualified" };
    };

    // Step 4: Multi-Scenario A-B leg (S1 Discount Pullback, S3 MSS Breaker Reversal, S4 Breakout / Deep Unmitigated POI, S5 MTF Rotational, S6 ATR-Capped SL, S7 PO3 Range Sweep)
    const buildOrder = (b, macroBias) => {
      const sd = snD[i1], sx = snX[b], a5 = atr[b], px = C[b].close;
      if (!(a5 > 0) || !sd) return { fail: true };

      if (!macroBias) return { fail: true }; // Gate 1: neutral 1D bias means no new setups
      const d = macroBias;
      let A, B, legATR, originT;
      let scenarioLabel = d > 0 ? "S1: Discount Pullback" : "S2: Premium Pullback";
      const isReversePlay = false, isRangeOrMtfPlay = false; // S3 / S5 / S7 removed: a broken structure is "no trade", not a reversal
      const h = sn4[i4];
      if (cfg.swingLeg) { // A-B from the 4H structure; if the 4H structure no longer agrees with the 1D bias the discount is broken (S3)
        if (!h || h.dir !== d) return { fail: true, broken: true };
        const prevH = sn4[Math.max(0, i4 - 1)];
        if (prevH && prevH.dir === d && (d > 0 ? (px > prevH.hiP && h.hiP > prevH.hiP) : (px < prevH.loP && h.loP < prevH.loP))) scenarioLabel = "S4: New Expansion Leg";
        A = d > 0 ? h.loP : h.hiP;
        B = d > 0 ? h.hiP : h.loP;
        legATR = E4.atr[i4];
        originT = S.H4[d > 0 ? h.loI : h.hiI].time;
      } else {
        if (!sx || sx.dir !== d) return { fail: true, broken: true };
        A = d > 0 ? sx.loP : sx.hiP;
        B = d > 0 ? sx.hiP : sx.loP;
        legATR = a5;
        originT = C[d > 0 ? sx.loI : sx.hiI].time;
        const sw = d > 0 ? swLo : swHi;
        if (Number.isFinite(sw) && (A - sw) * d > 0 && (A - sw) * d <= 1.5 * a5) A = sw; // widen A to a sweep wick just beyond it
      }

      const span = (B - A) * d;
      if (!(span > 0) || !(legATR > 0)) return { fail: true };

      const par = par4[i4] && par4[i4].dir === d ? par4[i4] : null;
      const swOn = Number.isFinite(d > 0 ? swLo : swHi), swI = d > 0 ? swLoI : swHiI;
      let actT = originT;
      if (par) actT = Math.max(actT, S.H4[par.lock].time + 14400);
      if (swOn) actT = Math.max(actT, d > 0 ? swLoT : swHiT);

      // Entry at a POI inside the A-B leg, else fallback retracement; SL capped by execution ATR & leg ratio
      const entryR = cfg.entry, maxR = Math.max(cfg.entryMax, entryR + 0.02);
      const fib = (r) => B - d * span * r;
      const lo = Math.min(B, fib(maxR)), hi = Math.max(B, fib(maxR));

      // Premium / discount gate: longs from discount (below EQ), shorts from premium (above EQ)
      const h4r = sn4[i4], eq4 = h4r ? (h4r.hiP + h4r.loP) / 2 : NaN;
      let pdLim = d > 0 ? Infinity : -Infinity;
      if (cfg.pdGate && !isReversePlay && !isRangeOrMtfPlay) {
        for (const e of [(sd.hiP + sd.loP) / 2, eq4, cfg.pdWeekly && snW && iw >= 0 && snW[iw] ? (snW[iw].hiP + snW[iw].loP) / 2 : NaN]) {
          if (Number.isFinite(e)) pdLim = d > 0 ? Math.min(pdLim, e) : Math.max(pdLim, e);
        }
      } else if (cfg.pdGate) {
        // For reverse / rotational / range legs, enforce local range discount/premium equilibrium
        pdLim = (A + B) / 2;
      }

      let zs = getZones(b, d).filter((z) => C[z.i].time >= actT && (z.ce - px) * d < 0 && z.ce >= lo && z.ce <= hi && (z.ce - pdLim) * d <= 0);

      // --- SCENARIO 4 (Alt): Unmitigated Deep Origin POI below/above recent structure ---
      if (zs.length === 0 && !isReversePlay && !isRangeOrMtfPlay) {
        const deepZs = getZones(b, d).filter((z) => C[z.i].time < originT && (z.ce - px) * d < 0 && ((d > 0 ? z.lo : z.hi) - A) * d >= 0 && (z.ce - pdLim) * d <= 0);
        if (deepZs.length > 0) {
          zs = [deepZs[deepZs.length - 1]];
          scenarioLabel = "S4: Unmitigated Deep Origin POI";
        }
      }

      let best = null, opp = null;
      for (const z of zs) {
        const th = (z.hi - z.lo) / a5;
        const q1 = th < 0.15 ? 40 * th / 0.15 : th <= 1.5 ? 40 : 40 * Math.max(0, 1 - (th - 1.5) / 1.5);
        const pr = par ? Math.max(1e-12, par.hi - par.lo) : 1;
        const q2 = par ? (z.ce >= par.lo && z.ce <= par.hi ? 30 * clamp(d > 0 ? (par.hi - z.ce) / pr : (z.ce - par.lo) / pr, 0, 1) : 0) : 15;
        let q3 = 0;
        if (swOn && swI >= 0 && z.i >= swI && z.i <= swI + 12) q3 += 10;                       // sweep displacement
        if (z.type === "FVG" && sx && sx.dir === d && Math.abs(z.i - sx.brkI) <= 1) q3 += 10; // breakaway gap
        if (z.type === "FVG") { // balanced price range: an opposite FVG overlapping this one
          if (!opp) opp = tplPoi(C, atr, b, -d).filter((o) => o.type === "FVG");
          if (opp.some((o) => o.lo <= z.hi && o.hi >= z.lo)) q3 += 10;
        }
        z.score = (q1 + q2 + q3) * (z.type === "FVG" && Number.isFinite(z.ageW) ? z.ageW : 1);
        if (!best || z.score > best.score) best = z;
      }
      if (best && best.score < cfg.minZone) best = null;
      if (!best && cfg.pdGate && cfg.bounce && i4 >= 0) { // no POI in the right half: bounce zone = lowest (long) / highest (short) of the last 12 closed 4H candles, capped at one 4H ATR
        let k0 = -1;
        for (let k = Math.max(0, i4 - 11); k <= i4; k++) if (k0 < 0 || (d > 0 ? S.H4[k].low < S.H4[k0].low : S.H4[k].high > S.H4[k0].high)) k0 = k;
        const hb = S.H4[k0], a4 = E4.atr[i4];
        if (a4 > 0 && hb.time >= actT) {
          const zl = d > 0 ? hb.low : Math.max(hb.low, hb.high - a4), zh = d > 0 ? Math.min(hb.high, hb.low + a4) : hb.high, zc = (zl + zh) / 2;
          if (zh > zl && (zc - px) * d < 0 && zc >= lo && zc <= hi && (zc - pdLim) * d <= 0) best = { type: "BNC", lo: zl, hi: zh, ce: zc, i: b, score: cfg.minZone };
        }
      }

      let ep = best ? best.ce : fib(entryR); // nested POI midpoint, else the fallback retracement
      if (!best && (ep - pdLim) * d > 0) { ep = pdLim; if ((ep - fib(maxR)) * d < 0) return { fail: true }; } // fallback entry sits in premium: move it to the EQ, skip if deeper than maxR
      if (!best && (ep - px) * d >= 0) return { fail: true }; // stale: entry already behind price

      // --- SCENARIO 6: Precision Execution-ATR & Leg-Ratio Capped Stop Loss ---
      let edge = best ? (d > 0 ? best.lo : best.hi) : fib(maxR); // far side of the POI
      const wick = d > 0 ? swLo : swHi;
      if (Number.isFinite(wick)) {
        if (d > 0 && wick < edge && edge - wick <= 1.5 * a5) edge = wick;
        if (d < 0 && wick > edge && wick - edge <= 1.5 * a5) edge = wick;
      }

      const effSlBuf = cfg.liqAware ? tplAdaptiveSlBuf(atr, b, tf, cfg.slBuf) : cfg.slBuf;
      let sl = edge - d * effSlBuf * a5;
      const minSlDist = 0.5 * a5;
      const maxSlDist = Math.max(minSlDist, (cfg.maxSlAtr || 1.8) * a5);
      const maxLegSlDist = span * (cfg.maxRiskPctOfLeg || 0.28);
      let slDist = (ep - sl) * d;
      if (slDist < minSlDist) slDist = minSlDist;
      if (slDist > Math.min(maxSlDist, maxLegSlDist)) {
        slDist = Math.min(maxSlDist, maxLegSlDist);
      }
      sl = ep - d * slDist;
      sl = d > 0 ? Math.floor(sl / tick + 1e-9) * tick : Math.ceil(sl / tick - 1e-9) * tick;
      if ((sl - A) * d < 0) return { fail: true }; // stop would fall outside the Fibonacci range: skip

      // TPs may run past the range; TP3 reaches the 1D extreme if that is farther (for macro trend legs)
      const tp = [cfg.fibTp1, 2, cfg.fibTp3].map((m) => A + d * span * m);
      if (!isReversePlay && !isRangeOrMtfPlay) {
        tp[2] = d > 0 ? Math.max(tp[2], sd.hiP) : Math.min(tp[2], sd.loP);
      }
      if (d < 0) tp.forEach((p, q) => { tp[q] = Math.max(p, tick * (3 - q)); }); // a wide 1D leg can project below zero

      let capDist = maxSlDist; // largest stop distance Gate 2 accepts
      const canon = cfg.swingLeg ? tplCanonLevels({ h: sn4[i4], sn1: sd, par, zones: zonesAt(d), a4: E4.atr[i4], a4Arr: E4.atr, i4, tick }, px, d, cfg, pdLim) : null;
      if (canon) { // same entry / SL / TP on every execution timeframe: 4H POI in discount / premium, 1D range targets
        ep = canon.ep; sl = canon.sl; capDist = canon.cap;
        tp.splice(0, tp.length, ...canon.tp);
        scenarioLabel = `${scenarioLabel} · ${canon.poiType}`;
      }
      if (cfg.liqAware) {
        const la = tplApplyLiquidityLevels(ep, sl, tp, d, canon ? E4.atr[i4] : a5, tick, A, capDist, C, b);
        sl = la.sl;
        tp.splice(0, tp.length, ...la.tp);
      }
      const risk = (ep - sl) * d, rr = Math.abs(tp[0] - ep) / (risk > 0 ? risk : 1e-12);
      const ordered = d > 0 ? sl < ep && ep < tp[0] && tp[0] < tp[1] && tp[1] < tp[2] : sl > ep && ep > tp[0] && tp[0] > tp[1] && tp[1] > tp[2];
      const rA = risk / legATR;
      let g2 = ordered && risk > 0 && risk <= capDist + tick && rA <= 4 && rr >= cfg.minRR;
      if (cfg.h4Hard && !isReversePlay && !isRangeOrMtfPlay && E4.st[i4] !== d) g2 = false;

      const mid = (sd.hiP + sd.loP) / 2;
      const p1 = (d > 0 ? ep <= mid : ep >= mid) ? 15 : 0;
      const p2 = snW && iw >= 0 && snW[iw] ? (snW[iw].dir === d ? 10 : 0) : iw >= 0 ? ((S.W1[iw].close > S.W1[iw].open) === (d > 0) ? 5 : 0) : 0;
      const p3 = E4.st[i4] === d ? 15 : E4.o3[i4] === d ? 7 : 0;
      const p4 = E.st[b] === d ? 10 : E.o3[b] === d ? 5 : 0;
      const p5 = swOn ? 15 : (isReversePlay || isRangeOrMtfPlay ? 10 : 0);
      let retest = false;
      if (par) { let l5 = Infinity, h5 = -Infinity; for (let q = Math.max(0, b - 11); q <= b; q++) { l5 = Math.min(l5, C[q].low); h5 = Math.max(h5, C[q].high); } retest = l5 <= par.hi && h5 >= par.lo; }
      const p6 = retest ? 15 : (isReversePlay || isRangeOrMtfPlay ? 10 : 0);
      const p7 = best ? best.score / 100 * 20 : 0;
      const sid = par ? `p${par.lock}:${par.id}:${d}` : `d${sd.id}:${scenarioLabel}`;
      return { d, ep, sl, tp, rr, poi: best ? `${best.type} (${scenarioLabel.split(":")[0]})` : `FIB (${scenarioLabel.split(":")[0]})`, g2, score: p1 + p2 + p3 + p4 + p5 + p6 + p7, setup: p5 + p6 + p7, parts: [p1, p2, p3, p4, p5, p6, p7], sid, scenario: scenarioLabel, A };
    };

    // Step 5: confirmed execution-bar triggers, one per model
    const trig = (b, d, k) => {
      const f = [false, false, false, false, false], sx = snX[b], zs = getZones(b, d);
      f[0] = !!(sx && sx.dir === d && sx.brkI === b);
      const rej = (z) => (d > 0 ? k.low <= z.hi && k.close > z.hi && k.close > k.open : k.high >= z.lo && k.close < z.lo && k.close < k.open);
      f[1] = zs.some((z) => z.type === "FVG" && rej(z));
      f[2] = zs.some((z) => z.type === "OB" && rej(z));
      if (useSweep && Number.isFinite(d > 0 ? swLo : swHi) && !eqUsed && rHi > rLo) {
        const eq = (rHi + rLo) / 2;
        if (d > 0 ? k.low <= eq && k.close > eq : k.high >= eq && k.close < eq) { f[3] = true; eqUsed = true; } // first rejection at the session 50%
      }
      const pb = C[b - 1];
      f[4] = d > 0 ? pb.close < pb.open && k.close > pb.open && k.close > k.open : pb.close > pb.open && k.close < pb.open && k.close < k.open;
      return f;
    };

    for (let b = 0; b < nb; b++) {
      const k = C[b], sec = k.time % 86400, dayNo = Math.floor(k.time / 86400);
      while (i4 + 1 < S.H4.length && S.H4[i4 + 1].time + 14400 <= k.time) i4++;
      while (i1 + 1 < S.D1.length && S.D1[i1 + 1].time + 86400 <= k.time) i1++;
      while (iw + 1 < S.W1.length && S.W1[iw + 1].time + 604800 <= k.time) iw++;
      if (useSweep) { // Step 3: PO3 accumulation 00:00-08:00 UTC, sweep >= 0.10 ATR and close back inside, 16h validity
        if (dayNo !== cyc) { cyc = dayNo; rHi = -Infinity; rLo = Infinity; bars = 0; eqUsed = false; }
        if (sec < 28800) { rHi = Math.max(rHi, k.high); rLo = Math.min(rLo, k.low); bars++; }
        else if (bars >= (28800 / tf) * 0.95 && atr[b] > 0) {
          const buf = 0.1 * atr[b];
          const dn = k.low < rLo - buf && k.close > rLo, up = k.high > rHi + buf && k.close < rHi;
          if (dn && !up) { if (!Number.isFinite(swLo)) { swLoT = k.time; swLoI = b; swLo = k.low; } else swLo = Math.min(swLo, k.low); }
          if (up && !dn) { if (!Number.isFinite(swHi)) { swHiT = k.time; swHiI = b; swHi = k.high; } else swHi = Math.max(swHi, k.high); }
        }
        if (k.close < swLo || k.time - swLoT > 57600) swLo = NaN;
        if (k.close > swHi || k.time - swHiT > 57600) swHi = NaN;
      }
      const sel = pickModel(); // only trades closed before this bar
      for (const m of ALL) manage(m, k, b);
      // Gate 1: 1D structure direction + full 1D (and 1W when it has 200 bars) EMA stack + close vs 1D EMA 200
      const warm = b >= needEx && i4 + 1 >= need4h && i1 + 1 >= need1d, sd = warm ? snD[i1] : null;
      let bias = 0;
      if (sd) {
        const dc = S.D1[i1];
        const full = ED.st[i1] === sd.dir && (sd.dir > 0 ? dc.close > ED.e200[i1] : dc.close < ED.e200[i1]);
        if (full && (!EW || iw < 199 || EW.st[iw] === sd.dir)) bias = sd.dir;
      }
      info = { bias, warm, score: null, g2: null, fired: false, parts: null };
      if (!warm) continue;
      const pend = ALL.some((m) => m.t && m.t.pending);
      const o = buildOrder(b, bias);
      if (!o || o.fail) {
        for (const m of ALL) if (m.t && m.t.pending && (bias !== m.t.dir || (o && o.broken))) cancel(m); // 1D bias lost, or the 4H / exec structure no longer agrees (S3)
        if (o && o.fail) info.g2 = false;
        continue;
      }
      const activeDir = o.d;
      for (const m of ALL) if (m.t && m.t.pending && activeDir !== m.t.dir) cancel(m); // cancel only if active scenario direction flipped
      const f = trig(b, activeDir, k);
      info.fired = f.some(Boolean);
      info.score = o.score; info.setup = o.setup; info.g2 = o.g2; info.parts = o.parts;
      if (!o.g2) continue;
      const reg = cfg.regimeGate ? tplRegimeCoherence(C, atr, b) : { pass: true, note: "Regime: off" };
      info.regime = reg;
      if (cfg.regimeGate && !reg.pass) continue; // CUSUM shock veto or low regime coherence
      if (o.score < cfg.minScore || o.setup < cfg.minSetup) continue; // trend + location alone can never arm a trade
      for (const m of M) if (!m.t && f[m.idx] && canArm(m, o.sid, b)) arm(m, o, b, `M${m.idx}`);
      if (!L.t && canArm(L, o.sid, b)) {
        let pick = -1;
        if (sel.idx >= 0) pick = f[sel.idx] ? sel.idx : -1; // qualified: only the selected model may arm
        else { let bv = -Infinity; f.forEach((x, i) => { const e = sel.stats[i].N ? sel.stats[i].exp : 0; if (x && e > bv) { bv = e; pick = i; } }); } // provisional
        if (pick >= 0) arm(L, o, b, `M${pick}`);
      }
    }

    if (cfg.swingLeg && i4 >= 0 && i1 >= 0 && snD[i1] && sn4[i4]) { // canonical plan for the WATCH preview, as of the last closed 4H / 1D bars
      const hW = sn4[i4], dW = (info && info.bias) || hW.dir, sdW = snD[i1];
      let lim = dW > 0 ? Infinity : -Infinity;
      if (cfg.pdGate) for (const e of [(sdW.hiP + sdW.loP) / 2, (hW.hiP + hW.loP) / 2, cfg.pdWeekly && snW && iw >= 0 && snW[iw] ? (snW[iw].hiP + snW[iw].loP) / 2 : NaN]) if (Number.isFinite(e)) lim = dW > 0 ? Math.min(lim, e) : Math.max(lim, e);
      P.canon = tplCanonLevels({ h: hW, sn1: sdW, par: par4[i4] && par4[i4].dir === dW ? par4[i4] : null, zones: zonesAt(dW), a4: E4.atr[i4], a4Arr: E4.atr, i4, tick }, last.close, dW, cfg, lim);
    }

    // Step 8: net metrics for the live trades, model leaderboard, gate status
    const live = L.trades.filter((t) => !t.open), R = live.map((t) => t.r), ls = tplStats(R);
    let cum = 0, pk = 0, dd = 0;
    for (const r of R) { cum += r; pk = Math.max(pk, cum); dd = Math.max(dd, pk - cum); }
    P.trades = L.trades; P.n = live.length; P.winRate = ls.wr; P.totalR = cum;
    const fin = pickModel(), fx = (v) => (Number.isFinite(v) ? v.toFixed(2) : "inf"), sg = (v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}`;
    const ok = (v) => (v === null || v === undefined ? "-" : v ? "ok" : "no");
    const g1 = info && info.bias ? true : false, g3 = !!(info && info.score !== null && info.score >= cfg.minScore && info.setup >= cfg.minSetup && info.fired);
    const regTxt = info && info.regime ? ` · ${info.regime.note}` : "";
    P.panel.push(`Macro ${info && info.bias > 0 ? "BULL" : info && info.bias < 0 ? "BEAR" : "NEUTRAL (no new setups)"} · ${cfg.swingLeg ? "4H leg" : "exec leg"} · Gates 1:${ok(g1)} 2:${ok(info ? info.g2 : null)} 3:${ok(g3)}${regTxt}`);
    P.panel.push(`Score ${info && info.score !== null ? Math.round(info.score) : "-"}/100` + (info && info.setup !== undefined && info.score !== null ? ` · setup ${Math.round(info.setup)}/50` : "") + (info && info.parts ? ` (1D ${info.parts[0]} 1W ${info.parts[1]} 4H ${info.parts[2]} exec ${info.parts[3]} PO3 ${info.parts[4]} parent ${info.parts[5]} POI ${Math.round(info.parts[6])})` : ""));
    P.panel.push(`Model: ${fin.idx >= 0 ? TPL_MODELS[fin.idx] : "any trigger"} · ${fin.mode}`);
    M.forEach((m, i) => { const x = fin.stats[i]; P.panel.push(`${fin.idx === i ? ">" : " "} M${i} ${TPL_MODELS[i]}: N ${x.N} · WR ${Math.round(x.wr * 100)}% · PF ${fx(x.pf)} · E ${sg(x.exp)}R`); });
    P.panel.push(`Live: PF ${fx(ls.pf)} · E ${sg(ls.exp)}R · max DD ${dd.toFixed(2)}R` + (live.length < 30 ? " · LOW SAMPLE (<30 trades)" : ""));
    return done();
  }

  function tplPlan() {
    const C = state.candles, n = C.length, cfg = state.tplCfg;
    if (!state.tpl.plan || n < 120) return null;
    if (cfg.htf) return tplUnified(); // unified Step 0-8 engine; "Anchor" off keeps the legacy Version18 logic below
    const last = C[n - 1];
    const key = [state.symbol, state.interval, n, last.time, last.high, last.low, last.close, JSON.stringify(cfg)].join("|");
    if (state._planKey === key) return state._plan;
    const tf = INTERVAL_SECONDS[state.interval] || 900;
    // indicators: ATR/RSI use Wilder smoothing, MACD 12/26/9, VWAP resets at UTC midnight
    const atr = new Array(n).fill(NaN), rsi = new Array(n).fill(NaN), hist = new Array(n).fill(NaN), vw = new Array(n).fill(NaN);
    const stack = new Array(n).fill(0);
    let a = 0, ag = 0, al = 0, e12 = C[0].close, e26 = C[0].close, sig = 0, pv = 0, vv = 0, day = -1, e20 = C[0].close, e50 = e20, e100 = e20;
    for (let i = 0; i < n; i++) {
      const c = C[i], pc = i ? C[i - 1].close : c.close;
      const tr = Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
      if (i < 14) { a += tr; if (i === 13) atr[i] = a / 14; } else atr[i] = (atr[i - 1] * 13 + tr) / 14;
      const d = c.close - pc, up = Math.max(d, 0), dn = Math.max(-d, 0);
      if (i >= 1 && i <= 14) { ag += up; al += dn; if (i === 14) { ag /= 14; al /= 14; rsi[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al); } }
      else if (i > 14) { ag = (ag * 13 + up) / 14; al = (al * 13 + dn) / 14; rsi[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al); }
      e12 += (c.close - e12) * (2 / 13); e26 += (c.close - e26) * (2 / 27);
      const m = e12 - e26; sig += (m - sig) * (2 / 10);
      hist[i] = m - sig;
      const dd = Math.floor(c.time / 86400);
      if (dd !== day) { day = dd; pv = 0; vv = 0; }
      const v = Number.isFinite(c.volume) && c.volume > 0 ? c.volume : 1;
      pv += ((c.high + c.low + c.close) / 3) * v; vv += v; vw[i] = pv / vv;
      e20 += (c.close - e20) * (2 / 21); e50 += (c.close - e50) * (2 / 51); e100 += (c.close - e100) * (2 / 101);
      stack[i] = e20 > e50 && e50 > e100 ? 1 : e20 < e50 && e50 < e100 ? -1 : 0;
    }
    // Version18 core: PO3 sweep of the 00:00-08:00 UTC range -> structure break -> A→B Fibonacci limit entry
    const useSweep = cfg.sweep && tf <= 3600;
    const piv = tplPivots(C, 2), hiAt = new Map(piv.hi.map((x) => [x.i, x.p])), loAt = new Map(piv.lo.map((x) => [x.i, x.p]));
    let sh = NaN, sl0 = NaN, cyc = -1, rHi = -Infinity, rLo = Infinity, bars = 0, swLo = NaN, swHi = NaN;
    const trades = [];
    let t = null;
    const finish = (j) => {
      t.exit = j; t.open = false;
      const risk = Math.abs(t.ep - t.sl);
      t.r = t.tp.reduce((x, p, q) => x + TPL_LEG_W[q] * (t.hits[q] ? Math.abs(p - t.ep) / risk : -1), 0) - 0.05; // 0.05R cost
      t = null;
    };
    for (let b = 0; b < n; b++) {
      const k = C[b], dayNo = Math.floor(k.time / 86400), sec = k.time % 86400, closed = b < n - 1;
      if (dayNo !== cyc) { cyc = dayNo; rHi = -Infinity; rLo = Infinity; bars = 0; swLo = NaN; swHi = NaN; }
      if (sec < 28800) { rHi = Math.max(rHi, k.high); rLo = Math.min(rLo, k.low); bars++; }
      else if (closed && bars >= (28800 / tf) * 0.95) {
        const buf = 0.1 * atr[b];
        const dn = k.low < rLo - buf && k.close > rLo, up = k.high > rHi + buf && k.close < rHi;
        if (dn && !up) swLo = Number.isFinite(swLo) ? Math.min(swLo, k.low) : k.low;
        if (up && !dn) swHi = Number.isFinite(swHi) ? Math.max(swHi, k.high) : k.high;
      }
      if (k.close < swLo) swLo = NaN; // closed beyond the sweep wick
      if (k.close > swHi) swHi = NaN;

      if (t) { // manage the pending limit or the open trade
        const d = t.dir, hitSl = d > 0 ? k.low <= t.sl : k.high >= t.sl;
        let fresh = false;
        if (t.pending) {
          if (d > 0 ? k.low <= t.ep : k.high >= t.ep) { t.pending = false; t.i = b; fresh = true; }
          else if (b - t.sig >= cfg.expiry || (d > 0 ? k.high >= t.tp[0] : k.low <= t.tp[0])) { trades.pop(); t = null; }
        }
        if (t && !t.pending) {
          if (hitSl) { t.stopped = true; finish(b); }
          else if (!fresh) { // no targets on the fill bar: intrabar order is unknown
            t.tp.forEach((p, q) => { if (d > 0 ? k.high >= p : k.low <= p) t.hits[q] = true; });
            if (t.hits[2]) finish(b);
          }
        }
      }

      if (!t && closed && b >= 100 && atr[b] > 0) {
        const pc = C[b - 1].close, hr = Math.floor(sec / 3600);
        const inKz = !(cfg.kzGate && tf < 14400) || (hr >= 7 && hr < 10) || (hr >= 12 && hr < 15);
        for (const d of [1, -1]) {
          const B = d > 0 ? sh : sl0, A = useSweep ? (d > 0 ? swLo : swHi) : (d > 0 ? sl0 : sh);
          const broke = d > 0 ? k.close > B && pc <= B : k.close < B && pc >= B;
          if (!broke || !inKz || !Number.isFinite(A) || (cfg.ema && stack[b] !== d)) continue;
          const span = (B - A) * d;
          if (!(span > 0)) continue;
          const ep = B - d * span * cfg.entry, sl = A - d * atr[b] * cfg.slBuf, risk = (ep - sl) * d;
          const tp = [cfg.fibTp1, 2, cfg.fibTp3].map((m) => A + d * span * m);
          if (risk < 0.25 * atr[b] || risk > 4 * atr[b] || (tp[0] - ep) * d <= 0) continue;
          t = { i: b, sig: b, dir: d, ep, sl, tp, rr: Math.abs(tp[1] - ep) / risk, zone: useSweep ? "PO3" : "BOS",
            pending: true, hits: [false, false, false], stopped: false, exit: n - 1, open: true, r: null };
          trades.push(t);
          break;
        }
      }
      if (hiAt.has(b - 2)) sh = hiAt.get(b - 2); // pivots known 2 bars later
      if (loAt.has(b - 2)) sl0 = loAt.get(b - 2);
    }
    const closed = trades.filter((t) => !t.open);
    const wins = closed.filter((t) => t.r > 0).length;
    const P = { trades, n: closed.length, winRate: closed.length ? wins / closed.length : 0, totalR: closed.reduce((x, t) => x + t.r, 0), tf };
    state._planKey = key; state._plan = P;
    return P;
  }

  // Fallback so there is always a plan on screen: a WATCH plan when there is no pending or open trade.
  // It skips the gates and score, and is never counted in the statistics.
  // Entry / SL / TP from the 4H structure and the 1D range only, so every execution timeframe shows the same levels.
  // x: { h: 4H structure, sn1: 1D structure, par: locked 4H parent POI or null, zones: 4H POIs, a4: 4H ATR, tick }
  // Entry is a 4H POI below price (long) / above price (short) inside the 4H leg and inside the premium / discount limit pdLim.
  function tplCanonLevels(x, px, d, cfg, pdLim) {
    const { h, sn1, par, zones, a4, a4Arr, i4, tick } = x;
    if (!h || !sn1 || h.dir !== d || !(a4 > 0)) return null;
    const A = d > 0 ? h.loP : h.hiP, B = d > 0 ? h.hiP : h.loP, span = (B - A) * d;
    if (!(span > 0)) return null;
    const cands = [];
    if (par) cands.push({ type: "4H-POB", lo: par.lo, hi: par.hi, ce: (par.lo + par.hi) / 2 });
    for (let k = zones.length - 1; k >= 0; k--) cands.push(zones[k]);
    const poi = cands.find((z) => (z.ce - px) * d < 0 && (z.ce - pdLim) * d <= 0 && ((d > 0 ? z.lo : z.hi) - A) * d >= 0 && (z.ce - B) * d < 0);
    if (!poi) return null; // no 4H POI in the right half: the execution-timeframe plan is used instead
    const ep = poi.ce, far = d > 0 ? poi.lo : poi.hi;
    const minRisk = Math.max(0.35 * a4, Math.abs(ep) * 1e-5);
    const cap = Math.max(minRisk * 1.5, Math.min((cfg.maxSlAtr || 1.8) * a4, span * (cfg.maxRiskPctOfLeg || 0.28)));
    const slBuf4 = cfg.liqAware && a4Arr && i4 >= 0 ? tplAdaptiveSlBuf(a4Arr, i4, 14400, cfg.slBuf) : cfg.slBuf;
    const risk = clamp((ep - (far - d * slBuf4 * a4)) * d, minRisk, cap);
    let sl = ep - d * risk;
    sl = d > 0 ? Math.floor(sl / tick + 1e-9) * tick : Math.ceil(sl / tick - 1e-9) * tick;
    if ((sl - A) * d < 0) return null; // stop would fall past the origin of the leg
    const r = (ep - sl) * d;
    if (!(r > 0)) return null;
    const d1Span = Math.max(a4 * 2, sn1.hiP - sn1.loP), d1Eq = (sn1.hiP + sn1.loP) / 2, minRR = Math.max(1, cfg.minRR || 1);
    const tp = d > 0
      ? [Math.max(ep + r * minRR, d1Eq > ep ? d1Eq : ep + d1Span * 0.382), Math.max(ep + r * 2, sn1.hiP > ep ? sn1.hiP : ep + d1Span * 0.618), Math.max(ep + r * 3, sn1.hiP + d1Span * 0.272)]
      : [Math.min(ep - r * minRR, d1Eq < ep ? d1Eq : ep - d1Span * 0.382), Math.min(ep - r * 2, sn1.loP < ep ? sn1.loP : ep - d1Span * 0.618), Math.min(ep - r * 3, sn1.loP - d1Span * 0.272)];
    const minGap = Math.max(tick, r * 0.25);
    if (d > 0) {
      tp[1] = Math.max(tp[1], tp[0] + minGap);
      tp[2] = Math.max(tp[2], tp[1] + minGap);
    } else {
      tp[0] = Math.max(tick * 3, tp[0]);
      tp[1] = Math.max(tick * 2, Math.min(tp[1], tp[0] - minGap));
      tp[2] = Math.max(tick, Math.min(tp[2], tp[1] - minGap));
    }
    const ordered = d > 0 ? sl < ep && ep < tp[0] && tp[0] < tp[1] && tp[1] < tp[2] : sl > ep && ep > tp[0] && tp[0] > tp[1] && tp[1] > tp[2];
    if (!ordered) return null;
    return { dir: d, ep, sl, tp, cap, poiType: poi.type, src: "4H POI -> 1D range", rr: Math.abs(tp[0] - ep) / r };
  }

  function tplWatchPlan(P) {
    const C = state.candles, n = C.length, cfg = state.tplCfg, px = C[n - 1].close;
    if (P.canon) {
      const c = P.canon, dist = (px - c.ep) * c.dir / Math.max(1e-12, Math.abs(c.ep - c.sl));
      return { dir: c.dir, ep: c.ep, sl: c.sl, tp: c.tp, kind: dist > 0 ? "limit" : dist >= -1 ? "in zone" : "wait for reclaim", src: c.src, rr: c.rr };
    }
    let d, A, B, src;
    const sn = P.struct4;
    if (sn && sn.hiP > sn.loP) {
      d = sn.dir; A = d > 0 ? sn.loP : sn.hiP; B = d > 0 ? sn.hiP : sn.loP; src = "4H leg";
    } else { // no 4H structure (loading, young listing, timeframe above 4H): use the recent chart range
      let hi = -Infinity, lo = Infinity, hiI = 0, loI = 0;
      for (let i = Math.max(0, n - 200); i < n; i++) {
        if (C[i].high > hi) { hi = C[i].high; hiI = i; }
        if (C[i].low < lo) { lo = C[i].low; loI = i; }
      }
      d = loI < hiI ? 1 : -1; A = d > 0 ? lo : hi; B = d > 0 ? hi : lo; src = "chart range";
    }
    const span = (B - A) * d;
    if (!(span > 0)) return null;
    const entryR = cfg.entry, maxR = Math.max(cfg.entryMax, entryR + 0.02);
    const now = (B - px) * d / span; // where price sits on the leg
    const kind = now < entryR ? "limit" : now <= maxR ? "in zone" : "wait for reclaim";
    const fib = (r) => B - d * span * r;
    const ep = fib(clamp(now, entryR, maxR));
    const recent = C.slice(-14), a = recent.reduce((x, c) => x + c.high - c.low, 0) / recent.length;
    const maxWatchSl = Math.max(0.5 * a, (cfg.maxSlAtr || 1.8) * a);
    const maxWatchLegSl = span * (cfg.maxRiskPctOfLeg || 0.28);
    let sl = fib(maxR) - d * cfg.slBuf * a;
    let wRisk = (ep - sl) * d;
    if (wRisk < 0.5 * a) wRisk = 0.5 * a;
    if (wRisk > Math.min(maxWatchSl, maxWatchLegSl)) wRisk = Math.min(maxWatchSl, maxWatchLegSl);
    sl = ep - d * wRisk;
    if ((sl - A) * d < 0) sl = A; // keep it inside the range
    const tick = tplTick(C);
    const wDenom = (ep - sl) * d;
    if (!(wDenom > 0)) return null;
    const tp = [cfg.fibTp1, 2, cfg.fibTp3].map((m, q) => Math.max(A + d * span * m, tick * (3 - q)));
    const minGap = Math.max(tick, wDenom * 0.25);
    if (d > 0) {
      tp[0] = Math.max(tp[0], ep + minGap);
      tp[1] = Math.max(tp[1], tp[0] + minGap);
      tp[2] = Math.max(tp[2], tp[1] + minGap);
    } else {
      tp[0] = Math.max(tick * 3, Math.min(tp[0], ep - minGap));
      tp[1] = Math.max(tick * 2, Math.min(tp[1], tp[0] - minGap));
      tp[2] = Math.max(tick, Math.min(tp[2], tp[1] - minGap));
    }
    const ordered = d > 0 ? sl < ep && ep < tp[0] && tp[0] < tp[1] && tp[1] < tp[2] : sl > ep && ep > tp[0] && tp[0] > tp[1] && tp[1] > tp[2];
    if (!ordered) return null;
    return { dir: d, ep, sl, tp, kind, src, rr: Math.abs(tp[0] - ep) / wDenom };
  }

  function drawTplPlan(ctx, g, py, slot, s) {
    if (!state.tpl.plan || state.candles.length < 2) return;
    const P = tplPlan() || { trades: [], n: 0, winRate: 0, totalR: 0, unified: false, tf: 0 };
    const C = state.candles, cfg = state.tplCfg;
    const X = (i) => g.right - (state.rightIdx - i + 0.5) * slot;
    const fs = Math.round(8.5 * s);
    ctx.font = `${fs}px system-ui, sans-serif`;
    const shown = cfg.lock ? P.trades.filter((t) => !t.open) : P.trades;
    const list = cfg.hist > 0 ? shown.slice(-cfg.hist) : shown;
    const lastT = P.trades[P.trades.length - 1];
    const W = cfg.lock || (lastT && lastT.open) ? null : tplWatchPlan(P);
    const COL = { entry: cfg.colEntry, sl: cfg.colSl, tp: [cfg.colTp, cfg.colTp, cfg.colTp] };
    const isDark = (hex) => { const [r, gr, b] = hexToRgb(hex); return 0.299 * r + 0.587 * gr + 0.114 * b < 0.5; };
    const halo = (hex) => (isDark(hex) ? "#ffffff" : "#000000"); // keeps any colour readable on any background
    const tag = (text, x, y, col) => { // right-aligned price label on a contrasting box
      const w = ctx.measureText(text).width;
      ctx.fillStyle = hexWithAlpha(halo(col), 0.85); ctx.fillRect(x - w - 2, y - fs - 2, w + 4, fs + 3);
      ctx.fillStyle = col; ctx.fillText(text, x, y);
    };
    const seg = (y, x0, x1, col, dash, w) => {
      ctx.strokeStyle = hexWithAlpha(halo(col), 0.7); ctx.lineWidth = (w || 1) + 2; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      ctx.strokeStyle = hexWithAlpha(col, 0.95); ctx.lineWidth = w || 1; ctx.setLineDash(dash || []);
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.setLineDash([]);
    };
    const idxAt = (arr, t) => { let lo = 0, hi = C.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (C[mid].time < t) lo = mid + 1; else hi = mid; } return lo; };
    const inY = (y) => y >= g.priceTop && y <= g.priceTop + g.priceHeight;
    const drawLeg = (sn, D, pre, alpha, shade) => { // the 1D / 1W BOS-MSS leg the plan is built on
      if (!sn || !D) return;
      const xs = Math.max(g.left, X(idxAt(C, D[Math.min(sn.hiI, sn.loI)].time))), yT = py(sn.hiP), yB = py(sn.loP);
      if (shade) {
        const a0 = Math.max(g.priceTop, Math.min(yT, yB)), a1 = Math.min(g.priceTop + g.priceHeight, Math.max(yT, yB));
        ctx.fillStyle = hexWithAlpha(THEME.text, 0.035); if (a1 > a0) ctx.fillRect(xs, a0, g.right - xs, a1 - a0);
      }
      const rows = [[sn.hiP, sn.dir < 0 ? `${pre} ${sn.mss ? "MSS" : "BOS"} high` : `${pre} HH`, []], [sn.loP, sn.dir < 0 ? `${pre} LL` : `${pre} ${sn.mss ? "MSS" : "BOS"} low`, []], [(sn.hiP + sn.loP) / 2, `${pre} EQ`, [4 * s, 3 * s]]];
      ctx.textAlign = "left"; ctx.textBaseline = "bottom";
      for (const [p, lab, dash] of rows) {
        const y = py(p);
        if (!inY(y) || g.right <= xs) continue;
        ctx.strokeStyle = hexWithAlpha(THEME.text, alpha); ctx.lineWidth = 1; ctx.setLineDash(pre === "1W" ? [2 * s, 3 * s] : dash);
        ctx.beginPath(); ctx.moveTo(xs, y); ctx.lineTo(g.right, y); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = hexWithAlpha(THEME.text, Math.min(1, alpha + 0.1));
        ctx.fillText(`${lab} ${formatPrice(p)}`, xs + 4 * s, y - 1);
      }
    };
    drawLeg(P.structW, P.W, "1W", 0.45, false);
    drawLeg(P.struct, P.D, "1D", 0.55, false);
    drawLeg(P.struct4, P.D4, "4H", 0.85, true);
    if (P.parent && P.H4) { // locked 4H parent POI
      const z = P.parent, xs = Math.max(g.left, X(idxAt(C, P.H4[z.i].time))), yT = py(z.hi), yB = py(z.lo), col = z.dir > 0 ? "#26a69a" : "#ef5350";
      if (g.right > xs && yB >= g.priceTop && yT <= g.priceTop + g.priceHeight) {
        ctx.fillStyle = hexWithAlpha(col, 0.10); ctx.fillRect(xs, yT, g.right - xs, Math.max(1, yB - yT));
        ctx.strokeStyle = hexWithAlpha(col, 0.7); ctx.lineWidth = 1; ctx.setLineDash([3 * s, 2 * s]); ctx.strokeRect(xs, yT, g.right - xs, Math.max(1, yB - yT)); ctx.setLineDash([]);
        ctx.fillStyle = hexWithAlpha(col, 1); ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillText("4H Parent POI", xs + 4 * s, yT + 2 * s);
      }
    }
    for (const t of list) {
      const x0 = Math.max(g.left, X(t.i)), x1 = Math.min(g.right, t.open ? g.right : X(t.exit));
      if (X(t.i) > g.right || (t.open ? g.right : X(t.exit)) < g.left) continue;
      const yE = py(t.ep), yS = py(t.sl), yT = py(t.tp[2]);
      ctx.fillStyle = hexWithAlpha(COL.sl, 0.09); ctx.fillRect(x0, Math.min(yE, yS), x1 - x0, Math.abs(yS - yE));
      ctx.fillStyle = hexWithAlpha("#26a69a", 0.07); ctx.fillRect(x0, Math.min(yE, yT), x1 - x0, Math.abs(yT - yE));
      seg(yE, x0, x1, COL.entry, [4 * s, 3 * s]);
      seg(yS, x0, x1, COL.sl, [], 1.2);
      t.tp.forEach((p, q) => seg(py(p), x0, x1, COL.tp[q], t.hits[q] ? [] : [2 * s, 3 * s], t.hits[q] ? 1.4 : 1));
      // entry marker
      const xm = X(t.i), r = 5 * s, c = C[t.i];
      if (xm >= g.left && xm <= g.right) {
        ctx.fillStyle = t.dir > 0 ? GREEN : RED;
        ctx.beginPath();
        if (t.dir > 0) { const y = py(c.low) + 4 * s; ctx.moveTo(xm, y); ctx.lineTo(xm - r, y + r * 1.6); ctx.lineTo(xm + r, y + r * 1.6); }
        else { const y = py(c.high) - 4 * s; ctx.moveTo(xm, y); ctx.lineTo(xm - r, y - r * 1.6); ctx.lineTo(xm + r, y - r * 1.6); }
        ctx.closePath(); ctx.fill();
        ctx.textAlign = "center"; ctx.textBaseline = t.dir > 0 ? "top" : "bottom";
        ctx.fillText(`${t.dir > 0 ? "LONG" : "SHORT"} ${t.zone}${t.pending ? " LIMIT" : ""}`, xm, t.dir > 0 ? py(c.low) + 4 * s + r * 1.6 + 1 : py(c.high) - 4 * s - r * 1.6 - 1);
      }
      // result at the exit bar
      if (!t.open) {
        const xe = X(t.exit);
        if (xe >= g.left && xe <= g.right) {
          const reached = t.hits[2] ? "TP3" : t.hits[1] ? "TP2" : t.hits[0] ? "TP1" : "";
          ctx.fillStyle = hexWithAlpha(t.r > 0 ? GREEN : RED, 1);
          ctx.textAlign = "right"; ctx.textBaseline = "bottom";
          ctx.fillText(`${t.stopped ? (reached ? reached + " then SL" : "SL") : "TP3"} ${t.r >= 0 ? "+" : ""}${t.r.toFixed(2)}R`, xe, (t.dir > 0 ? Math.min(yE, yT) : Math.max(yE, yT)) - (t.dir > 0 ? 2 : -fs - 2));
        }
      }
      // price labels on the newest plan only, so older ones stay readable
      if (t === lastT && !W && !cfg.lock) {
        ctx.textAlign = "right"; ctx.textBaseline = "bottom";
        const rows = [["Entry", t.ep, COL.entry], ["SL", t.sl, COL.sl], ["TP1", t.tp[0], COL.tp[0]], ["TP2", t.tp[1], COL.tp[1]], ["TP3", t.tp[2], COL.tp[2]]];
        for (const [nm, p, col] of rows) tag(`${nm} ${formatPrice(p)}`, g.right - 4, py(p) - 1, col);
      }
    }
    if (W) { // dashed levels on the right side of the chart
      const x0 = g.right - (g.right - g.left) * 0.3;
      ctx.textAlign = "right"; ctx.textBaseline = "bottom";
      for (const [nm, p, col] of [["Entry", W.ep, COL.entry], ["SL", W.sl, COL.sl], ["TP1", W.tp[0], COL.tp[0]], ["TP2", W.tp[1], COL.tp[1]], ["TP3", W.tp[2], COL.tp[2]]]) {
        seg(py(p), x0, g.right, col, [6 * s, 4 * s]);
        tag(`WATCH ${nm} ${formatPrice(p)}`, g.right - 4, py(p) - 1, col);
      }
    }
    // status line under the OI note
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillStyle = hexWithAlpha(THEME.muted, 0.95);
    const stat = !cfg.lock && lastT && lastT.open ? `${lastT.dir > 0 ? "LONG" : "SHORT"} ${lastT.pending ? "limit waiting" : "open"} · R:R ${lastT.rr.toFixed(2)} · ` : cfg.lock ? "history · " : "No open signal · ";
    const watchRows = W ? [`WATCH ${W.dir > 0 ? "LONG" : "SHORT"} (${W.kind}, ${W.src}), not a signal`,
      `E ${formatPrice(W.ep)} · SL ${formatPrice(W.sl)} · R:R ${W.rr.toFixed(2)}`,
      `TP ${W.tp.map(formatPrice).join(" / ")}`] : [];
    const kzNote = P.unified ? "" : state.tplCfg.sweep && P.tf > 3600 ? " · PO3 sweep off above 1h" : "";
    const rowsTxt = [`ICT plan: ${stat}${P.n} closed, ${P.n ? Math.round(P.winRate * 100) : 0}% win, ${P.totalR >= 0 ? "+" : ""}${P.totalR.toFixed(1)}R total${kzNote}`];
    rowsTxt.push(...watchRows);
    const sweepRows = drawIdmSetup(ctx, g, py, s, P.struct4 ? P.struct4.dir : 0, cfg.lock); // also refreshes the sweep setups the lock reads
    if (cfg.lock) rowsTxt.unshift(...drawLockedPlan(ctx, g, py, s, planLockRefresh(P, lastT)));
    rowsTxt.push(...sweepRows);
    ctx.font = `${fs}px system-ui, sans-serif`; ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.fillStyle = hexWithAlpha(THEME.muted, 0.95);
    if (P.unified) { if (P.msg) rowsTxt.push(P.msg); if (state.tplCfg.panel) rowsTxt.push(...P.panel); }
    rowsTxt.forEach((txt, q) => ctx.fillText(txt, g.left + 6 * s, g.priceTop + (state.oiSignals ? 16 : 4) * s + q * (fs + 3 * s)));
  }

  // =====================================================================
  // IDM sweep -> BOS setup (pro-trader signal model)
  // Short: IDM = a swing high. A = the high that sweeps it. B = lowest low between IDM and A.
  // BOS = price trades below B (wick = provisional, close = confirmed). Long is the mirror.
  // Entry = fib retracement of B->A, stop = A + n ticks (structural, never ATR-capped),
  // TP = extension measured from A. BigBoss = 0.618, shown for reference only.
  // =====================================================================
  // [start of IDM engine]
  function idmAggregate(C, sec) {
    const out = [];
    for (const c of C) {
      const t = Math.floor(c.time / sec) * sec, p = out[out.length - 1];
      if (p && p.time === t) { p.high = Math.max(p.high, c.high); p.low = Math.min(p.low, c.low); p.close = c.close; p.volume += c.volume || 0; }
      else out.push({ time: t, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume || 0 });
    }
    return out;
  }

  // Mirrors a candle so the long case can run through the short-only logic below.
  const idmFlip = (c) => ({ time: c.time, open: -c.open, high: -c.low, low: -c.high, close: -c.close });

  function idmScanShort(X, atr, tick, cfg) {
    const n = X.length, lb = Math.max(1, Math.round(cfg.idmLb) || 2);
    const highs = tplPivots(X, lb).hi, out = [], usedA = new Set();
    for (let k = lb + 2; k < n; k++) { // k = candidate BOS candle
      if (cfg.idmCloseOnly && k === n - 1) break; // the forming candle has no close yet
      const through = (j, lvl) => (cfg.idmCloseOnly ? X[j].close : X[j].low) < lvl;
      let best = null;
      for (let q = highs.length - 1; q >= 0; q--) {
        const h = highs[q];
        if (h.i >= k - 1) continue;
        if (k - h.i > 60) break;
        let a = h.i + 1;
        for (let j = h.i + 2; j < k; j++) if (X[j].high > X[a].high) a = j;
        if (!(X[a].high > h.p) || h.i + lb >= a) continue; // IDM must be confirmed before it is swept
        let b = h.i + 1;
        for (let j = h.i + 2; j < a; j++) if (X[j].low < X[b].low) b = j;
        if (b >= a) continue;
        const B = X[b].low, A = X[a].high;
        if (!through(k, B) || usedA.has(a)) continue;
        let early = false;
        for (let j = a + 1; j < k && !early; j++) early = through(j, B);
        if (early || !(atr[a] > 0) || A - B < cfg.idmMinLeg * atr[a]) continue;
        if (!best || h.p > best.idm) best = { idm: h.p, idmI: h.i, A, aI: a, B, bI: b, bosI: k }; // highest swept swing = the IDM
      }
      if (best) { usedA.add(best.aI); out.push(best); }
    }
    return out;
  }

  // Levels, order lifecycle and grade for one setup (short orientation).
  function idmEvaluate(X, atr, tick, o, lows, cfg) {
    const n = X.length, L = o.A - o.B;
    const snap = (p) => Math.round(p / tick) * tick;
    const ep = snap(o.B + cfg.idmEntry * L), sl = snap(o.A + cfg.idmBufTk * tick);
    const tp = snap(o.A - cfg.idmTp * L), boss = snap(o.B + 0.618 * L);
    const risk = sl - ep;
    if (!(risk > 0) || !(ep > tp)) return null;
    const rr = (ep - tp) / risk;
    let status = "waiting", fillI = -1, exitI = -1, r = null;
    // stop-side liquidity: an earlier high parked just above the stop
    let pool = null;
    for (let j = Math.max(0, o.bosI - 200); j < o.aI; j++) {
      const h = X[j].high;
      if (h >= sl && h - sl <= 0.5 * atr[o.aI] && (pool === null || h > pool)) pool = h;
    }
    for (let j = o.bosI + 1; j < n; j++) {
      const c = X[j];
      if (fillI < 0) {
        if (c.high >= ep) {
          fillI = j; status = "open";
          if (c.high >= sl) { status = "stopped"; exitI = j; r = -1; break; }
          continue; // no target on the fill bar: intrabar order is unknown
        }
        if (c.low <= tp) { status = "missed"; exitI = j; break; }
        if (j - o.bosI >= cfg.idmExpiry) { status = "expired"; exitI = j; break; }
      } else if (c.high >= sl) { status = "stopped"; exitI = j; r = -1; break; }
      else if (c.low <= tp) { status = "target"; exitI = j; r = rr; break; }
    }
    if (r !== null) r -= (ep > 0 ? ep : -ep) * (cfg.fee / 100) / risk;
    // confirmed only by a close beyond B that printed before the limit filled
    let confirmed = false;
    for (let j = o.bosI; j < (fillI < 0 ? n - 1 : fillI) && !confirmed; j++) confirmed = X[j].close < o.B;
    // nearest earlier swing low between the entry and the target = first obstacle
    let obstacle = null;
    for (const p of lows) {
      if (p.i + 2 > o.bosI || o.bosI - p.i > 200) continue; // swing must be confirmed by then
      // B and lows level with it are what the BOS breaks, so they do not count
      if (p.p < o.B - 0.1 * atr[o.aI] && p.p > tp && (obstacle === null || p.p > obstacle)) obstacle = p.p;
    }
    const obstacleR = obstacle === null ? null : (ep - obstacle) / risk;
    const sweepAtr = (o.A - o.idm) / atr[o.aI], sweepTicks = Math.round((o.A - o.idm) / tick);
    const feeR = Math.abs(ep) * (cfg.fee / 100) / risk; // round-trip cost as a share of the risk
    const thinBos = (o.B - X[o.bosI].close) / L; // how far the BOS candle closed past B, as a share of the leg
    // reclaim: the sweep candle itself closed back on the inner side of the IDM level
    const reclaim = X[o.aI].close < o.idm;
    const stopPct = risk / Math.abs(ep);
    return { ...o, reclaim, stopPct, feeR, thinBos, ep, sl, tp, boss, rr, pool, confirmed, status, fillI, exitI, r, obstacle, obstacleR, sweepAtr, sweepTicks };
  }

  // Returns every setup on X in real (unflipped) prices; dir -1 short, +1 long.
  function idmSetups(X, tick, cfg) {
    const n = X.length;
    if (n < 30 || !(tick > 0)) return [];
    const atr = new Array(n).fill(NaN);
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const pc = i ? X[i - 1].close : X[i].close;
      const tr = Math.max(X[i].high - X[i].low, Math.abs(X[i].high - pc), Math.abs(X[i].low - pc));
      if (i < 14) { acc += tr; if (i === 13) atr[i] = acc / 14; } else atr[i] = (atr[i - 1] * 13 + tr) / 14;
    }
    const out = [], ema = [];
    for (let i = 0; i < n; i++) ema[i] = i ? ema[i - 1] + (X[i].close - ema[i - 1]) * (2 / 201) : X[0].close;
    for (const d of [-1, 1]) {
      const Y = d < 0 ? X : X.map(idmFlip);
      const lows = tplPivots(Y, 2).lo;
      for (const o of idmScanShort(Y, atr, tick, cfg)) {
        const e = idmEvaluate(Y, atr, tick, o, lows, cfg);
        if (!e) continue;
        if (d > 0) for (const f of ["idm", "A", "B", "ep", "sl", "tp", "boss", "obstacle", "pool"]) if (e[f] !== null) e[f] = -e[f];
        e.dir = d;
        e.emaOk = e.bosI < 200 ? null : (X[e.bosI].close - ema[e.bosI]) * d > 0;
        out.push(e);
      }
    }
    return out.sort((a, b) => a.bosI - b.bosI);
  }

  // Flags lower the grade; they are the conditions that did worse in testing or are not yet confirmed.
  // Notes are shown but not scored: they made no clear difference on 4 years of BTC candles.
  // htfDir: 4H structure direction, 0 = unknown. env: { tfSec, maxFeeR }.
  function idmGrade(t, htfDir, hist, env) {
    const flags = [], notes = [], maxFee = env && env.maxFeeR > 0 ? env.maxFeeR : 0.1;
    if (!t.confirmed) flags.push("BOS is wick only, no close yet");
    if (t.feeR > maxFee) flags.push(`fees and spread cost ${t.feeR.toFixed(2)}R, the stop is too tight`);
    if (env && env.tfSec <= 900) flags.push("15m and lower showed no edge in testing");
    const al = env && env.align;
    if (idmWeak(al)) flags.push(`top-down: only ${al.with} of ${al.n} timeframes are with the trade`);
    else if (!(al && al.n >= 3) && t.emaOk === false) flags.push("price is on the wrong side of EMA200");
    if (al && al.d1 < 0) flags.push("the 1D trend (EMA200) is against it");
    if (al && al.w1 < 0) flags.push("the 1W trend (EMA200) is against it");
    if (htfDir !== t.dir) flags.push(htfDir ? "4H structure is against it" : "4H structure unknown");
    if (t.pool !== null) flags.push(`stop sits just under earlier ${t.dir < 0 ? "highs" : "lows"} at ${formatPrice(t.pool)}`);
    if (hist && hist.n >= 30 && hist.exp <= 0.1) flags.push(`this setup has no clear edge here (${hist.exp.toFixed(2)}R per trade)`);
    if (t.stopPct > 0.1) notes.push(`stop is ${(100 * t.stopPct).toFixed(0)}% from entry: size the position down`);
    if (t.reclaim === false) notes.push("the sweep candle closed beyond the IDM instead of back inside");
    if (t.sweepTicks <= 2) notes.push(`sweep is only ${t.sweepTicks} tick(s): a spread spike alone could make it`);
    if (t.confirmed && t.thinBos > 0 && t.thinBos < 0.05) notes.push("BOS close is thin");
    if (t.obstacleR !== null && t.obstacleR < 1) notes.push(`${t.dir < 0 ? "support" : "resistance"} at ${formatPrice(t.obstacle)}, ${t.obstacleR.toFixed(2)}R from entry`);
    const grade = !flags.length ? "A+" : flags.length === 1 ? "A" : flags.length === 2 ? "B" : "C";
    return { grade, flags, notes };
  }

  // Why a sweep setup is shown but never becomes the fixed plan ("" = it can).
  function idmBlock(t, tfSec, cfg, align) {
    if (cfg.idmSkipLow && tfSec <= 900) return "15m and lower are not locked";
    if (cfg.idmMaxFeeR > 0 && t.feeR > cfg.idmMaxFeeR) return `fees would cost ${t.feeR.toFixed(2)}R`;
    if (cfg.idmNeedTrend && !align) return "higher-timeframe data not loaded yet";
    if (cfg.idmNeedTrend && idmWeak(align)) return `only ${align.with} of ${align.n} timeframes are with the trade`;
    return "";
  }
  // Top-down read: which side of its EMA200 each timeframe closed on, using only candles
  // finished by `at`. d = 0 when there are not 200 candles to judge. frames: [name, candles, seconds].
  function idmTopDown(frames, at) {
    return frames.map(([name, C, sec]) => {
      let e = 0, n = 0, close = 0;
      for (const c of C || []) {
        if (c.time + sec > at) break;
        close = c.close; e = n ? e + (close - e) * (2 / 201) : close; n++;
      }
      return { name, d: n < 200 ? 0 : close > e ? 1 : -1 };
    });
  }

  // How many of the tested timeframes (1W to 15m; 5m is shown only) sit with the trade.
  function idmAlign(top, dir) {
    const known = top.filter((x) => x.d && x.name !== "5m");
    const side = (name) => { const x = known.find((v) => v.name === name); return x ? x.d * dir : 0; };
    return { with: known.filter((x) => x.d === dir).length, n: known.length, d1: side("1D"), w1: side("1W"),
      text: top.map((x) => `${x.name} ${x.d > 0 ? "up" : x.d < 0 ? "down" : "n/a"}`).join(" · ") };
  }
  const idmWeak = (a) => !!a && a.n >= 3 && a.with / a.n < 0.7;

  // Confirmed swing levels of the higher timeframes standing between entry and target, nearest first.
  function idmPath(frames, at, t) {
    const out = [], risk = Math.abs(t.ep - t.sl);
    for (const [name, C, sec] of frames) {
      const X = (C || []).filter((c) => c.time + sec <= at).slice(-360);
      if (X.length < 5) continue;
      const P = tplPivots(X, 2);
      let best = null;
      for (const p of t.dir < 0 ? P.lo : P.hi) {
        if (p.i + 2 >= X.length || (p.p - t.ep) * t.dir <= 0 || (t.tp - p.p) * t.dir <= 0) continue;
        if (best === null || (p.p - best) * t.dir < 0) best = p.p;
      }
      if (best !== null) out.push({ name, p: best, r: Math.abs(best - t.ep) / risk });
    }
    return out.sort((a, b) => a.r - b.r);
  }
  // [end of IDM engine]

  // [start of plan lock]
  // One fixed plan per coin. Levels never change after locking; the plan is released only when
  // price hits the stop or the final target (or reaches TP1 before the entry ever filled).
  const planId = (p) => [p.source, p.dir, p.ep, p.sl].join("|");

  // Advances a locked plan over the candles. Returns null while live, else the reason it ended.
  function planStep(L, C, tfSec, be) {
    const d = L.dir;
    if (!C.length) return null;
    if (C[0].time > L.seen + tfSec) L.gap = true; // candles do not reach back: an SL / TP may be unseen
    L.seen = Math.max(L.seen, C[C.length - 1].time);
    for (const c of C) {
      // skip only candles that ended before the lock or the fill: a higher-timeframe candle holding the fill still counts
      if (c.time + tfSec <= L.at || (L.filled && c.time + tfSec <= L.fillT)) continue;
      const after = c.time >= L.at; // the bar already forming at lock time counts by its latest price only
      let hi = after ? c.high : c.close, lo = after ? c.low : c.close;
      const K = L.lockBar; // a new extreme on the lock bar must have printed after the lock
      if (!after && K && K.t === c.time && K.tf === tfSec) { if (c.high > K.hi) hi = c.high; if (c.low < K.lo) lo = c.low; }
      const bad = d > 0 ? lo : hi, good = d > 0 ? hi : lo;
      if (!L.filled) {
        if ((bad - L.ep) * d <= 0) {
          L.filled = true; L.fillT = c.time; L.fillSec = tfSec;
          if ((bad - L.sl) * d <= 0) return "SL";
        } else if ((good - L.tp[0]) * d >= 0) return "missed (TP1 reached before entry)";
        continue; // no target on the fill bar: intrabar order is unknown
      }
      const atBe = be && L.hits[0] && L.tp.length > 1;
      const px = atBe && c.time <= L.tp1T ? c.close : bad;
      if ((px - (atBe ? L.ep : L.sl)) * d <= 0) return atBe ? "breakeven after TP1" : "SL";
      // a target wick counts only after the fill candle has ended (in whatever timeframe it was seen)
      const fillEnd = L.fillT + (L.fillSec || tfSec);
      const fav = c.time >= fillEnd ? good : c.time + tfSec >= fillEnd ? c.close : null;
      L.tp.forEach((p, q) => { if (fav !== null && (fav - p) * d >= 0) { if (q === 0 && !L.hits[0]) L.tp1T = c.time; L.hits[q] = true; } });
      if (L.hits[L.tp.length - 1]) return "TP";
    }
    return null;
  }

  // Keeps, releases or creates the lock. cands are in priority order: real signals first, WATCH last.
  function planUpdate(rec, cands, C, tfSec, be, nowSec) {
    let L = rec.plan;
    if (L) {
      const end = planStep(L, C, tfSec, be);
      if (end) {
        rec.done = [...(rec.done || []), planId(L)].slice(-30);
        rec.last = { dir: L.dir, ep: L.ep, result: end, at: nowSec };
        L = rec.plan = null;
      }
    }
    // a WATCH preview that has not filled gives way to a real signal; nothing else is ever replaced
    if (L && (L.source !== "WATCH" || L.filled)) return rec;
    const px = C[C.length - 1].close;
    for (const p of cands) {
      if (L && p.source === "WATCH") break;
      if (!Array.isArray(p.tp) || p.tp.length === 0) continue;
      let geomOk = (p.ep - p.sl) * p.dir > 0 && (p.tp[0] - p.ep) * p.dir > 0;
      for (let q = 1; q < p.tp.length && geomOk; q++) if ((p.tp[q] - p.tp[q - 1]) * p.dir <= 0) geomOk = false;
      const stopOk = (px - p.sl) * p.dir > 0;
      const tpOk = (p.tp[p.filled ? p.tp.length - 1 : 0] - px) * p.dir > 0;
      if (!geomOk || !stopOk || !tpOk || (rec.done || []).includes(planId(p))) continue;
      rec.plan = { ...p, tp: [...p.tp], hits: p.hits ? [...p.hits] : p.tp.map(() => false), filled: !!p.filled,
        fillT: p.fillT || 0, fillSec: p.fillSec || tfSec, late: !!p.filled, tp1T: p.tp1T || 0, at: nowSec, seen: C[C.length - 1].time, gap: false,
        lockBar: { t: C[C.length - 1].time, tf: tfSec, hi: C[C.length - 1].high, lo: C[C.length - 1].low },
        reentry: !!(rec.last && rec.last.result === "SL" && rec.last.dir === p.dir && nowSec - rec.last.at <= 21600) };
      break;
    }
    return rec;
  }
  // [end of plan lock]

  const LOCK_KEY = "mexc_locked_plan_v1";
  let lockStore = null;
  function lockLoad() {
    if (lockStore) return lockStore;
    try { lockStore = JSON.parse(localStorage.getItem(LOCK_KEY) || "{}") || {}; } catch (_) { lockStore = {}; }
    return lockStore;
  }
  function lockSave() { try { localStorage.setItem(LOCK_KEY, JSON.stringify(lockStore || {})); } catch (_) { /* storage unavailable */ } }
  function lockClearAll() { lockStore = {}; lockSave(); }

  // Feeds the live engines into the lock and returns this coin's record.
  function planLockRefresh(P, lastT) {
    const store = lockLoad(), sym = state.symbol, rec = store[sym] || {};
    const C = state.candles, n = C.length, cfg = state.tplCfg, tf = INTERVAL_SECONDS[state.interval] || 900;
    const now = Math.floor(Date.now() / 1000);
    // never lock or update from cached, mismatched or half-loaded data
    if (state.dataKey !== `${sym}:${state.interval}` || !n || now - C[n - 1].time > 2 * tf || (cfg.htf && !tplMtf())) return rec;
    const tfName = TF_LABELS[state.interval];
    const ctxTxt = [["4H", P.struct4], ["1D", P.struct]].filter((x) => x[1]).map(([nm, sn]) => `${nm} ${sn.dir > 0 ? "up" : "down"}`).join(" · ");
    const cands = [];
    const idm = cfg.idm && state._idm && state._idmKey.startsWith(`${sym}|${state.interval}|`) ? state._idm : null;
    const t = idm ? idm.list.filter((x) => x.status === "waiting" || x.status === "open").pop() : null;
    if (t && !idmBlock(t, idm.tfSec, cfg, idm.align)) {
      cands.push({ source: "SWEEP", tfName: idm.tfName, dir: t.dir, ep: t.ep, sl: t.sl, tp: [t.tp], filled: t.status === "open",
        fillT: t.fillI >= 0 ? idm.X[t.fillI].time : 0, fillSec: idm.tfSec, grade: idmGrade(t, P.struct4 ? P.struct4.dir : 0, idm.hist, { tfSec: idm.tfSec, maxFeeR: cfg.idmMaxFeeR, align: idm.align }).grade,
        ctx: [ctxTxt, idm.align ? `${idm.align.with}/${idm.align.n} timeframes with` : "", idm.path && idm.path.length ? `${idm.path[0].name} level at ${idm.path[0].r.toFixed(2)}R` : ""].filter(Boolean).join(" · ") });
    }
    if (lastT && lastT.open) {
      cands.push({ source: "ICT", tfName, dir: lastT.dir, ep: lastT.ep, sl: lastT.sl, tp: lastT.tp, filled: !lastT.pending,
        fillT: lastT.pending ? 0 : C[lastT.i].time, hits: lastT.hits, tp1T: lastT.hits[0] ? C[n - 1].time : 0, ctx: ctxTxt });
    } else {
      const W = tplWatchPlan(P);
      if (W) cands.push({ source: "WATCH", tfName, dir: W.dir, ep: W.ep, sl: W.sl, tp: W.tp, ctx: ctxTxt });
    }
    const macroBlock = cfg.macroGate ? tplMacroBlackout(now) : "";
    rec.macroBlock = macroBlock;
    const lockCands = macroBlock ? [] : cands; // do not lock fresh setups during FOMC/CPI/NFP/PCE or urgent news blackout
    const before = JSON.stringify(rec);
    planUpdate(rec, lockCands, C, tf, cfg.be, now);
    if (JSON.stringify(rec) !== before) { store[sym] = rec; lockSave(); }
    return rec;
  }

  function drawLockedPlan(ctx, g, py, s, rec) {
    const L = rec.plan, rows = [];
    if (rec.last) rows.push(`Previous plan: ${rec.last.dir > 0 ? "LONG" : "SHORT"} ${formatPrice(rec.last.ep)} ended at ${rec.last.result}`);
    if (!L) { rows.unshift(rec.macroBlock ? `FIXED PLAN: PAUSED (${rec.macroBlock})` : "FIXED PLAN: waiting for a new setup"); return rows; }
    const cfg = state.tplCfg, x0 = Math.max(g.left, Math.min(timeToX(L.at, g), g.right - (g.right - g.left) * 0.3)), x1 = g.right;
    const names = L.tp.length > 1 ? L.tp.map((_, q) => `TP${q + 1}`) : ["TP"];
    ctx.save();
    ctx.font = `bold ${Math.round(8.5 * s)}px system-ui, sans-serif`;
    ctx.textAlign = "right"; ctx.textBaseline = "bottom";
    const levels = [["Entry", L.ep, cfg.colEntry, []], ["SL", L.sl, cfg.colSl, []], ...L.tp.map((p, q) => [names[q], p, cfg.colTp, L.hits[q] ? [] : [6, 4]])];
    for (const [nm, p, col, dash] of levels) {
      const y = py(p), [r, gr, b] = hexToRgb(col), halo = 0.299 * r + 0.587 * gr + 0.114 * b < 0.5 ? "#ffffff" : "#000000";
      ctx.strokeStyle = halo; ctx.lineWidth = 3; ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.setLineDash(dash.map((v) => v * s));
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      const text = `${nm} ${formatPrice(p)}`, w = ctx.measureText(text).width;
      ctx.setLineDash([]); ctx.fillStyle = halo; ctx.fillRect(x1 - w - 6, y - 12 * s, w + 4, 11 * s);
      ctx.fillStyle = col; ctx.fillText(text, x1 - 4, y - 1);
    }
    ctx.restore();
    const risk = Math.abs(L.ep - L.sl);
    const name = L.source === "WATCH" ? "WATCH (preview, not a signal)" : `${L.source}${L.grade ? ` [${L.grade}]` : ""}`;
    rows.unshift(
      `FIXED PLAN: ${L.dir > 0 ? "LONG" : "SHORT"} ${name} ${L.tfName} · ${L.filled ? (L.hits[0] ? "TP1 hit, running" : "filled") : "limit waiting"}`,
      `E ${formatPrice(L.ep)} · SL ${formatPrice(L.sl)} · R:R ${(Math.abs(L.tp[0] - L.ep) / risk).toFixed(2)} · set ${formatUtc8Full(L.at)}`,
      `At lock: ${L.ctx || "no higher-timeframe read"}${cfg.be && L.tp.length > 1 ? " · stop moves to entry after TP1" : ""}`);
    if (L.late) rows.push("! Entry had already traded when this plan was set: do not chase it");
    if (L.reentry) rows.push("! Same direction within 6h of a stop-out: your trader reports 9% win (not reproduced on BTC)");
    if (L.gap) rows.push("! Chart does not reach back to the last check: verify SL / TP on a higher timeframe");
    const liqChk = tplCheckLiqBeforeSl(L.ep, L.sl, L.dir);
    if (liqChk && liqChk.liqFirst) rows.push(`! LIQUIDATION (${formatPrice(liqChk.liq)} @${liqChk.lev}x) IS BEFORE SL — lower leverage`);
    return rows;
  }

  // Candle sets for the top-down read; the chart's own candles replace the cached copy of its timeframe.
  function idmFrames() {
    const T = state.tplStruct && state.tplStruct.sym === state.symbol ? state.tplStruct : null;
    if (!T) return null;
    const pick = (iv, f) => (state.interval === iv ? state.candles : T[f] || []);
    const h1 = pick("Min60", "h1"), m15 = pick("Min15", "m15");
    return [["1W", pick("Week1", "w1"), 604800], ["1D", pick("Day1", "d1"), 86400], ["4H", pick("Hour4", "h4"), 14400],
      ["2H", idmAggregate(h1, 7200), 7200], ["1H", h1, 3600], ["30m", idmAggregate(m15, 1800), 1800], ["15m", m15, 900], ["5m", pick("Min5", "m5"), 300]];
  }

  function drawIdmSetup(ctx, g, py, s, htfDir, locked) {
    const C = state.candles, cfg = state.tplCfg;
    if (!cfg.idm || C.length < 30) return [];
    const agg = cfg.idm2h && state.interval === "Min60" ? 7200 : cfg.idm30m && state.interval === "Min15" ? 1800 : 0;
    const tfName = agg === 7200 ? "2H" : agg === 1800 ? "30m" : TF_LABELS[state.interval];
    const tfSec = agg || INTERVAL_SECONDS[state.interval] || 900;
    const last = C[C.length - 1];
    const key = [state.symbol, state.interval, C.length, last.time, last.high, last.low, last.close, JSON.stringify(cfg)].join("|");
    if (state._idmKey !== key) {
      const X = agg ? idmAggregate(C, agg) : C;
      state._idmKey = key;
      state._idm = { X, tfName, tfSec, list: idmSetups(X, tplTick(C), cfg) };
    }
    const { X, list } = state._idm;
    const done = list.filter((t) => t.r !== null);
    const total = done.reduce((a, t) => a + t.r, 0), wins = done.filter((t) => t.r > 0).length;
    const stat = `history ${done.length} trades, ${done.length ? Math.round((wins / done.length) * 100) : 0}% win, ${total >= 0 ? "+" : ""}${total.toFixed(1)}R${done.length < 30 ? " (low sample)" : ""}`;
    state._idm.hist = { n: done.length, exp: done.length ? total / done.length : 0 };
    // top-down and path for the newest live setup, judged at the close of its signal candle
    const live = list.filter((x) => x.status === "waiting" || x.status === "open").pop();
    state._idm.align = null; state._idm.path = [];
    const Tc = state.tplStruct;
    if (live && Tc && Tc.sym === state.symbol) {
      const at = X[live.bosI].time + state._idm.tfSec, aKey = [state._idmKey, Tc.at, at].join("|");
      if (state._idmTopKey !== aKey) {
        const F = idmFrames();
        state._idmTopKey = aKey;
        state._idmTop = { align: idmAlign(idmTopDown(F, at), live.dir), path: idmPath(F.slice(0, 3), at, live) };
      }
      Object.assign(state._idm, state._idmTop);
    }
    const t = list.filter((x) => x.status === "waiting" || x.status === "open").pop();
    if (!t) {
      if (locked && !cfg.idmCloseOnly) return [`Sweep ${tfName}: ${stat}`];
      const w = cfg.idmCloseOnly ? idmSetups(X, tplTick(C), { ...cfg, idmCloseOnly: false }).filter((x) => x.status === "waiting" && !x.confirmed).pop() : null;
      return [w ? `Sweep ${tfName}: ${w.dir > 0 ? "LONG" : "SHORT"} forming, wait for a close beyond ${formatPrice(w.B)} · ${stat}` : `Sweep ${tfName}: no live setup · ${stat}`];
    }
    const { align, path } = state._idm;
    const { grade, flags, notes } = idmGrade(t, htfDir, state._idm.hist, { tfSec, maxFeeR: cfg.idmMaxFeeR, align });
    const block = idmBlock(t, tfSec, cfg, align);
    const info = [
      ...(align ? [`Top-down (EMA200): ${align.text} (${align.with} of ${align.n} with)`] : []),
      ...(path.length ? [`Path to TP: ${path.map((q) => `${q.name} ${formatPrice(q.p)} at ${q.r.toFixed(2)}R`).join(" · ")}`] : []),
      ...(block ? [`NOT LOCKED: ${block}`] : []),
      ...flags.map((f) => `! ${f}`),
      ...notes.map((f) => `· ${f}`),
    ];
    const head = `[${grade}] SWEEP ${t.dir > 0 ? "LONG" : "SHORT"} ${tfName}`;
    const levels = `E ${formatPrice(t.ep)} · SL ${formatPrice(t.sl)} · TP ${formatPrice(t.tp)} · R:R ${t.rr.toFixed(2)}`;
    // the fixed plan draws its own lines; here the newest setup is only described
    if (locked) return [`Sweep ${tfName}: ${stat}`, `Newest setup ${head} · ${levels}`, ...info];
    const x0 = Math.max(g.left, timeToX(X[t.idmI].time, g)), x1 = g.right;
    const fs = Math.round(8.5 * s);
    ctx.save();
    ctx.font = `${fs}px system-ui, sans-serif`;
    ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.lineWidth = 1;
    for (const [nm, p, col, dash] of [["IDM", t.idm, "#ff9800", [5, 3]], ["A", t.A, "#ef5350", [2, 3]], ["BOS B", t.B, "#787b86", []],
      ["Sweep Entry", t.ep, "#00acc1", [6, 3]], ["Sweep SL", t.sl, "#ef5350", [6, 3]], ["Sweep TP", t.tp, "#26a69a", [6, 3]], ["BigBoss", t.boss, "#c0a000", [3, 3]]]) {
      const y = py(p);
      ctx.strokeStyle = col; ctx.setLineDash(dash.map((v) => v * s));
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      ctx.fillStyle = col; ctx.fillText(`${nm} ${formatPrice(p)}`, x0 + 3, y - 1);
    }
    ctx.restore();
    return [`${head} · ${t.status === "open" ? "filled" : "limit waiting"} · ${stat}`, levels, ...info];
  }

  const TPL_NAME = "Template v1";
  function renderTemplateTab() {
    const body = document.getElementById("ind-tab-tpl-body");
    if (!body) return;
    body.innerHTML = "";
    const note = document.createElement("div");
    note.className = "section-title";
    note.style.marginBottom = "6px";
    note.textContent = "Unified plan: 1D structure + EMA 20/50/100/200 gates, 100-point confluence score, 4H parent POI, scored FVG / IFVG / OB / supply-demand entry, walk-forward model selector. Run it on 4H or lower. Tap Edit for settings.";
    body.appendChild(note);
    const grid = document.createElement("div");
    grid.className = "ind-grid";
    const tile = document.createElement("div");
    tile.className = `ind-tile${state.tpl.plan ? " active" : ""}`;
    const main = document.createElement("button");
    main.className = "ind-tile-main";
    main.textContent = TPL_NAME;
    main.addEventListener("click", () => {
      state.tpl.plan = !state.tpl.plan;
      if (state.tpl.plan && (state.tpl.pd || state.tpl.pw)) refreshHtfLevels();
      if (state.tpl.plan) refreshTplStruct();
      renderIndicatorModal(); scheduleSavePrefs(); requestDraw();
    });
    const edit = document.createElement("button");
    edit.className = "ind-tile-edit";
    edit.textContent = "Edit";
    edit.addEventListener("click", (e) => { e.stopPropagation(); openTemplateSettings(); });
    tile.append(main, edit);
    grid.appendChild(tile);
    body.appendChild(grid);
  }

  const TPL_NUM_FIELDS = [["pivLb", "Swing lookback, bars each side (1D / 4H / exec)", 1, 10], ["minScore", "Min confluence score (0-100)", 0, 100], ["minSetup", "Min setup points: PO3 sweep + parent POI + POI quality (of 50)", 0, 50], ["minZone", "Min POI zone quality (0-100)", 0, 100], ["minRR", "Min R:R to TP1", 0, 10], ["compr", "EMA ribbon compression (ATR)", 0, 10], ["fee", "Round-trip fee + spread (%)", 0, 5], ["entry", "Entry when there is no POI (retracement of A-B)", 0.236, 0.786], ["entryMax", "Deepest POI entry (retracement of A-B)", 0.5, 0.95], ["slBuf", "Stop buffer beyond POI / sweep (ATR x)", 0, 5], ["maxSlAtr", "Max SL distance (exec ATR x)", 0.5, 5.0], ["maxRiskPctOfLeg", "Max SL vs Leg Span (ratio)", 0.1, 0.4], ["fibTp1", "TP1 extension (TP2 is 2.0)", 1, 1.99], ["fibTp3", "TP3 extension", 2.01, 10], ["expiry", "Limit valid (bars)", 1, 50], ["idmEntry", "Sweep setup: entry fib", 0.236, 0.786], ["idmTp", "Sweep setup: TP extension from A", 1.272, 4], ["idmBufTk", "Sweep setup: stop ticks beyond A", 0, 50], ["idmMinLeg", "Sweep setup: min A-B leg (ATR x)", 0, 10], ["idmLb", "Sweep setup: IDM swing lookback", 1, 5], ["idmExpiry", "Sweep setup: limit valid (bars)", 1, 50], ["idmMaxFeeR", "Sweep setup: do not lock if fees exceed this many R (0 = off)", 0, 1]];
  const TPL_COLOR_FIELDS = [["colEntry", "Entry line and price colour"], ["colSl", "Stop loss line and price colour"], ["colTp", "Take profit line and price colour"]];
  const TPL_BOOL_FIELDS = [["lock", "Fixed plan: levels stay until SL or TP is hit (turn off and on again to reset)"], ["regimeGate", "Regime coherence gate: CUSUM volatility-shock veto + Hurst/entropy filter"], ["liqAware", "Liquidity-aware SL/TP: adaptive ATR buffer, liq-cluster/round-number shield, EQH/PDH/PWH TP snap"], ["macroGate", "Macro blackout gate: block new locks during FOMC/CPI/NFP/PCE & urgent news windows"], ["idm", "IDM sweep + BOS setup scanner (graded)"], ["idm2h", "Sweep scanner: build 2H candles when the chart is on 1H"], ["idm30m", "Sweep scanner: build 30m candles when the chart is on 15m"], ["idmSkipLow", "Sweep setup: never lock 15m or lower"], ["idmNeedTrend", "Sweep setup: lock only when most timeframes agree (EMA200)"], ["idmCloseOnly", "Sweep setup: BOS needs a candle close (off = wick counts)"], ["htf", "Unified plan: 1D structure + EMA gates, scored confluence, walk-forward models"], ["swingLeg", "A-B leg from the 4H structure (off = execution leg)"], ["pdGate", "POI must be in discount (long) / premium (short) of BOTH the 1D and 4H range"], ["bounce", "No POI in discount / premium: use the 4H bounce zone (lowest / highest recent 4H candle)"], ["pdWeekly", "Premium / discount gate also uses the 1W range"], ["h4Hard", "Hard filter: 4H EMA stack must align"], ["be", "Move SL to breakeven after TP1"], ["panel", "Show score / model dashboard"], ["sweep", "Legacy only: require PO3 sweep (1h and below)"], ["ema", "Legacy only: EMA 20/50/100 stack"], ["kzGate", "Legacy only: London / NY kill zone"]];
  function openTemplateSettings() {
    settingsTarget = { tpl: true };
    document.getElementById("ind-set-title").textContent = `${TPL_NAME} Settings`;
    const body = document.getElementById("ind-set-body");
    body.innerHTML = "";
    const cfg = state.tplCfg;
    const head = (t) => { const d = document.createElement("div"); d.className = "muted-lbl"; d.textContent = t; body.appendChild(d); };
    const boolRow = (label, checked, attr, name) => {
      const row = document.createElement("div"); row.className = "param-row";
      const l = document.createElement("span"); l.textContent = label;
      const i = document.createElement("input"); i.type = "checkbox"; i.checked = !!checked; i.dataset[attr] = name;
      row.append(l, i); body.appendChild(row);
    };
    head("Setup and filters");
    for (const [k, label] of TPL_BOOL_FIELDS) boolRow(label, cfg[k], "tcfg", k);
    head("Colours");
    for (const [k, label] of TPL_COLOR_FIELDS) {
      const row = document.createElement("div"); row.className = "param-row";
      const l = document.createElement("span"); l.textContent = label;
      const i = document.createElement("input"); i.type = "color"; i.value = cfg[k]; i.dataset.tcol = k;
      row.append(l, i); body.appendChild(row);
    }
    head("Entry, stop loss and take profit");
    for (const [k, label, lo, hi] of TPL_NUM_FIELDS) {
      const row = document.createElement("div"); row.className = "param-row";
      const l = document.createElement("span"); l.textContent = label;
      const i = document.createElement("input"); i.type = "number"; i.step = "0.001"; i.min = lo; i.max = hi; i.value = cfg[k]; i.dataset.tnum = k;
      row.append(l, i); body.appendChild(row);
    }
    const hr = document.createElement("div"); hr.className = "param-row";
    const hl = document.createElement("span"); hl.textContent = "Trades shown";
    const sel = document.createElement("select"); sel.dataset.thist = "1";
    for (const [v, t] of [[1, "Latest only"], [5, "Last 5"], [20, "Last 20"], [0, "All"]]) {
      const o = document.createElement("option"); o.value = v; o.textContent = t; if (cfg.hist === v) o.selected = true; sel.appendChild(o);
    }
    hr.append(hl, sel); body.appendChild(hr);
    head("Chart layers");
    for (const [gt, items] of TPL_GROUPS) for (const [k, label] of items) boolRow(`${gt}: ${label}`, state.tpl[k], "tlayer", k);
    document.getElementById("ind-settings-modal").classList.remove("hidden");
  }
  function tplSettingsReset() {
    const d = { sweep: true, ema: true, kzGate: false, htf: true, pivLb: 2, swingLeg: true, pdGate: true, bounce: true, pdWeekly: false, h4Hard: false, be: true, panel: true, compr: 1, minScore: 50, minSetup: 15, minZone: 40, minRR: 1, fee: 0.08, rev: 5, entry: 0.382, entryMax: 0.79, slBuf: 0.2, maxSlAtr: 1.8, maxRiskPctOfLeg: 0.28, colEntry: "#000000", colSl: "#000000", colTp: "#000000", fibTp1: 1.272, fibTp3: 2.618, expiry: 12, hist: 5, idm: true, idm2h: true, idmLb: 2, idmEntry: 0.382, idmTp: 2.382, idmBufTk: 1, idmMinLeg: 1.5, idmExpiry: 12, idmCloseOnly: true, lock: true, idm30m: true, idmSkipLow: true, idmMaxFeeR: 0.1, idmNeedTrend: true, regimeGate: true, liqAware: true, macroGate: true };
    document.querySelectorAll("#ind-set-body input[data-tcfg]").forEach((i) => { i.checked = d[i.dataset.tcfg]; });
    document.querySelectorAll("#ind-set-body input[data-tnum]").forEach((i) => { i.value = d[i.dataset.tnum]; });
    document.querySelectorAll("#ind-set-body input[data-tcol]").forEach((i) => { i.value = d[i.dataset.tcol]; });
    const h = document.querySelector("#ind-set-body select[data-thist]"); if (h) h.value = String(d.hist);
    document.querySelectorAll("#ind-set-body input[data-tlayer]").forEach((i) => { i.checked = false; });
  }
  function tplSettingsApply() {
    const cfg = state.tplCfg;
    document.querySelectorAll("#ind-set-body input[data-tcfg]").forEach((i) => { cfg[i.dataset.tcfg] = i.checked; });
    for (const [k, , lo, hi] of TPL_NUM_FIELDS) {
      const i = document.querySelector(`#ind-set-body input[data-tnum="${k}"]`);
      const v = parseFloat(i ? i.value : NaN);
      if (Number.isFinite(v)) cfg[k] = clamp(v, lo, hi);
    }
    document.querySelectorAll("#ind-set-body input[data-tcol]").forEach((i) => { cfg[i.dataset.tcol] = i.value; });
    const h = document.querySelector("#ind-set-body select[data-thist]");
    if (h) cfg.hist = parseInt(h.value, 10) || 0;
    document.querySelectorAll("#ind-set-body input[data-tlayer]").forEach((i) => { state.tpl[i.dataset.tlayer] = i.checked; });
    if (!cfg.lock) lockClearAll();
    state.tpl.plan = true;
    if (state.tpl.pd || state.tpl.pw) refreshHtfLevels();
    refreshTplStruct();
  }

  function renderIndicatorModal() {
    const stdBody = document.getElementById("ind-tab-std-body"), tplBody = document.getElementById("ind-tab-tpl-body");
    if (stdBody && tplBody) {
      stdBody.classList.toggle("hidden", state.indTab !== "std");
      tplBody.classList.toggle("hidden", state.indTab !== "tpl");
      document.getElementById("ind-tab-std").classList.toggle("active", state.indTab === "std");
      document.getElementById("ind-tab-tpl").classList.toggle("active", state.indTab === "tpl");
      if (state.indTab === "tpl") renderTemplateTab();
    }
    const oGrid = document.getElementById("overlay-grid");
    oGrid.innerHTML = "";
    for (const [key, kind] of OVERLAYS) {
      const active = state.activeOverlays.has(key);
      const tile = document.createElement("div");
      tile.className = `ind-tile${active ? " active" : ""}`;
      const mainBtn = document.createElement("button");
      mainBtn.className = "ind-tile-main";
      mainBtn.textContent = overlayLabel(key, state.params[key]);
      mainBtn.addEventListener("click", () => {
        if (state.activeOverlays.has(key)) {
          state.activeOverlays.delete(key);
          delete state.indData[key];
        } else {
          state.activeOverlays.add(key);
          refreshIndicators();
        }
        renderIndicatorModal();
        scheduleSavePrefs();
        requestDraw();
      });
      tile.appendChild(mainBtn);
      if (OVERLAY_SPECS[kind]?.length > 0 || !NO_COLOR_KINDS.has(kind)) {
        const editBtn = document.createElement("button");
        editBtn.className = "ind-tile-edit";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openIndicatorSettings(true, key);
        });
        tile.appendChild(editBtn);
      }
      oGrid.appendChild(tile);
    }

    const tGrid = document.getElementById("tool-grid");
    if (tGrid) {
      tGrid.innerHTML = "";
      const items = [
        ["asia", "Asia session"], ["london", "London session"], ["ny", "New York session"], ["oisig", "OI signals"],
        ["sens", `Signal sensitivity: ${SIG_SENS[state.oiSigSens].label}`],
      ];
      for (const [id, label] of items) {
        const active = id === "oisig" ? state.oiSignals : id === "sens" ? false : state.sessions[id];
        const tile = document.createElement("div");
        tile.className = `ind-tile${active ? " active" : ""}`;
        const btn = document.createElement("button");
        btn.className = "ind-tile-main";
        btn.textContent = label;
        btn.addEventListener("click", () => {
          if (id === "sens") {
            const order = ["low", "normal", "high"];
            state.oiSigSens = order[(order.indexOf(state.oiSigSens) + 1) % order.length];
          } else if (id === "oisig") {
            state.oiSignals = !state.oiSignals;
            if (state.oiSignals) refreshOiSignalData();
          } else {
            state.sessions[id] = !state.sessions[id];
          }
          renderIndicatorModal();
          scheduleSavePrefs();
          requestDraw();
        });
        tile.appendChild(btn);
        tGrid.appendChild(tile);
      }
    }

    const pGrid = document.getElementById("pane-grid");
    pGrid.innerHTML = "";
    const full = state.panes.length >= MAX_PANES;
    pGrid.previousElementSibling.textContent =
      `Lower panes (${state.panes.length}/${MAX_PANES})` +
      (full ? "   remove one to add another" : "   tap to add or remove");
    for (const key of PANE_ORDER) {
      const active = key === "off" ? state.panes.length === 0 : state.panes.includes(key);
      const tile = document.createElement("div");
      tile.className = `ind-tile${active ? " active" : ""}`;
      const mainBtn = document.createElement("button");
      mainBtn.className = "ind-tile-main";
      mainBtn.textContent = paneLabel(key, state.params[key]);
      if (full && !active && key !== "off") {
        mainBtn.disabled = true;
        tile.style.opacity = "0.4";
      }
      mainBtn.addEventListener("click", () => {
        if (key === "off") {
          state.panes = [];
          state.paneData = {};
        } else if (state.panes.includes(key)) {
          state.panes = state.panes.filter((k) => k !== key);
          delete state.paneData[key];
        } else if (state.panes.length < MAX_PANES) {
          state.panes.push(key);
          if (key !== "volume") refreshIndicators();
        }
        renderIndicatorModal();
        scheduleSavePrefs();
        requestDraw();
      });
      tile.appendChild(mainBtn);
      if (key !== "off" && key !== "volume" && (PANE_DEFS[key]?.params?.length || 0) > 0) {
        const editBtn = document.createElement("button");
        editBtn.className = "ind-tile-edit";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openIndicatorSettings(false, key);
        });
        tile.appendChild(editBtn);
      }
      pGrid.appendChild(tile);
    }
  }

  for (const [id, tab] of [["ind-tab-std", "std"], ["ind-tab-tpl", "tpl"]]) {
    const b = document.getElementById(id);
    if (b) b.addEventListener("click", () => { state.indTab = tab; renderIndicatorModal(); });
  }

  document.getElementById("ind-btn").addEventListener("click", () => {
    closeAllPopups("ind-modal");
    renderIndicatorModal();
    document.getElementById("ind-modal").classList.remove("hidden");
  });

  const drawBtn = document.getElementById("draw-btn");
  function refreshDrawBtn() {
    drawBtn.className = state.activeDrawTool ? "btn-primary" : "btn-panel";
  }

  function renderDrawingModal() {
    const list = getDrawings();
    const actLbl = state.activeDrawTool ? DRAWING_TOOL_MAP[state.activeDrawTool]?.label : "None";
    document.getElementById("draw-status-lbl").textContent = `Active Tool: ${actLbl} | Drawings: ${list.length}`;
    const catBox = document.getElementById("draw-categories");
    catBox.innerHTML = "";

    for (const cat of DRAWING_CATEGORIES) {
      const title = document.createElement("div");
      title.className = "section-title";
      title.textContent = cat;
      const grid = document.createElement("div");
      grid.className = "draw-grid";

      for (const [toolKey, label, tCat] of DRAWING_TOOLS) {
        if (tCat !== cat) continue;
        const b = document.createElement("button");
        b.className = `draw-card-btn${state.activeDrawTool === toolKey ? " active" : ""}`;
        b.textContent = label;
        b.addEventListener("click", () => {
          state.activeDrawTool = toolKey;
          state.draftPoints = [];
          state.draftPreviewPoint = null;
          state.selectedDrawingIdx = null;
          const g = getGeometry();
          state.drawCursorPos = [g.left + g.width * 0.5, g.priceTop + g.priceHeight * 0.5];
          updateDrawingQuickBar();
          refreshDrawBtn();
          document.getElementById("draw-modal").classList.add("hidden");
          requestDraw();
        });
        grid.appendChild(b);
      }
      catBox.append(title, grid);
    }
  }

  drawBtn.addEventListener("click", () => {
    closeAllPopups("draw-modal");
    renderDrawingModal();
    document.getElementById("draw-modal").classList.remove("hidden");
  });

  document.getElementById("draw-cancel-tool").addEventListener("click", () => {
    state.activeDrawTool = null;
    state.draftPoints = [];
    state.draftPreviewPoint = null;
    state.drawCursorPos = null;
    refreshDrawBtn();
    renderDrawingModal();
    requestDraw();
  });

  document.getElementById("draw-clear-all").addEventListener("click", () => {
    symbolState.setDrawings([], state.symbol);
    state.drawingsBySymbol[state.symbol] = [];
    state.selectedDrawingIdx = null;
    state.draftPoints = [];
    state.draftPreviewPoint = null;
    state.drawCursorPos = null;
    updateDrawingQuickBar();
    savePrefs();
    renderDrawingModal();
    requestDraw();
  });

  // A tap on a drawing under the quick bar must not also press one of its buttons
  let quickBarShownAt = -Infinity;
  document.getElementById("draw-quick-bar").addEventListener(
    "click",
    (e) => {
      if (performance.now() - quickBarShownAt < 400) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true
  );

  function updateDrawingQuickBar() {
    const bar = document.getElementById("draw-quick-bar");
    const list = getDrawings();
    if (state.selectedDrawingIdx === null || !list[state.selectedDrawingIdx]) {
      bar.classList.add("hidden");
      return;
    }
    const obj = list[state.selectedDrawingIdx];
    if (bar.classList.contains("hidden")) quickBarShownAt = performance.now();
    bar.classList.remove("hidden");
    document.getElementById("dq-width").textContent = `${(obj.width || 1.0).toFixed(1)}px`;
    document.getElementById("dq-style").textContent = obj.line_style || "Solid";
    document.getElementById("dq-lock").textContent = obj.locked ? "Unlock" : "Lock";
    document.getElementById("dq-risk").style.display = POSITION_TOOLS.has(obj.type) ? "" : "none";
  }

  document.getElementById("dq-color").addEventListener("click", () => {
    const list = getDrawings();
    const obj = list[state.selectedDrawingIdx];
    if (!obj) return;
    const idx = SWATCHES.findIndex((c) => c.toLowerCase() === (obj.color || "").toLowerCase());
    obj.color = SWATCHES[(idx + 1) % SWATCHES.length];
    savePrefs();
    requestDraw();
  });

  document.getElementById("dq-width").addEventListener("click", () => {
    const list = getDrawings();
    const obj = list[state.selectedDrawingIdx];
    if (!obj) return;
    const widths = [1.0, 2.0, 3.0, 4.0];
    const cur = obj.width || 1.0;
    const next = widths.find((w) => w > cur + 0.05) || widths[0];
    obj.width = next;
    updateDrawingQuickBar();
    savePrefs();
    requestDraw();
  });

  document.getElementById("dq-style").addEventListener("click", () => {
    const list = getDrawings();
    const obj = list[state.selectedDrawingIdx];
    if (!obj) return;
    const styles = ["Solid", "Dashed", "Dotted"];
    obj.line_style = styles[(styles.indexOf(obj.line_style || "Solid") + 1) % styles.length];
    updateDrawingQuickBar();
    savePrefs();
    requestDraw();
  });

  document.getElementById("dq-lock").addEventListener("click", () => {
    const list = getDrawings();
    const obj = list[state.selectedDrawingIdx];
    if (!obj) return;
    obj.locked = !obj.locked;
    updateDrawingQuickBar();
    savePrefs();
    requestDraw();
  });

  document.getElementById("dq-del").addEventListener("click", () => {
    const list = getDrawings();
    if (state.selectedDrawingIdx === null || !list[state.selectedDrawingIdx]) return;
    list.splice(state.selectedDrawingIdx, 1);
    state.selectedDrawingIdx = null;
    updateDrawingQuickBar();
    savePrefs();
    requestDraw();
  });

  document.getElementById("dq-settings").addEventListener("click", () => {
    const list = getDrawings();
    const obj = list[state.selectedDrawingIdx];
    if (!obj) return;
    openDrawingSettingsModal(obj, state.selectedDrawingIdx);
  });

  function openDrawingSettingsModal(obj, idx) {
    closeAllPopups("draw-settings-modal");
    document.getElementById("ds-info").textContent = `${DRAWING_TOOL_MAP[obj.type]?.label || obj.type} #${idx + 1}`;
    const cRow = document.getElementById("ds-colors");
    cRow.innerHTML = "";
    for (const hex of SWATCHES) {
      const b = document.createElement("button");
      b.className = "swatch-btn";
      b.style.background = hex;
      b.textContent = (obj.color || "").toLowerCase() === hex.toLowerCase() ? "✓" : "";
      b.addEventListener("click", () => {
        obj.color = hex;
        cRow.querySelectorAll("button").forEach((x) => { x.textContent = ""; });
        b.textContent = "✓";
        savePrefs();
        requestDraw();
      });
      cRow.appendChild(b);
    }

    const wSlider = document.getElementById("ds-width");
    const wLbl = document.getElementById("ds-width-lbl");
    wSlider.value = obj.width || 1.0;
    wLbl.textContent = `Line width: ${(obj.width || 1.0).toFixed(1)}`;
    wSlider.oninput = () => {
      obj.width = parseFloat(wSlider.value);
      wLbl.textContent = `Line width: ${obj.width.toFixed(1)}`;
      updateDrawingQuickBar();
      savePrefs();
      requestDraw();
    };

    const stBtn = document.getElementById("ds-style-btn");
    const stLbl = document.getElementById("ds-style-lbl");
    stLbl.textContent = `Line style: ${obj.line_style || "Solid"}`;
    stBtn.onclick = () => {
      const styles = ["Solid", "Dashed", "Dotted"];
      obj.line_style = styles[(styles.indexOf(obj.line_style || "Solid") + 1) % styles.length];
      stLbl.textContent = `Line style: ${obj.line_style}`;
      updateDrawingQuickBar();
      savePrefs();
      requestDraw();
    };

    const visBtn = document.getElementById("ds-vis-btn");
    visBtn.textContent = obj.visible === false ? "Show" : "Hide";
    visBtn.onclick = () => {
      obj.visible = obj.visible === false;
      visBtn.textContent = obj.visible === false ? "Show" : "Hide";
      savePrefs();
      requestDraw();
    };

    const lockBtn = document.getElementById("ds-lock-btn");
    lockBtn.textContent = obj.locked ? "Unlock" : "Lock";
    lockBtn.onclick = () => {
      obj.locked = !obj.locked;
      lockBtn.textContent = obj.locked ? "Unlock" : "Lock";
      updateDrawingQuickBar();
      savePrefs();
    };

    document.getElementById("ds-del-btn").onclick = () => {
      getDrawings().splice(idx, 1);
      state.selectedDrawingIdx = null;
      document.getElementById("draw-settings-modal").classList.add("hidden");
      updateDrawingQuickBar();
      savePrefs();
      requestDraw();
    };

    document.getElementById("draw-settings-modal").classList.remove("hidden");
  }

  const bgPanel = document.getElementById("bg-panel");
  const bgHue = document.getElementById("bg-hue");
  const bgSat = document.getElementById("bg-sat");
  const bgVal = document.getElementById("bg-val");
  const bgSwatches = document.getElementById("bg-swatches");

  for (const hex of BG_PRESETS) {
    const b = document.createElement("button");
    b.style.background = hex;
    b.addEventListener("click", () => setBgColor(hex, true));
    bgSwatches.appendChild(b);
  }

  function syncHsvSliders(hex) {
    const [r, g, b] = hexToRgb(hex);
    const [h, s, v] = rgbToHsv(r, g, b);
    bgHue.value = h;
    bgSat.value = s;
    bgVal.value = v;
    document.getElementById("bg-hex").textContent = hex.toUpperCase();
  }

  function setBgColor(hex, custom = true) {
    state.bgCustom = custom;
    applyTheme(hex);
    syncHsvSliders(hex);
    updateHeaderPrice(state.lastPrice, null);
    scheduleSavePrefs();
    requestDraw();
  }

  function onHsvSlide() {
    const [r, g, b] = hsvToRgb(parseFloat(bgHue.value), parseFloat(bgSat.value), parseFloat(bgVal.value));
    setBgColor(rgbToHex(r, g, b), true);
  }
  bgHue.addEventListener("input", onHsvSlide);
  bgSat.addEventListener("input", onHsvSlide);
  bgVal.addEventListener("input", onHsvSlide);

  document.getElementById("color-dot").addEventListener("click", (e) => {
    e.stopPropagation();
    const wasHidden = bgPanel.classList.contains("hidden");
    closeAllPopups("bg-panel");
    if (wasHidden) {
      syncHsvSliders(THEME.bg);
      bgPanel.classList.remove("hidden");
    }
  });

  document.getElementById("bg-reset").addEventListener("click", () => {
    setBgColor(DEFAULT_THEME.bg, false);
  });
  document.getElementById("bg-done").addEventListener("click", () => {
    bgPanel.classList.add("hidden");
  });

  if (superCoinDotBtn) {
    superCoinDotBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllPopups();
      toggleSuperCoinTable();
    });
  }

  document.getElementById("fullscreen-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    closeAllPopups();
    requestFullview();
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("#bg-panel") && !e.target.closest("#color-dot") &&
        !e.target.closest("#tf-menu") && !e.target.closest("#tf-btn")) {
      bgPanel.classList.add("hidden");
      tfMenu.classList.add("hidden");
    }
  });

  // Keyboard shortcuts for PC / laptop users
  // ===== Risk planner for Long/Short Position tools =====
  const RISK_KEY = "mexc_risk_v1";
  const RISK_DEFAULTS = { account: 1000, riskPct: 1, leverage: 10, fee: null, mmr: null };
  let riskCfg = { ...RISK_DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(RISK_KEY) || "null");
    if (saved && typeof saved === "object") riskCfg = { ...RISK_DEFAULTS, ...saved };
  } catch (_) { /* keep defaults */ }
  let contractInfo = null;      // { symbol, ok, max_leverage, taker_fee, maintenance_margin_rate, contract_size }
  let contractInfoPending = "";

  function ensureContractInfo() {
    const sym = state.symbol;
    if ((contractInfo && contractInfo.symbol === sym) || contractInfoPending === sym) return;
    contractInfoPending = sym;
    apiJson(`/api/contract-info?symbol=${encodeURIComponent(sym)}`)
      .then((info) => { contractInfo = { ...(info || { ok: false }), symbol: sym }; })
      .catch(() => { contractInfo = { ok: false, symbol: sym }; })
      .finally(() => { contractInfoPending = ""; requestDraw(); });
  }

  function riskEffective() {
    const info = contractInfo && contractInfo.symbol === state.symbol && contractInfo.ok ? contractInfo : null;
    const maxLev = info && Number.isFinite(info.max_leverage) ? info.max_leverage : null;
    let lev = Math.max(1, Math.round(Number(riskCfg.leverage) || 1));
    if (maxLev) lev = Math.min(lev, maxLev);
    const autoFee = info && Number.isFinite(info.taker_fee) ? info.taker_fee : 0.0006;
    const autoMmr = info && Number.isFinite(info.maintenance_margin_rate) ? info.maintenance_margin_rate : 0.005;
    return {
      account: Math.max(1, Number(riskCfg.account) || 1000),
      riskPct: Math.min(100, Math.max(0.01, Number(riskCfg.riskPct) || 1)),
      lev, maxLev,
      fee: Number.isFinite(riskCfg.fee) ? riskCfg.fee / 100 : autoFee,
      mmr: Number.isFinite(riskCfg.mmr) ? riskCfg.mmr / 100 : autoMmr,
      autoFee, autoMmr,
      contractSize: info && Number.isFinite(info.contract_size) && info.contract_size > 0 ? info.contract_size : null,
    };
  }

  function fmtMoney(v) {
    const a = Math.abs(v);
    if (a >= 1e6) return (v / 1e6).toFixed(2) + "M";
    if (a >= 1e4) return (v / 1e3).toFixed(1) + "K";
    return v.toFixed(2);
  }

  function fmtQty(q) {
    if (q >= 1000) return q.toFixed(0);
    if (q >= 100) return q.toFixed(1);
    if (q >= 1) return q.toFixed(3);
    return q.toFixed(5);
  }

  // Position size from risk %, margin at the chosen leverage, and an isolated-margin liquidation estimate.
  function computeRiskPlan(d) {
    if (!d || !POSITION_TOOLS.has(d.type)) return null;
    ensureContractInfo();
    const { entryPrice: E, tpPrice: T, slPrice: S } = getPositionLevels(d);
    if (![E, T, S].every(Number.isFinite)) return null;
    const stop = Math.abs(E - S);
    if (stop <= 1e-12 || E <= 0) return null;
    const isShort = d.type === "short_pos";
    const c = riskEffective();
    const riskBudget = c.account * c.riskPct / 100;
    const feeUnit = c.fee * (E + S);
    let qty = riskBudget / (stop + feeUnit);
    let notional = qty * E;
    let margin = notional / c.lev;
    let cut = false;
    if (margin > c.account) {
      qty = (c.account * c.lev) / E;
      notional = qty * E;
      margin = notional / c.lev;
      cut = true;
    }
    const risk = qty * (stop + feeUnit);
    const reward = qty * (isShort ? E - T : T - E) - qty * c.fee * (E + T);
    const liq = isShort ? E * (1 + 1 / c.lev - c.mmr) : E * (1 - 1 / c.lev + c.mmr);
    const liqFirst = isShort ? liq <= S : liq >= S;
    const base = state.symbol.split("_")[0];
    const cont = c.contractSize ? ` (${Math.floor(qty / c.contractSize)} cont)` : "";
    const lines = [
      { text: `Size ${fmtQty(qty)} ${base}${cont} | ${fmtMoney(notional)} USDT | Margin ${fmtMoney(margin)} @${c.lev}x` },
      { text: `Risk ${fmtMoney(risk)} (${(risk / c.account * 100).toFixed(2)}%) | Reward ${reward >= 0 ? "+" : ""}${fmtMoney(reward)} | Liq ${formatPrice(liq)}` },
    ];
    if (liqFirst) lines.push({ text: "LIQUIDATION IS BEFORE YOUR STOP - lower leverage", warn: true });
    if (cut) lines.push({ text: "Size reduced: margin would exceed account", warn: true });
    return { lines, qty, notional, margin, risk, reward, liq, liqFirst, cut };
  }

  function openRiskModal() {
    closeAllPopups("risk-modal");
    ensureContractInfo();
    const c = riskEffective();
    document.getElementById("risk-account").value = c.account;
    document.getElementById("risk-pct").value = c.riskPct;
    document.getElementById("risk-lev").value = c.lev;
    document.getElementById("risk-fee").value = +(c.fee * 100).toFixed(4);
    document.getElementById("risk-mmr").value = +(c.mmr * 100).toFixed(4);
    document.getElementById("risk-hint").textContent = c.maxLev
      ? `${state.symbol}: max leverage ${c.maxLev}x. Fee and margin default to the exchange values.`
      : "Exchange limits not loaded: using default fee 0.06% and margin 0.5%.";
    document.getElementById("risk-modal").classList.remove("hidden");
  }

  document.getElementById("dq-risk").addEventListener("click", openRiskModal);
  document.getElementById("risk-save").addEventListener("click", () => {
    const num = (id) => parseFloat(document.getElementById(id).value);
    const c = riskEffective();
    const next = { ...riskCfg };
    if (Number.isFinite(num("risk-account")) && num("risk-account") > 0) next.account = num("risk-account");
    if (Number.isFinite(num("risk-pct")) && num("risk-pct") > 0) next.riskPct = Math.min(100, num("risk-pct"));
    if (Number.isFinite(num("risk-lev")) && num("risk-lev") >= 1) next.leverage = Math.round(num("risk-lev"));
    const fee = num("risk-fee"), mmr = num("risk-mmr");
    if (Number.isFinite(fee) && fee >= 0) next.fee = Math.abs(fee - c.autoFee * 100) < 1e-9 ? null : fee;
    if (Number.isFinite(mmr) && mmr >= 0) next.mmr = Math.abs(mmr - c.autoMmr * 100) < 1e-9 ? null : mmr;
    riskCfg = next;
    try { localStorage.setItem(RISK_KEY, JSON.stringify(riskCfg)); } catch (_) { /* storage unavailable */ }
    document.getElementById("risk-modal").classList.add("hidden");
    requestDraw();
  });
  document.getElementById("risk-reset").addEventListener("click", () => {
    riskCfg = { ...RISK_DEFAULTS };
    try { localStorage.setItem(RISK_KEY, JSON.stringify(riskCfg)); } catch (_) { /* storage unavailable */ }
    openRiskModal();
    requestDraw();
  });

  // ===== Undo / Redo for drawings (per coin, up to HISTORY_MAX steps) =====
  const HISTORY_MAX = 500;
  const histBySymbol = {};
  const undoBtn = document.getElementById("undo-btn");
  const redoBtn = document.getElementById("redo-btn");

  function histFor(sym) {
    if (!histBySymbol[sym]) {
      histBySymbol[sym] = { undo: [], redo: [], last: JSON.stringify(getDrawings()) };
    }
    return histBySymbol[sym];
  }

  function refreshHistoryButtons() {
    const h = histFor(state.symbol);
    if (undoBtn) {
      undoBtn.disabled = h.undo.length === 0;
      undoBtn.title = h.undo.length ? `Undo (${h.undo.length})` : "Undo";
    }
    if (redoBtn) {
      redoBtn.disabled = h.redo.length === 0;
      redoBtn.title = h.redo.length ? `Redo (${h.redo.length})` : "Redo";
    }
  }

  // Records one history step whenever the drawings changed and nothing is being dragged right now.
  function historyCheck() {
    if (activePointers.size > 0 || state.draggingDrawing) return;
    const h = histFor(state.symbol);
    const now = JSON.stringify(getDrawings());
    if (now !== h.last) {
      h.undo.push(h.last);
      if (h.undo.length > HISTORY_MAX) h.undo.shift();
      h.redo = [];
      h.last = now;
    }
    refreshHistoryButtons();
  }

  function applyHistoryState(json) {
    let list = [];
    try { list = JSON.parse(json); } catch (_) { list = []; }
    symbolState.setDrawings(list, state.symbol);
    state.drawingsBySymbol[state.symbol] = list;
    state.selectedDrawingIdx = null;
    state.draftPoints = [];
    state.draftPreviewPoint = null;
    updateDrawingQuickBar();
    savePrefs();
    requestDraw();
  }

  function undoDrawings() {
    historyCheck();
    const h = histFor(state.symbol);
    if (!h.undo.length) return;
    h.redo.push(h.last);
    h.last = h.undo.pop();
    applyHistoryState(h.last);
    refreshHistoryButtons();
  }

  function redoDrawings() {
    historyCheck();
    const h = histFor(state.symbol);
    if (!h.redo.length) return;
    h.undo.push(h.last);
    h.last = h.redo.pop();
    applyHistoryState(h.last);
    refreshHistoryButtons();
  }

  if (undoBtn) undoBtn.addEventListener("click", undoDrawings);
  if (redoBtn) redoBtn.addEventListener("click", redoDrawings);
  ["pointerup", "pointercancel", "click", "change", "keyup"].forEach((ev) =>
    document.addEventListener(ev, () => setTimeout(historyCheck, 0), true));
  setInterval(historyCheck, 250);
  histFor(state.symbol);
  refreshHistoryButtons();

  document.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z" || e.key === "y" || e.key === "Y")) {
      e.preventDefault();
      if (e.key === "y" || e.key === "Y" || e.shiftKey) redoDrawings(); else undoDrawings();
      return;
    }
    if (e.key === "Escape") {
      closeAllPopups();
      if (state.activeDrawTool) {
        state.activeDrawTool = null;
        state.draftPoints = [];
        state.draftPreviewPoint = null;
        state.drawCursorPos = null;
        refreshDrawBtn();
        requestDraw();
      } else if (state.selectedDrawingIdx !== null) {
        state.selectedDrawingIdx = null;
        updateDrawingQuickBar();
        requestDraw();
      } else if (state.crosshairActive) {
        state.crosshairActive = false;
        requestDraw();
      }
    } else if ((e.key === "Delete" || e.key === "Backspace") && state.selectedDrawingIdx !== null) {
      const list = getDrawings();
      if (list[state.selectedDrawingIdx] && !list[state.selectedDrawingIdx].locked) {
        e.preventDefault();
        list.splice(state.selectedDrawingIdx, 1);
        state.selectedDrawingIdx = null;
        updateDrawingQuickBar();
        savePrefs();
        requestDraw();
      }
    }
  });

  // =====================================================================
  // 12. Startup Sequence
  // =====================================================================
  refreshAutoBtn();
  refreshNewsBtn();
  updateResponsiveScale();
  renderSuperCoinRows(state.superCoinCoins);
  syncSuperCoinUi();
  pollSuperCoins();
  loadContracts();
  loadChart(state.symbol, state.interval, state.candles.length > 0);
})();
