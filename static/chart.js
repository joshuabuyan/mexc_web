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
    pane: "volume",
    params: {},
    colors: {},
    indData: {},
    paneData: [],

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

  function getDrawings() {
    if (!state.drawingsBySymbol[state.symbol]) {
      state.drawingsBySymbol[state.symbol] = [];
    }
    return state.drawingsBySymbol[state.symbol];
  }

  for (const [k, _kind, defaults, color] of OVERLAYS) {
    state.params[k] = { ...defaults };
    state.colors[k] = color;
  }
  for (const [k, spec] of Object.entries(PANE_DEFS)) {
    state.params[k] = { ...spec.defaults };
  }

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
      for (const [sym, list] of Object.entries(data.drawingsBySymbol)) {
        if (Array.isArray(list)) {
          state.drawingsBySymbol[sym] = list.filter(
            (d) => d && typeof d.type === "string" && Array.isArray(d.points) &&
                   d.points.every((pt) => pt && Number.isFinite(pt.time) && Number.isFinite(pt.price))
          );
        }
      }
    }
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
    } else if (["long_pos", "short_pos", "pos_forecast"].includes(tool) && screenPts.length >= 2) {
      const rx0 = Math.min(x0, x1), rw = Math.max(12 * s, Math.abs(x1 - x0));
      const rh = Math.max(8 * s, Math.abs(y1 - y0));
      const entryY = y0;
      let tpY, slY;
      if (tool === "long_pos") { tpY = entryY - rh; slY = entryY + rh * 0.5; }
      else if (tool === "short_pos") { tpY = entryY + rh; slY = entryY - rh * 0.5; }
      else { tpY = entryY - rh; slY = entryY + rh * 0.35; }
      ctx.fillStyle = hexWithAlpha(GREEN, 0.22);
      ctx.fillRect(rx0, Math.min(entryY, tpY), rw, Math.abs(tpY - entryY));
      ctx.fillStyle = hexWithAlpha(RED, 0.22);
      ctx.fillRect(rx0, Math.min(entryY, slY), rw, Math.abs(entryY - slY));
      ctx.strokeStyle = GREEN; seg(rx0, tpY, rx0 + rw, tpY);
      ctx.strokeStyle = RED; seg(rx0, slY, rx0 + rw, slY);
      ctx.strokeStyle = BLUE; seg(rx0, entryY, rx0 + rw, entryY);
      const tag = tool === "long_pos" ? "LONG" : tool === "short_pos" ? "SHORT" : "FORECAST";
      drawCanvasTag(tag, rx0 + 3, entryY - 3, THEME.text, hexWithAlpha(THEME.panel, 0.88));
    } else if (["rectangle", "gann_box", "gann_square", "gann_square_fixed", "price_range", "date_range", "date_price_range", "fixed_vol_profile"].includes(tool) && screenPts.length >= 2) {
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

    if (isSelected) {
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

    // ----- Lower Pane (Volume or Oscillator) -----
    if (g.paneOn) {
      const pt = g.paneTop, pb = g.paneBottom, ph = g.paneHeight;
      if (state.pane === "volume") {
        let vmax = 1e-12;
        for (const v of vis) if (v.c.volume > vmax) vmax = v.c.volume;
        for (const v of vis) {
          const rising = v.c.close >= v.c.open;
          const bh = Math.max(1, (v.c.volume / vmax) * ph);
          ctx.fillStyle = hexWithAlpha(rising ? GREEN : RED, 0.55);
          ctx.fillRect(v.x - bodyW * 0.42, pb - bh, bodyW * 0.84, bh);
        }
      } else {
        const spec = PANE_DRAW[state.pane];
        const pArr = state.paneData;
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
        }
      }
    }

    // ----- Clipped Price Area -----
    ctx.save();
    ctx.beginPath();
    ctx.rect(g.left, g.priceTop, g.width + 1, g.priceHeight);
    ctx.clip();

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
      drawSingleDrawing({ type: state.activeDrawTool, points: pts, color: "#000000", width: 1.5, line_style: "Solid" }, g, true);
    }

    ctx.restore();

    if (state.lastPrice !== null && Number.isFinite(state.lastPrice)) {
      const lp = state.lastPrice;
      const ly = clamp(py(lp), g.priceTop, g.priceBottom);
      const prevC = state.candles[count - 1]?.close ?? lp;
      const rising = lp >= prevC;

      ctx.strokeStyle = hexWithAlpha(rising ? GREEN : RED, 0.55);
      ctx.setLineDash([4 * s, 3 * s]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(g.left, ly);
      ctx.lineTo(g.right, ly);
      ctx.stroke();
      ctx.setLineDash([]);

      const tfSec = INTERVAL_SECONDS[state.interval] || 900;
      const nowSec = Math.floor(Date.now() / 1000);
      const lastBarSec = state.candles[count - 1].time;
      const rem = Math.max(0, lastBarSec + tfSec - nowSec);
      const cdTxt = fmtCountdown(rem);

      const boxW = g.W - g.right - 2;
      const boxH = 17 * s;
      const boxTop = clamp(ly - boxH / 2, g.priceTop, g.priceBottom - boxH);

      ctx.fillStyle = rising ? GREEN : RED;
      ctx.fillRect(g.right + 1, boxTop, boxW, boxH);
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.round(9.5 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(formatPrice(lp), g.right + 4, boxTop + boxH / 2);

      const cdTop = boxTop + boxH + 1;
      if (cdTop + 13 * s <= g.priceBottom) {
        ctx.fillStyle = THEME.panel;
        ctx.fillRect(g.right + 1, cdTop, boxW, 13 * s);
        ctx.strokeStyle = NEWS_TIMER_COLOR;
        ctx.strokeRect(g.right + 1.5, cdTop + 0.5, boxW - 1, 12 * s);
        ctx.fillStyle = NEWS_TIMER_COLOR;
        ctx.font = `700 ${Math.round(8.5 * s)}px system-ui, sans-serif`;
        ctx.fillText(cdTxt, g.right + 4, cdTop + 6.5 * s);
      }
    }

    ctx.fillStyle = THEME.muted;
    ctx.font = `${Math.round(9.5 * s)}px system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 5; i++) {
      const val = low + (i / 4) * priceRange;
      const y = g.priceBottom - (i / 4) * g.priceHeight;
      ctx.fillText(formatPrice(val), g.right + 4, y);
    }

    if (g.paneOn) {
      ctx.textBaseline = "top";
      ctx.fillText(state.pane === "volume" ? "Vol" : paneLabel(state.pane, state.params[state.pane] || {}), g.right + 4, g.paneTop + 2);
      ctx.textBaseline = "bottom";
      ctx.fillText("0", g.right + 4, g.paneBottom - 1);
    }

    const isDaily = ["Day1", "Week1", "Month1"].includes(state.interval);
    const step = Math.max(1, Math.floor(vis.length / 6));
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const timeY = g.H - 11.5 * s;
    for (let k = 0; k < vis.length; k += step) {
      const v = vis[k];
      if (v.x > g.left + 25 && v.x < g.right - 25) {
        ctx.fillText(formatTimeLabel(v.c.time, isDaily), v.x, timeY);
      }
    }

    let legendY = g.priceTop + 12 * s;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (const [key, _kind, _d, _c] of OVERLAYS) {
      if (!state.activeOverlays.has(key)) continue;
      const lbl = overlayLabel(key, state.params[key]);
      ctx.font = `700 ${Math.round(9.5 * s)}px system-ui, sans-serif`;
      const col = state.colors[key];
      ctx.fillStyle = col;
      ctx.fillText(lbl, g.left + 4, legendY);
      legendY += 13 * s;
    }

    if (state.activeDrawTool) {
      const toolMeta = DRAWING_TOOL_MAP[state.activeDrawTool];
      const need = toolMeta ? toolMeta.pts : 2;
      const curPts = state.draftPoints.length;
      const hint = `Drawing: ${toolMeta ? toolMeta.label : state.activeDrawTool} (${curPts}/${need} pts) — Tap chart to place, Esc to cancel`;
      ctx.font = `700 ${Math.round(10 * s)}px system-ui, sans-serif`;
      const hw = ctx.measureText(hint).width + 12 * s;
      const hx = g.left + 4;
      const hy = g.priceBottom - 22 * s;
      ctx.fillStyle = hexWithAlpha(THEME.panel, 0.92);
      ctx.fillRect(hx, hy, hw, 18 * s);
      ctx.strokeStyle = BLUE;
      ctx.strokeRect(hx, hy, hw, 18 * s);
      ctx.fillStyle = THEME.text;
      ctx.fillText(hint, hx + 6 * s, hy + 9 * s);
    }

    if (state.crosshairActive && state.crosshairIndex !== null && state.crosshairIndex >= 0 && state.crosshairIndex < count) {
      const idx = state.crosshairIndex;
      const c = state.candles[idx];
      const cx = g.right - (state.rightIdx - idx + 0.5) * slot;
      const cy = clamp(state.crosshairY, g.priceTop, g.priceBottom);

      ctx.strokeStyle = hexWithAlpha(THEME.text, 0.45);
      ctx.setLineDash([3 * s, 3 * s]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, g.priceTop);
      ctx.lineTo(cx, g.H - 23 * s);
      ctx.moveTo(g.left, cy);
      ctx.lineTo(g.right, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      const cp = yToPrice(cy, g);
      ctx.fillStyle = THEME.panel;
      ctx.fillRect(g.right + 1, cy - 8 * s, g.W - g.right - 2, 16 * s);
      ctx.strokeStyle = THEME.text;
      ctx.strokeRect(g.right + 1, cy - 8 * s, g.W - g.right - 2, 16 * s);
      ctx.fillStyle = THEME.text;
      ctx.font = `700 ${Math.round(9 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(formatPrice(cp), g.right + 4, cy);

      const tLbl = formatTimeLabel(c.time, isDaily);
      ctx.font = `700 ${Math.round(9 * s)}px system-ui, sans-serif`;
      const tw = ctx.measureText(tLbl).width + 8;
      ctx.fillStyle = THEME.panel;
      ctx.fillRect(cx - tw / 2, g.H - 22 * s, tw, 18 * s);
      ctx.strokeStyle = THEME.text;
      ctx.strokeRect(cx - tw / 2, g.H - 22 * s, tw, 18 * s);
      ctx.fillStyle = THEME.text;
      ctx.textAlign = "center";
      ctx.fillText(tLbl, cx, g.H - 13 * s);

      const oh = `O ${formatPrice(c.open)}  H ${formatPrice(c.high)}  L ${formatPrice(c.low)}  C ${formatPrice(c.close)}  V ${formatVolume(c.volume)}`;
      ctx.font = `700 ${Math.round(9.5 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      const ohW = ctx.measureText(oh).width + 10;
      ctx.fillStyle = hexWithAlpha(THEME.panel, 0.88);
      ctx.fillRect(g.left + 2, g.priceTop + 2, ohW, 15 * s);
      ctx.fillStyle = THEME.text;
      ctx.fillText(oh, g.left + 7, g.priceTop + 4.5);
    }
  }

  // =====================================================================
  // 8. Backend API Client & Data Synchronization
  // =====================================================================
  async function apiGet(path) {
    const resp = await fetch(path, { cache: "no-store" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
  }

  function mergeCandles(existing, incoming) {
    const map = new Map();
    for (const r of existing) {
      if (isValidCandleRow(r)) map.set(r.time, r);
    }
    for (const r of incoming) {
      if (isValidCandleRow(r)) {
        map.set(r.time, {
          time: Number(r.time),
          open: Number(r.open),
          high: Number(r.high),
          low: Number(r.low),
          close: Number(r.close),
          volume: Number.isFinite(Number(r.volume)) ? Number(r.volume) : 0,
        });
      }
    }
    const sorted = Array.from(map.values()).sort((a, b) => a.time - b.time);
    return sorted.length > MAX_CANDLES ? sorted.slice(-MAX_CANDLES) : sorted;
  }

  function updateStatusText(extra = "") {
    const symObj = state.coins.find((c) => c.symbol === state.symbol);
    const lbl = symObj ? symObj.label : state.symbol.replace("_USDT", "USDT.P");
    const tf = TF_LABELS[state.interval] || state.interval;
    const n = state.candles.length;
    const mode = state.following ? "LIVE" : `PAN (${Math.max(0, Math.round(n - 1 - state.rightIdx))}b back)`;
    const scaleTxt = state.autoScale ? "AUTO" : "MAN";
    const coinStatus = state.coinsLoading ? " • coins..." : (state.coinsOk ? "" : " • offline/fallback");
    document.getElementById("status-label").textContent =
      `${lbl} • ${tf} • ${n} bars • ${mode} • ${scaleTxt}${coinStatus}${extra ? " • " + extra : ""}`;
  }

  function updatePriceHeader() {
    const el = document.getElementById("price-label");
    if (state.lastPrice === null || !Number.isFinite(state.lastPrice)) {
      el.textContent = "--";
      el.style.color = THEME.text;
      return;
    }
    const prevC = state.candles.length > 0 ? state.candles[state.candles.length - 1].close : state.lastPrice;
    el.textContent = formatPrice(state.lastPrice);
    el.style.color = state.lastPrice >= prevC ? GREEN : RED;
  }

  function refreshCoinLogo() {
    const symObj = state.coins.find((c) => c.symbol === state.symbol);
    const base = (symObj ? symObj.base : state.symbol.split("_")[0]) || "ZEC";
    const cleanBase = base.replace(/^\d+/, "") || base;
    const img = document.getElementById("coin-logo-img");
    const badge = document.getElementById("coin-logo-badge");
    badge.textContent = cleanBase.slice(0, 3).toUpperCase();
    img.classList.add("hidden");
    badge.classList.remove("hidden");

    const reqSym = state.symbol;
    apiGet(`/api/logo?base=${encodeURIComponent(base)}`)
      .then((res) => {
        if (state.symbol !== reqSym || !res || !res.url) return;
        img.onload = () => {
          if (state.symbol !== reqSym) return;
          img.classList.remove("hidden");
          badge.classList.add("hidden");
        };
        img.onerror = () => {
          img.classList.add("hidden");
          badge.classList.remove("hidden");
        };
        img.src = res.url;
      })
      .catch(() => {});
  }

  async function loadContracts() {
    state.coinsLoading = true;
    updateStatusText();
    try {
      const res = await apiGet("/api/contracts");
      if (Array.isArray(res.coins) && res.coins.length > 0) {
        state.coins = res.coins;
        state.coinsOk = Boolean(res.ok);
        if (!state.coins.some((c) => c.symbol === state.symbol)) {
          state.coins.unshift({
            symbol: state.symbol,
            label: state.symbol.replace("_USDT", "USDT.P"),
            base: state.symbol.split("_")[0],
          });
        }
      }
    } catch (_) {
      state.coinsOk = false;
    } finally {
      state.coinsLoading = false;
      renderCoinList(document.getElementById("coin-search").value);
      refreshCoinLogo();
      updateStatusText();
    }
  }

  async function fetchIndicatorSeries(kind, paramsObj) {
    const q = encodeURIComponent(JSON.stringify(paramsObj || {}));
    const url = `/api/indicator/${encodeURIComponent(kind)}?symbol=${encodeURIComponent(state.symbol)}&interval=${encodeURIComponent(state.interval)}&params=${q}`;
    const res = await apiGet(url);
    return Array.isArray(res) ? res : [];
  }

  async function recomputeAllIndicators() {
    const tasks = [];
    for (const key of state.activeOverlays) {
      const meta = OVERLAY_MAP[key];
      if (!meta) continue;
      tasks.push(
        fetchIndicatorSeries(meta.kind, state.params[key])
          .then((series) => { state.indData[key] = series; })
          .catch(() => {})
      );
    }
    if (state.pane !== "off" && state.pane !== "volume") {
      tasks.push(
        fetchIndicatorSeries(state.pane, state.params[state.pane])
          .then((series) => { state.paneData = series; })
          .catch(() => {})
      );
    } else {
      state.paneData = [];
    }
    await Promise.all(tasks);
    scheduleSavePrefs();
    requestDraw();
  }

  let loadGen = 0;
  async function loadInitialData(resetView = true) {
    const gen = ++loadGen;
    const key = `${state.symbol}:${state.interval}`;
    const hasWarmCacheForKey = state.dataKey === key && state.candles.length > 0;
    state.historyDone = false;
    state.olderBusy = false;
    state.olderRetryAt = 0;

    if (!hasWarmCacheForKey) {
      state.candles = [];
      state.dataKey = key;
      state.indData = {};
      state.paneData = [];
    } else if (resetView) {
      clampView();
    }

    document.getElementById("coin-btn").innerHTML = `${(state.coins.find((c) => c.symbol === state.symbol)?.label || state.symbol.replace("_USDT", "USDT.P"))} <span class="arrow">▼</span>`;
    document.getElementById("tf-btn").innerHTML = `${TF_LABELS[state.interval] || state.interval} <span class="arrow">▼</span>`;
    refreshCoinLogo();
    updatePriceHeader();
    updateStatusText(hasWarmCacheForKey ? "refreshing..." : "loading...");
    requestDraw();

    try {
      const [candlesRes, tickerRes] = await Promise.all([
        apiGet(`/api/candles?symbol=${encodeURIComponent(state.symbol)}&interval=${encodeURIComponent(state.interval)}`),
        apiGet(`/api/ticker?symbol=${encodeURIComponent(state.symbol)}`).catch(() => null),
      ]);
      if (gen !== loadGen) return;

      const validCandles = Array.isArray(candlesRes) ? candlesRes.filter(isValidCandleRow) : [];
      if (validCandles.length > 0 || !hasWarmCacheForKey) {
        state.candles = mergeCandles(hasWarmCacheForKey ? state.candles : [], validCandles);
        state.dataKey = key;
      }

      if (tickerRes && Number.isFinite(Number(tickerRes.price))) {
        state.lastPrice = Number(tickerRes.price);
        state.lastTickTime = Date.now();
        if (state.candles.length > 0) {
          const last = state.candles[state.candles.length - 1];
          last.close = state.lastPrice;
          if (state.lastPrice > last.high) last.high = state.lastPrice;
          if (state.lastPrice < last.low) last.low = state.lastPrice;
        }
      } else if (state.candles.length > 0) {
        state.lastPrice = state.candles[state.candles.length - 1].close;
      }

      if (resetView && state.candles.length > 0) {
        let appliedRestored = false;
        if (state.restoredView) {
          const rv = state.restoredView;
          state.restoredView = null;
          state.viewCount = Number.isFinite(rv.viewCount) ? rv.viewCount : 80;
          if (rv.following || !Number.isFinite(rv.rightTs)) {
            state.rightIdx = state.candles.length - 1 + PAD_BARS;
            state.following = true;
          } else {
            state.rightIdx = timeToBar(rv.rightTs);
            state.following = false;
          }
          if (rv.autoScale === false && Number.isFinite(rv.manLow) && Number.isFinite(rv.manHigh) && rv.manHigh > rv.manLow) {
            state.autoScale = false;
            state.manLow = rv.manLow;
            state.manHigh = rv.manHigh;
          } else {
            state.autoScale = true;
            state.manLow = null;
            state.manHigh = null;
          }
          refreshAutoBtn();
          appliedRestored = true;
        }
        if (!appliedRestored) {
          state.rightIdx = state.candles.length - 1 + PAD_BARS;
          state.viewCount = 80;
          state.following = true;
          state.autoScale = true;
          state.manLow = null;
          state.manHigh = null;
          refreshAutoBtn();
        }
      }
      clampView();
      updatePriceHeader();
      updateStatusText();
      requestDraw();
      scheduleSavePrefs();

      await recomputeAllIndicators();
      if (gen !== loadGen) return;
      loadNewsForSymbol();
    } catch (err) {
      if (gen !== loadGen) return;
      if (!hasWarmCacheForKey) {
        updateStatusText("load error");
      } else {
        updateStatusText("showing cached data");
      }
    }
  }

  async function requestOlderHistory() {
    if (state.olderBusy || state.historyDone || state.candles.length === 0) return;
    if (Date.now() < state.olderRetryAt) return;
    state.olderBusy = true;
    const tfSec = INTERVAL_SECONDS[state.interval] || 900;
    const earliest = state.candles[0].time;
    const endTs = earliest - 1;
    const startTs = Math.max(0, earliest - 1500 * tfSec);
    const reqKey = `${state.symbol}:${state.interval}`;
    try {
      const older = await apiGet(
        `/api/candles?symbol=${encodeURIComponent(state.symbol)}&interval=${encodeURIComponent(state.interval)}&start=${startTs}&end=${endTs}`
      );
      if (state.dataKey !== reqKey) return;
      if (!Array.isArray(older) || older.length === 0) {
        state.historyDone = true;
        state.olderRetryAt = Date.now() + 30000;
      } else {
        const beforeLen = state.candles.length;
        const merged = mergeCandles(older, state.candles);
        const added = merged.length - beforeLen;
        if (added <= 0) {
          state.historyDone = true;
          state.olderRetryAt = Date.now() + 30000;
        } else {
          state.candles = merged;
          state.rightIdx += added;
          state.olderRetryAt = 0;
        }
      }
      clampView();
      updateStatusText();
      requestDraw();
      scheduleSavePrefs();
    } catch (_) {
      state.olderRetryAt = Date.now() + 8000;
    } finally {
      state.olderBusy = false;
    }
  }

  let newsGen = 0;
  async function loadNewsForSymbol() {
    const gen = ++newsGen;
    const sym = state.symbol;
    try {
      const res = await apiGet(`/api/news?symbol=${encodeURIComponent(sym)}`);
      if (gen !== newsGen || state.symbol !== sym) return;
      state.rawNewsItems = Array.isArray(res.items) ? res.items : [];
      mapNewsToBars();
      scheduleSavePrefs();
      requestDraw();
    } catch (_) {
      if (gen !== newsGen || state.symbol !== sym) return;
      state.rawNewsItems = [];
      state.newsItems = [];
      state.newsMarkers = [];
      requestDraw();
    }
  }

  // =====================================================================
  // 8B. CoinGecko Mid/Low-Cap OI Conviction Ranking Panel (Non-Blocking)
  // =====================================================================
  const superCoinDotBtn = document.getElementById("super-coin-dot");
  const superCoinCard = document.getElementById("super-coin-card");
  const superCoinTitleEl = document.getElementById("super-coin-title");
  const superCoinMetaEl = document.getElementById("super-coin-meta");
  const superCoinTbody = document.getElementById("super-coin-tbody");

  function positionSuperCoinTable(g = null) {
    if (!superCoinCard) return;
    const geom = g || getGeometry();
    const s = state.uiScale;
    const rightOffset = Math.max(8, Math.round(geom.axisW + 6 * s));
    const bottomOffset = geom.paneOn
      ? Math.max(8, Math.round(geom.H - geom.paneTop + 6 * s))
      : Math.max(8, Math.round(geom.H - geom.priceBottom + 6 * s));
    const maxW = Math.max(150, Math.round(geom.W - rightOffset - 12));
    const cardW = Math.min(Math.round(272 * s), maxW);

    superCoinCard.style.right = `${rightOffset}px`;
    superCoinCard.style.bottom = `${bottomOffset}px`;
    superCoinCard.style.width = `${cardW}px`;
    superCoinCard.style.maxWidth = `${maxW}px`;
  }

  function triggerSuperCoinGlow(durationMs = 4500) {
    state.superCoinGlowUntil = Math.max(state.superCoinGlowUntil, Date.now() + durationMs);
    syncSuperCoinUi();
  }

  function formatPctSigned(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "--";
    const sign = n > 0 ? "+" : "";
    return `${sign}${n.toFixed(1)}%`;
  }

  function renderSuperCoinRows() {
    if (!superCoinTbody) return;
    const coins = Array.isArray(state.superCoinCoins) ? state.superCoinCoins : [];
    superCoinTbody.innerHTML = "";

    if (coins.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 4;
      td.className = "super-coin-empty";
      td.textContent = state.superCoinStale ? "Syncing OI ranking..." : "No mid/low-cap OI movers";
      tr.appendChild(td);
      superCoinTbody.appendChild(tr);
      return;
    }

    for (const row of coins) {
      const tr = document.createElement("tr");
      const sym = String(row.symbol || "").toUpperCase();
      const mexcSym = String(row.mexc_symbol || `${sym}_USDT`);
      const chgVal = row.change_1h !== null && row.change_1h !== undefined && Number.isFinite(Number(row.change_1h)) && Math.abs(Number(row.change_1h)) >= 1.9
        ? Number(row.change_1h)
        : (row.change_4h !== null && row.change_4h !== undefined && Number.isFinite(Number(row.change_4h)) && Math.abs(Number(row.change_4h)) >= 1.9
          ? Number(row.change_4h)
          : (row.change_24h !== null && row.change_24h !== undefined && Number.isFinite(Number(row.change_24h))
            ? Number(row.change_24h)
            : (row.change_4h ?? row.change_1h)));

      const tdRank = document.createElement("td");
      tdRank.className = "super-coin-rank";
      tdRank.textContent = `#${row.rank}`;

      const tdSym = document.createElement("td");
      tdSym.className = "super-coin-sym";
      tdSym.textContent = sym;
      tdSym.title = `${row.name || sym} • ${row.classification || row.label || "OI Conviction"}`;

      const tdOi = document.createElement("td");
      tdOi.className = "super-coin-oi";
      tdOi.textContent = formatPctSigned(row.oi_change_24h_pct);

      const tdChg = document.createElement("td");
      tdChg.className = "super-coin-chg";
      if (Number(chgVal) < 0) tdChg.style.color = RED;
      else tdChg.style.color = GREEN;
      tdChg.textContent = formatPctSigned(chgVal);

      tr.appendChild(tdRank);
      tr.appendChild(tdSym);
      tr.appendChild(tdOi);
      tr.appendChild(tdChg);

      tr.addEventListener("click", (e) => {
        e.stopPropagation();
        if (mexcSym && mexcSym !== state.symbol) {
          state.symbol = mexcSym;
          loadInitialData(true);
        }
      });

      superCoinTbody.appendChild(tr);
    }
  }

  function syncSuperCoinUi() {
    const glowing = Date.now() < state.superCoinGlowUntil;
    if (superCoinDotBtn) {
      superCoinDotBtn.classList.toggle("active", state.superCoinOpen);
      superCoinDotBtn.classList.toggle("glow-yellow", glowing);
      superCoinDotBtn.title = glowing
        ? "OI Conviction ranking updated — click to toggle table"
        : (state.superCoinOpen ? "Hide Mid/Low-Cap OI Conviction table" : "Show Mid/Low-Cap OI Conviction table");
    }
    if (superCoinCard) {
      superCoinCard.classList.toggle("hidden", !state.superCoinOpen);
      if (state.superCoinOpen) {
        positionSuperCoinTable();
      }
    }
    if (superCoinTitleEl) {
      superCoinTitleEl.textContent = "Mid/Low-Cap OI Conviction";
    }
    if (superCoinMetaEl) {
      const parts = [];
      if (state.superCoinUpdatedIso) parts.push(state.superCoinUpdatedIso);
      if (state.superCoinStale) parts.push("stale");
      superCoinMetaEl.textContent = parts.join(" • ") || "live";
    }
    renderSuperCoinRows();
  }

  async function pollSuperCoins(force = false) {
    const nowMs = Date.now();
    if (!force && nowMs - state.superCoinLastFetchMs < 15000) return;
    state.superCoinLastFetchMs = nowMs;
    try {
      const res = await apiGet("/api/super-coins");
      if (!res || typeof res !== "object") return;
      const nextCoins = Array.isArray(res.coins) ? res.coins : [];
      const nextVer = String(res.version || "");
      const rankingChanged =
        (nextVer && state.superCoinVersion && nextVer !== state.superCoinVersion && nextCoins.length > 0) ||
        (!state.superCoinVersion && nextCoins.length > 0 && Number(res.updated_at || 0) > state.superCoinUpdatedAt);

      state.superCoinCoins = nextCoins;
      state.superCoinVersion = nextVer || state.superCoinVersion;
      state.superCoinUpdatedAt = Number(res.updated_at || state.superCoinUpdatedAt || 0);
      state.superCoinUpdatedIso = String(res.updated_iso || state.superCoinUpdatedIso || "");
      state.superCoinStale = Boolean(res.stale);

      if (rankingChanged) {
        state.superCoinGlowUntil = Date.now() + 4500;
      }
      syncSuperCoinUi();
    } catch (_) {
      syncSuperCoinUi();
    }
  }

  if (superCoinDotBtn) {
    superCoinDotBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllPopups("super-coin");
      state.superCoinOpen = !state.superCoinOpen;
      state.superCoinGlowUntil = 0;
      syncSuperCoinUi();
      scheduleSavePrefs();
      if (state.superCoinOpen) {
        pollSuperCoins(true);
      }
    });
  }

  setInterval(() => {
    if (Date.now() >= state.superCoinGlowUntil && superCoinDotBtn?.classList.contains("glow-yellow")) {
      syncSuperCoinUi();
    }
  }, 500);

  setInterval(() => {
    pollSuperCoins(false);
  }, 30000);

  setTimeout(() => {
    pollSuperCoins(true);
  }, 600);

  async function fastTick() {
    if (document.hidden) return;
    const sym = state.symbol;
    try {
      const t = await apiGet(`/api/ticker?symbol=${encodeURIComponent(sym)}`);
      if (state.symbol !== sym) return;
      state.tickFails = 0;
      const price = Number(t.price);
      if (!Number.isFinite(price)) return;
      state.lastPrice = price;
      state.lastTickTime = Date.now();
      if (state.candles.length > 0) {
        const tfSec = INTERVAL_SECONDS[state.interval] || 900;
        const nowSec = Math.floor(Date.now() / 1000);
        const bucketStart = Math.floor(nowSec / tfSec) * tfSec;
        const last = state.candles[state.candles.length - 1];
        if (bucketStart > last.time) {
          state.candles.push({ time: bucketStart, open: price, high: price, low: price, close: price, volume: 0 });
          if (state.candles.length > MAX_CANDLES) {
            state.candles.shift();
            state.rightIdx = Math.max(0, state.rightIdx - 1);
          }
          if (state.following) state.rightIdx = state.candles.length - 1 + PAD_BARS;
        } else {
          last.close = price;
          if (price > last.high) last.high = price;
          if (price < last.low) last.low = price;
        }
      }
      updatePriceHeader();
      requestDraw();
    } catch (_) {
      state.tickFails++;
    }
  }

  setInterval(fastTick, 1500);

  setInterval(() => {
    if (document.hidden || state.candles.length === 0) return;
    const sym = state.symbol, iv = state.interval, key = `${sym}:${iv}`;
    apiGet(`/api/candles?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(iv)}`)
      .then((rows) => {
        if (state.symbol !== sym || state.interval !== iv || !Array.isArray(rows) || rows.length === 0) return;
        const prevLen = state.candles.length;
        state.candles = mergeCandles(state.candles, rows.filter(isValidCandleRow));
        state.dataKey = key;
        const added = Math.max(0, state.candles.length - prevLen);
        if (state.following) state.rightIdx = state.candles.length - 1 + PAD_BARS;
        else if (added > 0) state.rightIdx += added;
        if (state.lastPrice !== null && state.candles.length > 0) {
          const last = state.candles[state.candles.length - 1];
          last.close = state.lastPrice;
          if (state.lastPrice > last.high) last.high = state.lastPrice;
          if (state.lastPrice < last.low) last.low = state.lastPrice;
        }
        clampView();
        recomputeAllIndicators();
        updateStatusText();
        requestDraw();
        scheduleSavePrefs();
      })
      .catch(() => {});
  }, 15000);

  setInterval(() => {
    if (!document.hidden && state.lastPrice !== null && Number.isFinite(state.lastPrice)) {
      requestDraw();
    }
  }, 1000);

  // =====================================================================
  // 9. Popup / Modal Management & Drawing Toolbar
  // =====================================================================
  const tfMenu = document.getElementById("tf-menu");
  const bgPanel = document.getElementById("bg-panel");
  const coinModal = document.getElementById("coin-modal");
  const indModal = document.getElementById("ind-modal");
  const drawModal = document.getElementById("draw-modal");
  const indSettingsModal = document.getElementById("ind-settings-modal");
  const drawSettingsModal = document.getElementById("draw-settings-modal");
  const newsModal = document.getElementById("news-modal");
  const drawQuickBar = document.getElementById("draw-quick-bar");

  function closeAllPopups(except = null) {
    if (except !== "tf") tfMenu.classList.add("hidden");
    if (except !== "bg") bgPanel.classList.add("hidden");
    if (except !== "coin") coinModal.classList.add("hidden");
    if (except !== "ind") indModal.classList.add("hidden");
    if (except !== "draw") drawModal.classList.add("hidden");
    if (except !== "ind-settings") indSettingsModal.classList.add("hidden");
    if (except !== "draw-settings") drawSettingsModal.classList.add("hidden");
    if (except !== "news-modal") newsModal.classList.add("hidden");
  }

  document.getElementById("tf-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    const wasHidden = tfMenu.classList.contains("hidden");
    closeAllPopups("tf");
    tfMenu.classList.toggle("hidden", !wasHidden);
  });

  for (const [label, iv] of TIMEFRAMES) {
    const b = document.createElement("button");
    b.textContent = label;
    b.dataset.iv = iv;
    b.addEventListener("click", () => {
      tfMenu.classList.add("hidden");
      if (state.interval !== iv) {
        state.interval = iv;
        refreshTfMenuActive();
        loadInitialData(true);
      }
    });
    tfMenu.appendChild(b);
  }
  function refreshTfMenuActive() {
    for (const b of tfMenu.querySelectorAll("button")) {
      b.classList.toggle("active", b.dataset.iv === state.interval);
    }
  }
  refreshTfMenuActive();

  const coinSearchInput = document.getElementById("coin-search");
  const coinListEl = document.getElementById("coin-list");

  function renderCoinList(filterText = "") {
    const q = filterText.trim().toUpperCase();
    coinListEl.innerHTML = "";
    const filtered = state.coins.filter((c) => !q || c.label.toUpperCase().includes(q) || c.symbol.toUpperCase().includes(q));
    for (const c of filtered) {
      const b = document.createElement("button");
      b.className = "coin-row";
      b.textContent = c.label;
      b.addEventListener("click", () => {
        coinModal.classList.add("hidden");
        if (state.symbol !== c.symbol) {
          state.symbol = c.symbol;
          loadInitialData(true);
        }
      });
      coinListEl.appendChild(b);
    }
  }

  document.getElementById("coin-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    closeAllPopups("coin");
    coinSearchInput.value = "";
    renderCoinList("");
    coinModal.classList.remove("hidden");
    coinSearchInput.focus();
  });
  document.getElementById("coin-close").addEventListener("click", () => coinModal.classList.add("hidden"));
  coinSearchInput.addEventListener("input", () => renderCoinList(coinSearchInput.value));

  let editingOverlayKey = null;
  let editingPaneKey = null;
  let tempColor = null;

  function buildSwatchRow(container, colors, onPick, showNone = false) {
    container.innerHTML = "";
    for (const col of colors) {
      const b = document.createElement("button");
      b.className = "swatch-btn";
      b.style.background = col;
      b.dataset.col = col;
      b.addEventListener("click", () => onPick(col));
      container.appendChild(b);
    }
    if (showNone) {
      const b = document.createElement("button");
      b.className = "swatch-btn";
      b.style.background = "#2a2e39";
      b.textContent = "✕";
      b.dataset.col = "";
      b.addEventListener("click", () => onPick(null));
      container.appendChild(b);
    }
  }

  function highlightSwatch(container, activeCol) {
    for (const b of container.querySelectorAll("button")) {
      const match = activeCol && b.dataset.col && b.dataset.col.toLowerCase() === activeCol.toLowerCase();
      b.textContent = match ? "✓" : (b.dataset.col === "" ? "✕" : "");
    }
  }

  const indOverlayGrid = document.getElementById("ind-overlay-grid");
  const indPaneGrid = document.getElementById("ind-pane-grid");

  function renderIndicatorModal() {
    indOverlayGrid.innerHTML = "";
    for (const [key, kind] of OVERLAYS) {
      const active = state.activeOverlays.has(key);
      const tile = document.createElement("div");
      tile.className = "ind-tile" + (active ? " active" : "");

      const mainBtn = document.createElement("button");
      mainBtn.className = "ind-tile-main";
      mainBtn.textContent = overlayLabel(key, state.params[key]);
      mainBtn.addEventListener("click", () => {
        if (state.activeOverlays.has(key)) {
          state.activeOverlays.delete(key);
          delete state.indData[key];
          renderIndicatorModal();
          scheduleSavePrefs();
          requestDraw();
        } else {
          state.activeOverlays.add(key);
          renderIndicatorModal();
          scheduleSavePrefs();
          const meta = OVERLAY_MAP[key];
          fetchIndicatorSeries(meta.kind, state.params[key])
            .then((series) => {
              state.indData[key] = series;
              scheduleSavePrefs();
              requestDraw();
            })
            .catch(() => {});
        }
      });

      const editBtn = document.createElement("button");
      editBtn.className = "ind-tile-edit";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openOverlaySettings(key, kind);
      });

      tile.appendChild(mainBtn);
      tile.appendChild(editBtn);
      indOverlayGrid.appendChild(tile);
    }

    indPaneGrid.innerHTML = "";
    for (const key of PANE_ORDER) {
      const active = state.pane === key;
      const hasParams = key !== "off" && key !== "volume" && (PANE_DEFS[key]?.params?.length || 0) > 0;
      const tile = document.createElement("div");
      tile.className = "ind-tile" + (active ? " active" : "");

      const mainBtn = document.createElement("button");
      mainBtn.className = "ind-tile-main";
      mainBtn.textContent = paneLabel(key, state.params[key] || {});
      mainBtn.addEventListener("click", async () => {
        state.pane = key;
        renderIndicatorModal();
        scheduleSavePrefs();
        if (key === "off" || key === "volume") {
          state.paneData = [];
          requestDraw();
        } else {
          try {
            state.paneData = await fetchIndicatorSeries(key, state.params[key]);
          } catch (_) {}
          scheduleSavePrefs();
          requestDraw();
        }
      });

      tile.appendChild(mainBtn);
      if (hasParams) {
        const editBtn = document.createElement("button");
        editBtn.className = "ind-tile-edit";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openPaneSettings(key);
        });
        tile.appendChild(editBtn);
      }
      indPaneGrid.appendChild(tile);
    }
  }

  document.getElementById("ind-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    closeAllPopups("ind");
    renderIndicatorModal();
    indModal.classList.remove("hidden");
  });
  document.getElementById("ind-close").addEventListener("click", () => indModal.classList.add("hidden"));

  const isSettingsEl = document.getElementById("ind-settings-params");
  const isColorSection = document.getElementById("ind-color-section");
  const isSwatchesEl = document.getElementById("ind-color-swatches");

  function openOverlaySettings(key, kind) {
    editingOverlayKey = key;
    editingPaneKey = null;
    document.getElementById("ind-settings-title").textContent = `${overlayLabel(key, state.params[key])} Settings`;
    isSettingsEl.innerHTML = "";
    const specs = OVERLAY_SPECS[kind] || [];
    for (const [pName, pLabel, pType, lo, hi] of specs) {
      const row = document.createElement("div");
      row.className = "param-row";
      const lbl = document.createElement("span");
      lbl.textContent = pLabel;
      const inp = document.createElement("input");
      inp.type = "number";
      inp.step = pType === "int" ? "1" : "any";
      inp.min = lo;
      inp.max = hi;
      inp.value = state.params[key][pName];
      inp.dataset.pname = pName;
      inp.dataset.ptype = pType;
      inp.dataset.lo = lo;
      inp.dataset.hi = hi;
      row.appendChild(lbl);
      row.appendChild(inp);
      isSettingsEl.appendChild(row);
    }

    if (NO_COLOR_KINDS.has(kind)) {
      isColorSection.classList.add("hidden");
      tempColor = null;
    } else {
      isColorSection.classList.remove("hidden");
      tempColor = state.colors[key];
      buildSwatchRow(isSwatchesEl, SWATCHES, (c) => {
        tempColor = c;
        highlightSwatch(isSwatchesEl, tempColor);
      }, BAND_KINDS.has(kind));
      highlightSwatch(isSwatchesEl, tempColor);
    }
    indSettingsModal.classList.remove("hidden");
  }

  function openPaneSettings(key) {
    editingPaneKey = key;
    editingOverlayKey = null;
    tempColor = null;
    document.getElementById("ind-settings-title").textContent = `${paneLabel(key, state.params[key] || {})} Settings`;
    isSettingsEl.innerHTML = "";
    const specs = PANE_DEFS[key]?.params || [];
    for (const [pName, pLabel, pType, lo, hi] of specs) {
      const row = document.createElement("div");
      row.className = "param-row";
      const lbl = document.createElement("span");
      lbl.textContent = pLabel;
      const inp = document.createElement("input");
      inp.type = "number";
      inp.step = pType === "int" ? "1" : "any";
      inp.min = lo;
      inp.max = hi;
      inp.value = state.params[key][pName];
      inp.dataset.pname = pName;
      inp.dataset.ptype = pType;
      inp.dataset.lo = lo;
      inp.dataset.hi = hi;
      row.appendChild(lbl);
      row.appendChild(inp);
      isSettingsEl.appendChild(row);
    }
    isColorSection.classList.add("hidden");
    indSettingsModal.classList.remove("hidden");
  }

  document.getElementById("ind-settings-close").addEventListener("click", () => indSettingsModal.classList.add("hidden"));
  document.getElementById("ind-settings-cancel").addEventListener("click", () => indSettingsModal.classList.add("hidden"));

  document.getElementById("ind-settings-reset").addEventListener("click", () => {
    if (editingOverlayKey) {
      const meta = OVERLAY_MAP[editingOverlayKey];
      state.params[editingOverlayKey] = { ...meta.defaults };
      if (!NO_COLOR_KINDS.has(meta.kind)) state.colors[editingOverlayKey] = meta.color;
      openOverlaySettings(editingOverlayKey, meta.kind);
    } else if (editingPaneKey) {
      state.params[editingPaneKey] = { ...PANE_DEFS[editingPaneKey].defaults };
      openPaneSettings(editingPaneKey);
    }
  });

  document.getElementById("ind-settings-apply").addEventListener("click", async () => {
    const newParams = {};
    for (const inp of isSettingsEl.querySelectorAll("input")) {
      const pName = inp.dataset.pname;
      const pType = inp.dataset.ptype;
      const lo = Number(inp.dataset.lo);
      const hi = Number(inp.dataset.hi);
      let val = Number(inp.value);
      if (!Number.isFinite(val)) val = lo;
      val = clamp(val, lo, hi);
      newParams[pName] = pType === "int" ? Math.round(val) : val;
    }

    if (editingOverlayKey) {
      const key = editingOverlayKey;
      state.params[key] = newParams;
      if (tempColor) state.colors[key] = tempColor;
      indSettingsModal.classList.add("hidden");
      renderIndicatorModal();
      scheduleSavePrefs();
      if (state.activeOverlays.has(key)) {
        try {
          state.indData[key] = await fetchIndicatorSeries(OVERLAY_MAP[key].kind, state.params[key]);
        } catch (_) {}
        scheduleSavePrefs();
        requestDraw();
      }
    } else if (editingPaneKey) {
      const key = editingPaneKey;
      state.params[key] = newParams;
      indSettingsModal.classList.add("hidden");
      renderIndicatorModal();
      scheduleSavePrefs();
      if (state.pane === key) {
        try {
          state.paneData = await fetchIndicatorSeries(key, state.params[key]);
        } catch (_) {}
        scheduleSavePrefs();
        requestDraw();
      }
    }
  });

  const drawScrollEl = document.getElementById("draw-scroll");
  const drawBtnEl = document.getElementById("draw-btn");

  function refreshDrawBtnUi() {
    const count = getDrawings().length;
    if (state.activeDrawTool) {
      drawBtnEl.className = "btn-primary";
      drawBtnEl.innerHTML = `Draw* <span class="arrow">▼</span>`;
    } else if (count > 0) {
      drawBtnEl.className = "btn-grid";
      drawBtnEl.innerHTML = `Draw(${count}) <span class="arrow">▼</span>`;
    } else {
      drawBtnEl.className = "btn-panel";
      drawBtnEl.innerHTML = `Draw <span class="arrow">▼</span>`;
    }
  }

  function renderDrawModal() {
    drawScrollEl.innerHTML = "";
    for (const cat of DRAWING_CATEGORIES) {
      const secTitle = document.createElement("div");
      secTitle.className = "section-title";
      secTitle.textContent = cat;
      drawScrollEl.appendChild(secTitle);

      const grid = document.createElement("div");
      grid.className = "draw-grid";
      for (const [toolKey, toolLabel, toolCat] of DRAWING_TOOLS) {
        if (toolCat !== cat) continue;
        const b = document.createElement("button");
        b.className = "draw-card-btn" + (state.activeDrawTool === toolKey ? " active" : "");
        b.textContent = toolLabel;
        b.addEventListener("click", () => {
          state.activeDrawTool = state.activeDrawTool === toolKey ? null : toolKey;
          state.draftPoints = [];
          state.draftPreviewPoint = null;
          refreshDrawBtnUi();
          renderDrawModal();
          if (state.activeDrawTool) {
            drawModal.classList.add("hidden");
          }
          requestDraw();
        });
        grid.appendChild(b);
      }
      drawScrollEl.appendChild(grid);
    }
  }

  document.getElementById("draw-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    closeAllPopups("draw");
    renderDrawModal();
    drawModal.classList.remove("hidden");
  });
  document.getElementById("draw-close").addEventListener("click", () => drawModal.classList.add("hidden"));

  document.getElementById("draw-clear-all").addEventListener("click", () => {
    state.drawingsBySymbol[state.symbol] = [];
    state.selectedDrawingIdx = null;
    state.activeDrawTool = null;
    state.draftPoints = [];
    state.draftPreviewPoint = null;
    refreshDrawBtnUi();
    syncQuickBar();
    renderDrawModal();
    scheduleSavePrefs();
    requestDraw();
  });

  function syncQuickBar() {
    const list = getDrawings();
    const idx = state.selectedDrawingIdx;
    if (idx === null || idx < 0 || idx >= list.length) {
      drawQuickBar.classList.add("hidden");
      return;
    }
    const d = list[idx];
    drawQuickBar.classList.remove("hidden");
    const lockBtn = document.getElementById("q-lock");
    lockBtn.textContent = d.locked ? "Unlock" : "Lock";
    lockBtn.style.background = d.locked ? "#f59e0b" : "";
    lockBtn.style.color = d.locked ? "#000" : "";
    const visBtn = document.getElementById("q-hide");
    visBtn.textContent = d.visible === false ? "Show" : "Hide";
  }

  let editingDrawingIdx = null;
  let dsColor = "#000000";
  let dsWidth = 1.0;
  let dsStyle = "Solid";

  function openDrawingSettings(idx) {
    const list = getDrawings();
    if (idx === null || idx < 0 || idx >= list.length) return;
    editingDrawingIdx = idx;
    const d = list[idx];
    dsColor = d.color || "#000000";
    dsWidth = d.width || 1.0;
    dsStyle = d.line_style || "Solid";
    const meta = DRAWING_TOOL_MAP[d.type];
    document.getElementById("ds-title").textContent = `${meta ? meta.label : d.type} Properties`;
    document.getElementById("ds-width-lbl").textContent = `Line width: ${dsWidth.toFixed(1)}`;
    document.getElementById("ds-style-lbl").textContent = `Line style: ${dsStyle}`;

    buildSwatchRow(document.getElementById("ds-swatches"), SWATCHES, (c) => {
      dsColor = c;
      highlightSwatch(document.getElementById("ds-swatches"), dsColor);
    }, false);
    highlightSwatch(document.getElementById("ds-swatches"), dsColor);
    drawSettingsModal.classList.remove("hidden");
  }

  document.getElementById("ds-close").addEventListener("click", () => drawSettingsModal.classList.add("hidden"));
  document.getElementById("ds-cancel").addEventListener("click", () => drawSettingsModal.classList.add("hidden"));

  for (const b of document.querySelectorAll("[data-w]")) {
    b.addEventListener("click", () => {
      dsWidth = Number(b.dataset.w);
      document.getElementById("ds-width-lbl").textContent = `Line width: ${dsWidth.toFixed(1)}`;
    });
  }
  for (const b of document.querySelectorAll("[data-st]")) {
    b.addEventListener("click", () => {
      dsStyle = b.dataset.st;
      document.getElementById("ds-style-lbl").textContent = `Line style: ${dsStyle}`;
    });
  }

  document.getElementById("ds-apply").addEventListener("click", () => {
    const list = getDrawings();
    if (editingDrawingIdx !== null && list[editingDrawingIdx]) {
      const d = list[editingDrawingIdx];
      d.color = dsColor;
      d.width = dsWidth;
      d.line_style = dsStyle;
      scheduleSavePrefs();
      requestDraw();
    }
    drawSettingsModal.classList.add("hidden");
  });

  document.getElementById("q-edit").addEventListener("click", () => {
    if (state.selectedDrawingIdx !== null) openDrawingSettings(state.selectedDrawingIdx);
  });
  document.getElementById("q-lock").addEventListener("click", () => {
    const list = getDrawings();
    if (state.selectedDrawingIdx !== null && list[state.selectedDrawingIdx]) {
      list[state.selectedDrawingIdx].locked = !list[state.selectedDrawingIdx].locked;
      syncQuickBar();
      scheduleSavePrefs();
      requestDraw();
    }
  });
  document.getElementById("q-hide").addEventListener("click", () => {
    const list = getDrawings();
    if (state.selectedDrawingIdx !== null && list[state.selectedDrawingIdx]) {
      const d = list[state.selectedDrawingIdx];
      d.visible = d.visible === false ? true : false;
      syncQuickBar();
      scheduleSavePrefs();
      requestDraw();
    }
  });
  document.getElementById("q-del").addEventListener("click", () => {
    const list = getDrawings();
    if (state.selectedDrawingIdx !== null && list[state.selectedDrawingIdx]) {
      list.splice(state.selectedDrawingIdx, 1);
      state.selectedDrawingIdx = null;
      refreshDrawBtnUi();
      syncQuickBar();
      scheduleSavePrefs();
      requestDraw();
    }
  });

  document.getElementById("auto-btn").addEventListener("click", () => setAutoScale(true));

  const newsBtn = document.getElementById("news-btn");
  function refreshNewsBtn() {
    newsBtn.className = state.newsEnabled ? "btn-primary" : "btn-panel";
  }
  refreshNewsBtn();
  newsBtn.addEventListener("click", () => {
    state.newsEnabled = !state.newsEnabled;
    refreshNewsBtn();
    scheduleSavePrefs();
    requestDraw();
  });

  document.getElementById("news-close").addEventListener("click", () => newsModal.classList.add("hidden"));
  newsModal.addEventListener("click", (e) => {
    if (e.target === newsModal) newsModal.classList.add("hidden");
  });

  document.getElementById("fs-btn").addEventListener("click", requestFullview);

  const bgDotBtn = document.getElementById("bg-dot-btn");
  const bgSwatchesEl = document.getElementById("bg-swatches");
  const bgH = document.getElementById("bg-h");
  const bgS = document.getElementById("bg-s");
  const bgV = document.getElementById("bg-v");
  const bgHexVal = document.getElementById("bg-hex-val");
  let bgBeforeOpen = null;

  function syncHsvSlidersFromHex(hex) {
    const [r, g, b] = hexToRgb(hex);
    const [h, s, v] = rgbToHsv(r, g, b);
    bgH.value = Math.round(h * 360);
    bgS.value = Math.round(s * 100);
    bgV.value = Math.round(v * 100);
    bgHexVal.textContent = hex.toUpperCase();
  }

  function applyHsvFromSliders() {
    const [r, g, b] = hsvToRgb(Number(bgH.value) / 360, Number(bgS.value) / 100, Number(bgV.value) / 100);
    const hex = rgbToHex(r, g, b);
    state.bgCustom = true;
    applyTheme(hex);
    bgHexVal.textContent = hex.toUpperCase();
    updatePriceHeader();
    requestDraw();
  }

  buildSwatchRow(bgSwatchesEl, BG_PRESETS, (col) => {
    state.bgCustom = true;
    applyTheme(col);
    syncHsvSlidersFromHex(col);
    updatePriceHeader();
    requestDraw();
  }, false);

  bgH.addEventListener("input", applyHsvFromSliders);
  bgS.addEventListener("input", applyHsvFromSliders);
  bgV.addEventListener("input", applyHsvFromSliders);

  bgDotBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const wasHidden = bgPanel.classList.contains("hidden");
    closeAllPopups("bg");
    if (wasHidden) {
      bgBeforeOpen = { bg: THEME.bg, custom: state.bgCustom };
      syncHsvSlidersFromHex(THEME.bg);
      bgPanel.classList.remove("hidden");
    } else {
      bgPanel.classList.add("hidden");
    }
  });

  document.getElementById("bg-cancel").addEventListener("click", () => {
    if (bgBeforeOpen) {
      state.bgCustom = bgBeforeOpen.custom;
      applyTheme(bgBeforeOpen.bg);
      updatePriceHeader();
      requestDraw();
    }
    bgPanel.classList.add("hidden");
  });

  document.getElementById("bg-apply").addEventListener("click", () => {
    bgPanel.classList.add("hidden");
    scheduleSavePrefs();
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".dropdown-wrap")) tfMenu.classList.add("hidden");
    if (!e.target.closest("#bg-panel") && !e.target.closest("#bg-dot-btn")) {
      if (!bgPanel.classList.contains("hidden")) {
        bgPanel.classList.add("hidden");
        scheduleSavePrefs();
      }
    }
  });

  for (const m of [coinModal, indModal, drawModal, indSettingsModal, drawSettingsModal]) {
    m.addEventListener("click", (e) => {
      if (e.target === m) m.classList.add("hidden");
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (state.activeDrawTool) {
        state.activeDrawTool = null;
        state.draftPoints = [];
        state.draftPreviewPoint = null;
        refreshDrawBtnUi();
        requestDraw();
        return;
      }
      closeAllPopups(null);
    } else if ((e.key === "Delete" || e.key === "Backspace") && document.activeElement.tagName !== "INPUT") {
      const list = getDrawings();
      if (state.selectedDrawingIdx !== null && list[state.selectedDrawingIdx]) {
        list.splice(state.selectedDrawingIdx, 1);
        state.selectedDrawingIdx = null;
        refreshDrawBtnUi();
        syncQuickBar();
        scheduleSavePrefs();
        requestDraw();
      }
    }
  });

  // =====================================================================
  // 10. Pointer / Touch / Wheel Pan, Pinch Zoom & Drawing Interaction
  // =====================================================================
  let mode = null; // 'pan' | 'scale_y' | 'pinch' | 'drag_draw'
  let dragStartX = 0, dragStartY = 0;
  let dragMovedPx = false;
  let panStartRightIdx = 0;
  let scaleStartRange = null;
  let pinchStartDist = 0;
  let pinchStartViewCount = 80;
  let pinchStartMidBar = 0;
  let pinchStartRightOffset = 0;
  let activeTouches = new Map();

  function hitTestDrawing(px, py, g) {
    const list = getDrawings();
    const tol = 14 * state.uiScale;
    const ptTol = 16 * state.uiScale;

    const checkSingle = (idx) => {
      const d = list[idx];
      if (!d || d.visible === false || !Array.isArray(d.points) || d.points.length === 0) return null;
      const pts = d.points.map((p) => [timeToX(p.time, g), priceToY(p.price, g)]);
      for (let k = 0; k < pts.length; k++) {
        if (Math.hypot(px - pts[k][0], py - pts[k][1]) <= ptTol) {
          return { index: idx, anchorIndex: k };
        }
      }
      const [sx, sy] = pts[0];
      if (d.type === "hline" && Math.abs(py - sy) <= tol) return { index: idx, anchorIndex: null };
      if (d.type === "hray" && px >= sx - tol && Math.abs(py - sy) <= tol) return { index: idx, anchorIndex: null };
      if (d.type === "vline" && Math.abs(px - sx) <= tol) return { index: idx, anchorIndex: null };
      if (d.type === "crossline" && (Math.abs(px - sx) <= tol || Math.abs(py - sy) <= tol)) return { index: idx, anchorIndex: null };

      if (["rectangle", "gann_box", "gann_square", "gann_square_fixed", "price_range", "date_range", "date_price_range", "long_pos", "short_pos", "pos_forecast", "fixed_vol_profile"].includes(d.type) && pts.length >= 2) {
        const [ax, ay] = pts[0], [bx, by] = pts[1];
        if (px >= Math.min(ax, bx) - tol && px <= Math.max(ax, bx) + tol && py >= Math.min(ay, by) - tol && py <= Math.max(ay, by) + tol) {
          return { index: idx, anchorIndex: null };
        }
      }
      for (let k = 0; k < pts.length - 1; k++) {
        const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
        const dx = bx - ax, dy = by - ay;
        const den = dx * dx + dy * dy;
        const t = den <= 1e-9 ? 0 : clamp(((px - ax) * dx + (py - ay) * dy) / den, 0, 1);
        if (Math.hypot(px - (ax + t * dx), py - (ay + t * dy)) <= tol) {
          return { index: idx, anchorIndex: null };
        }
      }
      return null;
    };

    if (state.selectedDrawingIdx !== null && state.selectedDrawingIdx >= 0 && state.selectedDrawingIdx < list.length) {
      const selHit = checkSingle(state.selectedDrawingIdx);
      if (selHit) return selHit;
    }

    for (let i = list.length - 1; i >= 0; i--) {
      const hit = checkSingle(i);
      if (hit) return hit;
    }
    return { index: null, anchorIndex: null };
  }

  function hitTestNews(px, py) {
    if (!state.newsEnabled) return null;
    for (let i = state.newsHitboxes.length - 1; i >= 0; i--) {
      const hb = state.newsHitboxes[i];
      if (Math.hypot(px - hb.cx, py - hb.cy) <= hb.r) {
        return hb.item;
      }
    }
    return null;
  }

  function openNewsModal(item) {
    if (!item) return;
    closeAllPopups("news-modal");
    const sent = (item.sentiment || "NEUTRAL").toUpperCase();
    const pill = document.getElementById("news-badge-pill");
    pill.textContent = sent;
    pill.style.background = sent === "BULLISH" ? GREEN : ((sent === "BEARISH" || sent === "HIGH IMPACT") ? RED : THEME.muted);

    document.getElementById("news-modal-title").textContent = item.source || "Market News";
    const localPhStr = Number.isFinite(Number(item.timestamp)) && Number(item.timestamp) > 0 ? formatUtc8Full(Number(item.timestamp)) : "";
    const rawTimeStr = item.time_str || "";
    const timeDisplay = localPhStr && rawTimeStr ? `${localPhStr} (${rawTimeStr})` : (localPhStr || rawTimeStr);
    document.getElementById("news-meta-text").textContent =
      `${item.source || ""}${item.source && timeDisplay ? " • " : ""}${timeDisplay}`;
    document.getElementById("news-headline").textContent = item.title || "";
    document.getElementById("news-details-text").textContent = item.details || "";

    const mediaBox = document.getElementById("news-media-box");
    mediaBox.innerHTML = "";
    if (item.image_url) {
      const img = document.createElement("img");
      img.src = item.image_url;
      img.alt = item.title || "News";
      img.onerror = () => { mediaBox.textContent = item.badge || "NEWS"; };
      mediaBox.appendChild(img);
    } else {
      mediaBox.textContent = item.badge || "NEWS";
    }
    newsModal.classList.remove("hidden");
  }

  function handleChartTap(px, py, g) {
    const newsHit = hitTestNews(px, py);
    if (newsHit) {
      openNewsModal(newsHit);
      return;
    }

    if (state.activeDrawTool) {
      const toolKey = state.activeDrawTool;
      const meta = DRAWING_TOOL_MAP[toolKey] || { pts: 2 };
      const clickTime = xToTime(px, g);
      const clickPrice = yToPrice(py, g);
      state.draftPoints.push({ time: clickTime, price: clickPrice });

      const singlePointTools = new Set([
        "hline", "hray", "vline", "crossline", "anchored_vwap",
        "text", "note", "anchored_note", "signpost", "price_label", "arrow_marker", "flag_mark"
      ]);
      const needed = singlePointTools.has(toolKey) ? 1 : (meta.pts || 2);

      if (state.draftPoints.length >= needed) {
        const list = getDrawings();
        const newDrawing = {
          id: `d_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: toolKey,
          points: state.draftPoints.slice(0, needed),
          color: "#000000",
          width: 1.0,
          line_style: "Solid",
          locked: false,
          visible: true,
        };
        list.push(newDrawing);
        state.selectedDrawingIdx = list.length - 1;
        state.activeDrawTool = null;
        state.draftPoints = [];
        state.draftPreviewPoint = null;
        refreshDrawBtnUi();
        syncQuickBar();
        scheduleSavePrefs();
      }
      requestDraw();
      return;
    }

    if (!dragMovedPx) {
      const hit = hitTestDrawing(px, py, g);
      if (hit.index !== null) {
        const alreadySelected = state.selectedDrawingIdx === hit.index;
        state.selectedDrawingIdx = hit.index;
        syncQuickBar();
        if (alreadySelected) {
          openDrawingSettings(hit.index);
        }
        requestDraw();
        return;
      } else if (state.selectedDrawingIdx !== null) {
        state.selectedDrawingIdx = null;
        syncQuickBar();
        requestDraw();
        return;
      }
    }

    if (state.candles.length > 0) {
      const slot = getSlot(g);
      const idx = clamp(Math.round(xToBar(px, g)), 0, state.candles.length - 1);
      if (state.crosshairActive && state.crosshairIndex === idx) {
        state.crosshairActive = false;
        state.crosshairIndex = null;
      } else {
        state.crosshairActive = true;
        state.crosshairIndex = idx;
        state.crosshairY = clamp(py, g.priceTop, g.priceBottom);
      }
      requestDraw();
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    closeAllPopups(null);
    canvas.setPointerCapture(e.pointerId);
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const rect = chartContainer.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const g = getGeometry();

    if (activeTouches.size >= 2) {
      const pts = Array.from(activeTouches.values());
      pinchStartDist = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      pinchStartViewCount = state.viewCount;
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      pinchStartMidBar = xToBar(midX, g);
      pinchStartRightOffset = (g.right - midX) / Math.max(getSlot(g), 1e-6);
      mode = "pinch";
      return;
    }

    dragStartX = px;
    dragStartY = py;
    dragMovedPx = false;

    if (state.activeDrawTool) {
      state.draftPreviewPoint = { time: xToTime(px, g), price: yToPrice(py, g) };
      mode = "pan";
      panStartRightIdx = state.rightIdx;
      requestDraw();
      return;
    }

    const hit = hitTestDrawing(px, py, g);
    const list = getDrawings();
    if (hit.index !== null && list[hit.index] && !list[hit.index].locked) {
      state.selectedDrawingIdx = hit.index;
      state.draggingAnchorIdx = hit.anchorIndex;
      state.dragLastTime = xToTime(px, g);
      state.dragLastPrice = yToPrice(py, g);
      syncQuickBar();
      mode = "drag_draw";
      requestDraw();
      return;
    }

    if (px >= g.right) {
      if (state.autoScale && state.range) {
        [state.manLow, state.manHigh] = state.range;
        state.autoScale = false;
        refreshAutoBtn();
      }
      scaleStartRange = state.manLow !== null && state.manHigh !== null ? [state.manLow, state.manHigh] : state.range;
      mode = "scale_y";
      return;
    }

    mode = "pan";
    panStartRightIdx = state.rightIdx;
  });

  canvas.addEventListener("pointermove", (e) => {
    const rect = chartContainer.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const g = getGeometry();

    if (activeTouches.has(e.pointerId)) {
      activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (mode === "pinch" && activeTouches.size >= 2) {
      const pts = Array.from(activeTouches.values());
      const dist = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      state.viewCount = pinchStartViewCount * (pinchStartDist / dist);
      clampView();
      const newSlot = getSlot(g);
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      state.rightIdx = pinchStartMidBar - 0.5 + (g.right - midX) / Math.max(newSlot, 1e-6) - (pinchStartRightOffset - (g.right - midX) / Math.max(pinchStartViewCount ? g.width / pinchStartViewCount : newSlot, 1e-6));
      clampView();
      requestDraw();
      return;
    }

    if (Math.hypot(px - dragStartX, py - dragStartY) > 5) {
      dragMovedPx = true;
    }

    if (state.activeDrawTool && state.draftPoints.length > 0) {
      state.draftPreviewPoint = { time: xToTime(px, g), price: yToPrice(py, g) };
      requestDraw();
    }

    if (state.crosshairActive) {
      state.crosshairIndex = clamp(Math.round(xToBar(px, g)), 0, Math.max(0, state.candles.length - 1));
      state.crosshairY = clamp(py, g.priceTop, g.priceBottom);
      requestDraw();
    }

    if (mode === "drag_draw") {
      const list = getDrawings();
      const d = list[state.selectedDrawingIdx];
      if (!d || d.locked) return;
      const curT = xToTime(px, g);
      const curP = yToPrice(py, g);
      if (state.draggingAnchorIdx !== null && d.points[state.draggingAnchorIdx]) {
        d.points[state.draggingAnchorIdx] = { time: curT, price: curP };
      } else {
        const dt = curT - state.dragLastTime;
        const dp = curP - state.dragLastPrice;
        for (const pt of d.points) {
          pt.time += dt;
          pt.price += dp;
        }
      }
      state.dragLastTime = curT;
      state.dragLastPrice = curP;
      requestDraw();
      return;
    }

    if (mode === "scale_y" && scaleStartRange) {
      const [sLo, sHi] = scaleStartRange;
      const factor = Math.exp((py - dragStartY) * 0.01);
      const mid = (sLo + sHi) / 2;
      const half = ((sHi - sLo) / 2) * factor;
      setManualRange(mid - half, mid + half);
      return;
    }

    if (mode === "pan") {
      const deltaBars = (px - dragStartX) / Math.max(getSlot(g), 1e-6);
      state.rightIdx = panStartRightIdx + deltaBars;
      clampView();
      updateStatusText();
      requestDraw();
    }
  });

  function endPointer(e) {
    if (activeTouches.has(e.pointerId)) {
      activeTouches.delete(e.pointerId);
    }
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}

    const rect = chartContainer.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const g = getGeometry();

    if (mode === "pan" || mode === "drag_draw") {
      if (!dragMovedPx && activeTouches.size === 0) {
        handleChartTap(px, py, g);
      } else if (mode === "drag_draw") {
        scheduleSavePrefs();
      }
    }
    if (mode === "pan" || mode === "pinch") {
      scheduleSavePrefs();
    }

    if (activeTouches.size === 0) {
      mode = null;
      state.draggingAnchorIdx = null;
      scaleStartRange = null;
    }
  }

  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  canvas.addEventListener("dblclick", (e) => {
    const rect = chartContainer.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const g = getGeometry();
    if (px >= g.right) {
      setAutoScale(true);
    } else {
      const hit = hitTestDrawing(px, py, g);
      if (hit.index !== null) {
        state.selectedDrawingIdx = hit.index;
        syncQuickBar();
        openDrawingSettings(hit.index);
      }
    }
  });

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const rect = chartContainer.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const g = getGeometry();

    if (px >= g.right) {
      scalePriceAxis(e.deltaY > 0 ? 1.12 : 0.89);
      return;
    }

    const anchorBar = xToBar(px, g);
    const zoomFactor = e.deltaY > 0 ? 1.15 : 0.87;
    state.viewCount *= zoomFactor;
    clampView();
    const newSlot = getSlot(g);
    state.rightIdx = anchorBar - 0.5 + (g.right - px) / Math.max(newSlot, 1e-6);
    clampView();
    updateStatusText();
    requestDraw();
    scheduleSavePrefs();
  }, { passive: false });

  // =====================================================================
  // 11. Startup Sequence
  // =====================================================================
  positionSuperCoinTable();
  syncSuperCoinUi();
  updateResponsiveScale();
  refreshAutoBtn();
  refreshDrawBtnUi();
  syncQuickBar();
  loadContracts();
  loadInitialData(!loadedFromSync || state.candles.length === 0);
})();
