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

  function formatTimeLabel(tsSec, isDaily) {
    const d = new Date(tsSec * 1000);
    const yyyy = d.getUTCFullYear();
    const yy = String(yyyy).slice(-2);
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    if (isDaily) return `${yyyy}-${mm}-${dd}`;
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const mi = String(d.getUTCMinutes()).padStart(2, "0");
    return `${yy}-${mm}-${dd} ${hh}:${mi}`;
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

    // Restored viewport state from storage
    restoredView: null, // { viewCount, rightTs, following, autoScale, manLow, manHigh }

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
    indData: {},     // key -> [{time, ...}]
    paneData: [],    // [{time, ...}]

    lastPrice: null,
    lastTickTime: 0,

    newsEnabled: true,
    rawNewsItems: [],
    newsItems: [],
    newsMarkers: [], // [{ time, items: [...] }]
    newsHitboxes: [],

    crosshairActive: false,
    crosshairIndex: null,
    crosshairY: 0,

    // Drawings keyed by symbol: { [symbol]: [ { type, points: [{time, price}], color, width, line_style, visible, locked } ] }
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

  // Fast deterministic integrity signature + masked envelope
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
      savePrefs();
    }, 250);
  }

  function savePrefs() {
    let sealed = null;
    try {
      sealed = sealPayload(buildSnapshotObject(true));
      localStorage.setItem(PREFS_KEY, sealed);
    } catch (_) {
      // If quota exceeded with 600 candles, fall back to compact settings + drawings snapshot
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

    // Hydrate cached candles, indicators, news & viewport immediately so reopen renders without waiting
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
          // Inline timestamp-to-bar resolution before helper declarations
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
  // 5. Canvas & Responsive Geometry + Time <-> Bar Coordinate Mapping (Fix #2)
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

  // Convert fractional bar index <-> Unix timestamp (in seconds) across all timeframes & future bars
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
    // Binary search for candle interval [i, i+1] containing ts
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
  // 6. Scale Mode & News Mapping (Fix #5: Timestamp-anchored, fixed Y)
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

  // Group news items by aligned timeframe bucket timestamp so they anchor directly to timeToX(ts)
  function mapNewsToBars() {
    state.newsItems = selectCurrentAndFutureNews(state.rawNewsItems, 5);
    state.newsMarkers = [];
    if (state.newsItems.length === 0) return;

    const tfSec = INTERVAL_SECONDS[state.interval] || 900;
    const buckets = new Map();
    for (const item of state.newsItems) {
      // Align timestamp to the start of its timeframe interval (and preserve exact timestamp for future events)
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

    // Convert timestamp & price anchors to screen X & Y dynamically per timeframe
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

    // Price range calculation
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

    // Horizontal grid lines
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
    // Bottom time separator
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

    // ----- Clipped Price Area (Candles, Overlays, News Markers, Drawings) -----
    ctx.save();
    ctx.beginPath();
    ctx.rect(g.left, g.priceTop, g.width + 1, g.priceHeight);
    ctx.clip();

    // Candlesticks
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

    // Active Overlay Indicators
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

    // Fix #5: News & Macro Event Circle Badges (12-hr PH time, fitted black text, urgent gradient blink)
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
          return { core: "#22c55e", mid: "#16a34a", edge: "#15803d" }; // Green urgent gradient
        }
        if (sent === "BEARISH" || /\b(bearish|crash|dump|plunge|drop|miss|hawkish|liquidation|breakdown)\b/.test(combined)) {
          return { core: "#ef4444", mid: "#dc2626", edge: "#b91c1c" }; // Red urgent gradient
        }
        return { core: "#fde047", mid: "#facc15", edge: "#eab308" }; // Yellow urgent gradient
      };

      const formatPh12h = (tsSec) => {
        // Philippines is UTC+8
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

        // Subtle vertical anchor guide line from badge down to the timestamp on the time axis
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

          // Pulsing gradient outer halo
          const haloGrad = ctx.createRadialGradient(cx, fixedCy, rCircle * 0.35, cx, fixedCy, haloRadius);
          haloGrad.addColorStop(0, hexWithAlpha(pal.core, outerAlpha));
          haloGrad.addColorStop(0.6, hexWithAlpha(pal.mid, outerAlpha * 0.75));
          haloGrad.addColorStop(1, hexWithAlpha(pal.edge, 0));
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(cx, fixedCy, haloRadius, 0, Math.PI * 2);
          ctx.fill();

          // Gradient blinking circle body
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

        // Fit badge text strictly inside the circle in black ink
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

    // Drawings inside clipped chart area (rendered via timestamp + price anchors)
    const curDrawings = getDrawings();
    curDrawings.forEach((d, idx) => drawSingleDrawing(d, g, idx === state.selectedDrawingIdx));
    if (state.activeDrawTool && state.draftPoints.length > 0) {
      const pts = [...state.draftPoints];
      if (state.draftPreviewPoint) pts.push(state.draftPreviewPoint);
      drawSingleDrawing({ type: state.activeDrawTool, points: pts, color: "#000000", width: 1.0, line_style: "Solid" }, g, true);
    }

    ctx.restore(); // End price area clip

    // ----- Current Price Dashed Line -----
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

    // ----- Trackpad-style X/Y Drawing Placement Crosshair -----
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

    // ----- Interactive Touch/Mouse Crosshair -----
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

    // ----- Right Price Axis Labels -----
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

    // ----- Bottom Time Axis Labels (supports both historical and future timestamps) -----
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

    // ----- Live Price Tag + Candle-Close Countdown Tag -----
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

    const tfSec = state.interval === "Month1" ? null : INTERVAL_SECONDS[state.interval];
    const nowSec = Math.floor(Date.now() / 1000);
    if (tfSec) {
      const closeIn = lastC.time + tfSec - nowSec;
      const timerH = 16 * s;
      ctx.fillStyle = lastColor;
      ctx.fillRect(axisX, tagY + tagH, tagW, timerH);
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.round(9 * s)}px system-ui, sans-serif`;
      ctx.fillText(fmtCountdown(closeIn), axisX + tagW / 2, tagY + tagH + timerH / 2);
    }

    // ----- Next Upcoming News Countdown Tag (top of price axis) -----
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

    // ----- Top-Left OHLC Readout & Indicator Legend -----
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

    // ----- Lower Pane Value Label -----
    if (g.paneOn) {
      let pTxt = "";
      if (state.pane === "volume") {
        pTxt = `Vol  ${formatVolume(barC.volume)}`;
      } else {
        const name = paneLabel(state.pane, state.params[state.pane]);
        const spec = PANE_DRAW[state.pane];
        const row = rowAt(state.paneData, j);
        const vals = [];
        if (spec && row) {
          for (const [n] of spec.lines) if (row[n] != null && Number.isFinite(row[n])) vals.push(fmtNum(row[n]));
          if (spec.hist && row[spec.hist] != null && Number.isFinite(row[spec.hist])) vals.push(fmtNum(row[spec.hist]));
        }
        pTxt = name + (vals.length ? "  " + vals.join("  ") : "");
      }
      ctx.fillStyle = THEME.muted;
      ctx.font = `${Math.round(9 * s)}px system-ui, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(pTxt, g.left + 4, g.paneTop + 2);
    }
  }

  // =====================================================================
  // 8. Touch, Trackpad, Mouse Wheel & Fling Physics (Fix #3: Full Touch Y-Pan & Pinch)
  // =====================================================================
  const activePointers = new Map();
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
      list.push({
        type: state.activeDrawTool,
        points: state.draftPoints.slice(0, reqPts),
        color: "#000000",
        width: 1.0,
        line_style: "Solid",
        visible: true,
        locked: false,
      });
      state.selectedDrawingIdx = list.length - 1;
      state.draftPoints = [];
      state.activeDrawTool = null;
      state.drawCursorPos = null;
      updateDrawingQuickBar();
      savePrefs();
    }
    requestDraw();
  }

  function findDrawingAt(x, y, g) {
    const tol = 16 * state.uiScale;
    const list = getDrawings();
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      if (d.visible === false) continue;
      const pts = (d.points || []).map((p) => [timeToX(p.time, g), priceToY(p.price, g)]);
      for (let a = 0; a < pts.length; a++) {
        if (Math.hypot(x - pts[a][0], y - pts[a][1]) <= 22 * state.uiScale) return [i, a];
      }
      for (let k = 0; k < pts.length - 1; k++) {
        const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
        const dx = bx - ax, dy = by - ay;
        const den = dx * dx + dy * dy;
        const t = den <= 1e-9 ? 0 : clamp(((x - ax) * dx + (y - ay) * dy) / den, 0, 1);
        if (Math.hypot(x - (ax + t * dx), y - (ay + t * dy)) <= tol) return [i, null];
      }
      if (pts.length >= 1) {
        const tType = d.type;
        if (tType === "hline" && Math.abs(y - pts[0][1]) <= tol) return [i, null];
        if (tType === "hray" && x >= pts[0][0] - tol && Math.abs(y - pts[0][1]) <= tol) return [i, null];
        if (tType === "vline" && Math.abs(x - pts[0][0]) <= tol) return [i, null];
        if (tType === "crossline" && (Math.abs(x - pts[0][0]) <= tol || Math.abs(y - pts[0][1]) <= tol)) return [i, null];
      }
    }
    return [null, null];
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

    // Handle Price Axis vertical finger/mouse drag FIRST (before activePointers check)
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
      if (Math.hypot(x - tapStartPos[0], y - tapStartPos[1]) > 4 * state.uiScale) {
        state.dragMoved = true;
      }
      const obj = list[state.selectedDrawingIdx];
      if (!obj || obj.locked) return;
      const g = getGeometry();
      const curTime = xToTime(x, g);
      const curPrice = yToPrice(y, g);
      const pts = obj.points || [];
      if (state.draggingAnchorIdx !== null && pts[state.draggingAnchorIdx]) {
        pts[state.draggingAnchorIdx].time = curTime;
        pts[state.draggingAnchorIdx].price = curPrice;
      } else {
        const dTime = curTime - state.dragLastTime;
        const dPrice = curPrice - state.dragLastPrice;
        state.dragLastTime = curTime;
        state.dragLastPrice = curPrice;
        for (const pt of pts) {
          pt.time += dTime;
          pt.price += dPrice;
        }
      }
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
    // Generous touch hit-target on the price axis so Android tablet fingers easily grab it
    const axisHitPad = e.pointerType === "touch" ? 16 * state.uiScale : 4;
    const onAxis = x >= (g.right - axisHitPad) && y <= g.priceBottom;

    if (onAxis) {
      if (!state.range) return;
      const nowMs = performance.now();
      if (nowMs - lastAxisTapT < 320) {
        setAutoScale(true);
        lastAxisTapT = 0;
        return;
      }
      lastAxisTapT = nowMs;
      axisPointerId = e.pointerId;
      axisY0 = y;
      axisRange0 = [...state.range];
      return;
    }

    stopFling();
    const list = getDrawings();
    if (activePointers.size === 0) {
      if (state.activeDrawTool) {
        if (e.pointerType !== "mouse") touchMode = true;
        if (!state.drawCursorPos) {
          state.drawCursorPos = [(g.left + g.right) * 0.5, (g.priceTop + g.priceBottom) * 0.5];
        }
        cursorPress = { id: e.pointerId, start: [x, y], last: [x, y], moved: false };
        activePointers.set(e.pointerId, [x, y]);
        return;
      }
      if (list.length > 0) {
        const [hitIdx, anchorIdx] = findDrawingAt(x, y, g);
        if (hitIdx !== null) {
          state.wasAlreadySelected = state.selectedDrawingIdx === hitIdx;
          state.selectedDrawingIdx = hitIdx;
          state.draggingAnchorIdx = anchorIdx;
          state.dragMoved = false;
          tapStartPos = [x, y];
          tapStartT = performance.now() / 1000;
          state.draggingDrawing = true;
          state.dragLastTime = xToTime(x, g);
          state.dragLastPrice = yToPrice(y, g);
          updateDrawingQuickBar();
          activePointers.set(e.pointerId, [x, y]);
          requestDraw();
          return;
        }
        if (state.selectedDrawingIdx !== null) {
          state.selectedDrawingIdx = null;
          updateDrawingQuickBar();
          requestDraw();
        }
      }
    }

    activePointers.set(e.pointerId, [x, y]);
    if (activePointers.size === 1) {
      tapStartPos = [x, y];
      tapStartT = performance.now() / 1000;
      dragLastX = x;
      dragLastY = y;
      startX = x;
      startY = y;
      startInPrice = y <= g.priceBottom;
      vel = 0;
      lastMoveT = performance.now() / 1000;
      vdrag = false;
      state.crosshairIndex = clamp(Math.round(xToBar(x, g)), 0, state.candles.length - 1);
      state.crosshairY = clamp(y, g.priceTop, g.priceBottom);
      state.crosshairActive = true;
      requestDraw();
    } else if (activePointers.size === 2) {
      const [a, b] = Array.from(activePointers.values());
      pinchDist0 = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
      pinchCount0 = state.viewCount;
      const midX = (a[0] + b[0]) / 2;
      pinchAnchor = state.rightIdx + 0.5 - (g.right - midX) / getSlot(g);
      pinchSpanY0 = Math.abs(a[1] - b[1]);
      pinchPrice0 = state.range ? [...state.range] : null;
    }
  });

  function endPointer(e) {
    try {
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    } catch (_) {}
    const [x, y] = localXY(e);
    if (cursorPress && e.pointerId === cursorPress.id) {
      const wasMoved = cursorPress.moved;
      cursorPress = null;
      activePointers.delete(e.pointerId);
      if (state.activeDrawTool && !wasMoved) commitCursorAnchor();
      else requestDraw();
      return;
    }
    if (state.draggingDrawing) {
      const wasMoved = state.dragMoved;
      const wasSel = state.wasAlreadySelected;
      const selIdx = state.selectedDrawingIdx;
      state.draggingDrawing = false;
      state.draggingAnchorIdx = null;
      state.dragMoved = false;
      activePointers.delete(e.pointerId);
      if (wasMoved) savePrefs();
      requestDraw();
      if (!wasMoved && wasSel && selIdx !== null) {
        openDrawingSettingsModal(selIdx);
      }
      return;
    }
    if (e.pointerId === axisPointerId) {
      axisPointerId = null;
      axisRange0 = null;
      savePrefs();
      return;
    }
    activePointers.delete(e.pointerId);
    if (activePointers.size === 1) {
      const [lx, ly] = Array.from(activePointers.values())[0];
      dragLastX = lx;
      dragLastY = ly;
    } else if (activePointers.size === 0) {
      const moved = Math.hypot(x - tapStartPos[0], y - tapStartPos[1]);
      const elapsed = performance.now() / 1000 - tapStartT;
      let tappedNews = null;
      if (!vdrag && moved < 10 * state.uiScale && elapsed < 0.45) {
        for (let i = state.newsHitboxes.length - 1; i >= 0; i--) {
          const hb = state.newsHitboxes[i];
          if (Math.hypot(x - hb.cx, y - hb.cy) <= hb.r) {
            tappedNews = hb.item;
            break;
          }
        }
      }
      const doFling = !vdrag && !tappedNews && Math.abs(vel) > 2.0 && (performance.now() / 1000 - lastMoveT) < 0.12;
      vdrag = false;
      state.crosshairActive = false;
      scheduleSavePrefs();
      requestDraw();
      if (tappedNews) openNewsModal(tappedNews);
      else if (doFling) startFling();
    }
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (state.activeDrawTool) {
        state.activeDrawTool = null;
        state.draftPoints = [];
        state.drawCursorPos = null;
        requestDraw();
      } else if (state.selectedDrawingIdx !== null) {
        state.selectedDrawingIdx = null;
        updateDrawingQuickBar();
        requestDraw();
      }
    } else if ((e.key === "Delete" || e.key === "Backspace") && state.selectedDrawingIdx !== null && document.activeElement.tagName !== "INPUT") {
      getDrawings().splice(state.selectedDrawingIdx, 1);
      state.selectedDrawingIdx = null;
      updateDrawingQuickBar();
      savePrefs();
      requestDraw();
    }
  });

  // =====================================================================
  // 9. API Data Fetching (Candles, Older History, Ticker, Indicators, News)
  // =====================================================================
  const statusLabel = document.getElementById("status-label");
  const priceLabel = document.getElementById("price-label");

  async function loadContracts() {
    try {
      const res = await fetch("/api/contracts");
      const data = await res.json();
      if (Array.isArray(data.coins) && data.coins.length > 0) {
        state.coins = data.coins;
        state.coinsOk = !!data.ok;
      }
    } catch (_) {}
    state.coinsLoading = false;
    const cur = state.symbol.replace("_", "") + ".P";
    document.getElementById("coin-btn").innerHTML = `${cur} <span class="arrow">▼</span>`;
  }

  async function loadLogo() {
    const base = state.symbol.split("_")[0];
    const badge = document.getElementById("coin-logo-badge");
    const img = document.getElementById("coin-logo-img");
    const box = document.getElementById("coin-logo");
    badge.textContent = base.slice(0, 3);
    badge.classList.remove("hidden");
    img.classList.add("hidden");
    const hue = Array.from(base).reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360;
    box.style.background = `hsl(${hue}, 55%, 45%)`;

    try {
      const res = await fetch(`/api/logo?base=${encodeURIComponent(base)}`);
      const data = await res.json();
      if (data.url) {
        img.onload = () => {
          badge.classList.add("hidden");
          img.classList.remove("hidden");
          box.style.background = "transparent";
        };
        img.src = data.url;
      }
    } catch (_) {}
  }

  function computeLocalFallbackIndicator(kind, params, candles) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    const n = candles.length;
    const closes = candles.map((c) => c.close);
    if (kind === "ema" || kind === "dema" || kind === "tema") {
      const period = Math.max(1, parseInt(params.period, 10) || 20);
      const k = 2 / (period + 1);
      let ema = closes[0];
      return candles.map((c, idx) => {
        ema = idx === 0 ? c.close : c.close * k + ema * (1 - k);
        return { time: c.time, v: ema };
      });
    }
    if (kind === "sma" || kind === "linreg" || kind === "mcginley") {
      const period = Math.max(1, parseInt(params.period, 10) || 20);
      let sum = 0;
      return candles.map((c, idx) => {
        sum += c.close;
        if (idx >= period) sum -= candles[idx - period].close;
        const len = Math.min(idx + 1, period);
        return { time: c.time, v: sum / len };
      });
    }
    if (kind === "bb" || kind === "keltner" || kind === "donchian" || kind === "regchan" || kind === "chandelier") {
      const period = Math.max(2, parseInt(params.period, 10) || 20);
      const mult = Number(params.mult) || 2.0;
      return candles.map((c, idx) => {
        const sIdx = Math.max(0, idx - period + 1);
        const slice = closes.slice(sIdx, idx + 1);
        const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
        const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / slice.length;
        const sd = Math.sqrt(variance);
        return { time: c.time, mid: mean, up: mean + mult * sd, low: mean - mult * sd };
      });
    }
    if (kind === "supertrend") {
      const period = Math.max(1, parseInt(params.period, 10) || 10);
      const mult = Number(params.mult) || 3.0;
      return candles.map((c, idx) => {
        const sIdx = Math.max(0, idx - period + 1);
        const slice = candles.slice(sIdx, idx + 1);
        const mean = slice.reduce((a, b) => a + b.close, 0) / slice.length;
        const avgRange = slice.reduce((a, b) => a + (b.high - b.low), 0) / slice.length;
        const band = mean - mult * avgRange;
        return { time: c.time, up: c.close >= band ? band : null, dn: c.close < band ? band : null };
      });
    }
    if (kind === "vwap") {
      let cumPV = 0, cumV = 0;
      return candles.map((c) => {
        const tp = (c.high + c.low + c.close) / 3;
        const vol = Number.isFinite(c.volume) && c.volume > 0 ? c.volume : 1;
        cumPV += tp * vol;
        cumV += vol;
        return { time: c.time, v: cumPV / cumV };
      });
    }
    return candles.map((c) => ({ time: c.time, v: c.close }));
  }

  function computeLocalFallbackPane(kind, params, candles) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    if (kind === "rsi" || kind === "stochrsi" || kind === "mfi" || kind === "uo" || kind === "cmo") {
      const period = Math.max(2, parseInt(params.period || params.rsi_len, 10) || 14);
      let avgGain = 0, avgLoss = 0;
      return candles.map((c, idx) => {
        if (idx === 0) return { time: c.time, v: 50, k: 50, d: 50 };
        const diff = c.close - candles[idx - 1].close;
        const gain = Math.max(0, diff);
        const loss = Math.max(0, -diff);
        if (idx <= period) {
          avgGain += gain / period;
          avgLoss += loss / period;
        } else {
          avgGain = (avgGain * (period - 1) + gain) / period;
          avgLoss = (avgLoss * (period - 1) + loss) / period;
        }
        const rs = avgLoss <= 1e-12 ? 100 : avgGain / avgLoss;
        const rsi = 100 - 100 / (1 + rs);
        return { time: c.time, v: rsi, k: rsi, d: rsi };
      });
    }
    if (kind === "macd" || kind === "ppo" || kind === "tsi") {
      const fastP = Math.max(2, parseInt(params.fast || params.short_p, 10) || 12);
      const slowP = Math.max(fastP + 1, parseInt(params.slow || params.long_p, 10) || 26);
      let emaF = candles[0].close, emaS = candles[0].close, sig = 0;
      const kF = 2 / (fastP + 1), kS = 2 / (slowP + 1), kSig = 2 / 10;
      return candles.map((c, idx) => {
        emaF = idx === 0 ? c.close : c.close * kF + emaF * (1 - kF);
        emaS = idx === 0 ? c.close : c.close * kS + emaS * (1 - kS);
        const mVal = emaF - emaS;
        sig = idx === 0 ? mVal : mVal * kSig + sig * (1 - kSig);
        return { time: c.time, macd: mVal, ppo: mVal, tsi: mVal, sig, hist: mVal - sig };
      });
    }
    return candles.map((c, idx) => {
      const diff = idx > 0 ? c.close - candles[idx - 1].close : 0;
      return {
        time: c.time,
        v: diff,
        k: 50,
        d: 50,
        adx: 25,
        plus_di: diff >= 0 ? 30 : 15,
        minus_di: diff < 0 ? 30 : 15,
        up: 50,
        down: 50,
        vi_plus: 1.0,
        vi_minus: 1.0,
      };
    });
  }

  async function fetchActiveIndicators(sym, iv) {
    try {
      const promises = [];
      for (const key of Array.from(state.activeOverlays)) {
        const meta = OVERLAY_MAP[key];
        if (!meta) continue;
        const kind = meta.kind;
        const pObj = state.params[key] || meta.defaults || {};
        const p = JSON.stringify(pObj);
        promises.push(
          fetch(`/api/indicator/${encodeURIComponent(kind)}?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(iv)}&params=${encodeURIComponent(p)}`)
            .then(async (r) => {
              if (!r.ok) throw new Error(`HTTP ${r.status}`);
              const body = await r.json();
              if (Array.isArray(body) && body.length > 0) return body;
              throw new Error("Empty indicator series");
            })
            .catch(() => computeLocalFallbackIndicator(kind, pObj, state.candles))
            .then((arr) => {
              if (sym === state.symbol && iv === state.interval && Array.isArray(arr)) {
                state.indData[key] = arr;
              }
            })
            .catch(() => {})
        );
      }
      if (state.pane !== "volume" && state.pane !== "off" && PANE_DEFS[state.pane]) {
        const pKey = state.pane;
        const pObj = state.params[pKey] || PANE_DEFS[pKey].defaults || {};
        const p = JSON.stringify(pObj);
        promises.push(
          fetch(`/api/indicator/${encodeURIComponent(pKey)}?symbol=${encodeURIComponent(sym)}&interval=${encodeURIComponent(iv)}&params=${encodeURIComponent(p)}`)
            .then(async (r) => {
              if (!r.ok) throw new Error(`HTTP ${r.status}`);
              const body = await r.json();
              if (Array.isArray(body) && body.length > 0) return body;
              throw new Error("Empty pane series");
            })
            .catch(() => computeLocalFallbackPane(pKey, pObj, state.candles))
            .then((arr) => {
              if (sym === state.symbol && iv === state.interval && Array.isArray(arr)) {
                state.paneData = arr;
              }
            })
            .catch(() => {})
        );
      }
      await Promise.all(promises);
      scheduleSavePrefs();
      requestDraw();
    } catch (_) {
      requestDraw();
    }
  }

  async function loadCandles(silent = false) {
    const sym = state.symbol;
    const iv = state.interval;
    const key = `${sym}:${iv}`;
    if (!silent) {
      statusLabel.textContent = `Loading ${sym.replace("_", "")}.P…`;
      state.historyDone = false;
    }
    try {
      const res = await fetch(`/api/candles?symbol=${sym}&interval=${iv}`);
      let body = null;
      try { body = await res.json(); } catch (_) {}
      if (sym !== state.symbol || iv !== state.interval) return;
      if (!res.ok) throw new Error((body && body.detail) || `HTTP ${res.status}`);
      if (!Array.isArray(body)) throw new Error("Unexpected server response");
      const rows = body.filter(isValidCandle).map((r) => (Number.isFinite(r.volume) ? r : { ...r, volume: 0 }));
      if (rows.length === 0) {
        if (!silent) {
          if (state.dataKey !== key) resetChartData();
          statusLabel.textContent = `${sym.replace("_", "")}.P | No candle data for this timeframe`;
        }
        return;
      }

      const first = state.candles.length === 0 || state.dataKey !== key;
      const oldCount = state.candles.length;
      if (!first && oldCount > 0) {
        const firstNewTs = rows[0].time;
        const kept = state.candles.filter((c) => c.time < firstNewTs);
        state.candles = [...kept, ...rows];
      } else {
        state.candles = rows;
      }
      state.dataKey = key;

      if (first) {
        state.indData = {};
        state.paneData = [];
        state.dispRange = null;
        stopFling();

        // Fix #1: Restore saved zoom, scroll position, and scale mode on initial reload
        if (state.restoredView) {
          const rv = state.restoredView;
          state.restoredView = null;
          state.viewCount = Number.isFinite(rv.viewCount)
            ? rv.viewCount
            : Math.min(80, Math.max(MIN_VISIBLE, state.candles.length));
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
            refreshAutoBtn();
          } else {
            setAutoScale(true, false);
          }
        } else {
          state.viewCount = Math.min(80, Math.max(MIN_VISIBLE, state.candles.length));
          state.rightIdx = state.candles.length - 1 + PAD_BARS;
          state.following = true;
          setAutoScale(true, false);
        }
      } else if (state.following) {
        state.rightIdx += state.candles.length - oldCount;
      }
      clampView();
      mapNewsToBars();
      scheduleSavePrefs();
      requestDraw();
      fetchActiveIndicators(sym, iv);

      if (state.lastPrice === null) {
        const lp = state.candles[state.candles.length - 1].close;
        statusLabel.textContent = `${sym.replace("_", "")}.P | Price: ${formatPrice(lp)}`;
      } else if (!silent) {
        statusLabel.textContent = `${sym.replace("_", "")}.P | LIVE | ${state.candles.length} candles`;
      }
    } catch (e) {
      if (!silent) {
        if (state.dataKey !== key) resetChartData();
        statusLabel.textContent = `Error loading ${sym.replace("_", "")}.P: ${e.message}`;
      }
    }
  }

  function isValidCandle(r) {
    return !!r && Number.isFinite(r.time) && Number.isFinite(r.open) && Number.isFinite(r.high) &&
      Number.isFinite(r.low) && Number.isFinite(r.close);
  }

  function resetChartData() {
    state.candles = [];
    state.dataKey = null;
    state.indData = {};
    state.paneData = [];
    state.crosshairIndex = null;
    requestDraw();
  }

  async function requestOlderHistory() {
    if (state.olderBusy || state.historyDone || performance.now() < state.olderRetryAt) return;
    if (state.candles.length === 0) return;
    if (state.candles.length >= MAX_CANDLES) {
      state.historyDone = true;
      return;
    }
    const oldestTs = state.candles[0].time;
    const sym = state.symbol;
    const iv = state.interval;
    state.olderBusy = true;
    try {
      const res = await fetch(`/api/candles?symbol=${sym}&interval=${iv}&end=${oldestTs - 1}`);
      const older = await res.json();
      state.olderBusy = false;
      if (sym !== state.symbol || iv !== state.interval || state.candles[0]?.time !== oldestTs) return;
      if (!Array.isArray(older) || older.length === 0) {
        state.historyDone = true;
        clampView();
        requestDraw();
        return;
      }
      const filtered = older.filter((c) => c.time < oldestTs);
      if (filtered.length === 0) {
        state.historyDone = true;
      } else {
        state.candles = [...filtered, ...state.candles];
        state.rightIdx += filtered.length;
        if (state.crosshairIndex !== null) state.crosshairIndex += filtered.length;
        mapNewsToBars();
        fetchActiveIndicators(sym, iv);
      }
      requestDraw();
    } catch (_) {
      state.olderBusy = false;
      state.olderRetryAt = performance.now() + 10000;
    }
  }

  let tickBusy = false;
  async function pollTicker() {
    if (tickBusy) return;
    tickBusy = true;
    const sym = state.symbol;
    try {
      const res = await fetch(`/api/ticker?symbol=${sym}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (sym !== state.symbol) return;
      if (typeof data.price !== "number" || !Number.isFinite(data.price)) throw new Error("bad ticker");
      state.tickFails = 0;
      const price = data.price;
      const prev = state.lastPrice;
      state.lastPrice = price;
      state.lastTickTime = performance.now();

      if (prev !== null && price !== prev) {
        priceLabel.style.color = price > prev ? GREEN : RED;
      }
      priceLabel.textContent = formatPrice(price);

      if (state.candles.length > 0) {
        const last = state.candles[state.candles.length - 1];
        const tfSec = state.interval === "Month1" ? null : INTERVAL_SECONDS[state.interval];
        const nowSec = Math.floor(Date.now() / 1000);
        if (tfSec && nowSec >= last.time + tfSec) {
          const steps = Math.floor((nowSec - last.time) / tfSec);
          state.candles.push({
            time: last.time + tfSec * steps,
            open: price, high: price, low: price, close: price, volume: 0,
          });
          if (state.following) state.rightIdx += 1;
        } else {
          last.close = price;
          if (price > last.high) last.high = price;
          if (price < last.low) last.low = price;
        }
        clampView();
        requestDraw();
      }

      const chg = data.rate !== null && data.rate !== undefined ? ` | 24h ${data.rate >= 0 ? "+" : ""}${data.rate.toFixed(2)}%` : "";
      const hist = ` | ${state.candles.length} candles` + (state.historyDone ? " (full history)" : "");
      statusLabel.textContent = `${sym.replace("_", "")}.P | LIVE${chg}${hist}`;
    } catch (_) {
      state.tickFails = (state.tickFails || 0) + 1;
      if (state.tickFails >= 5 && sym === state.symbol) {
        statusLabel.textContent = `${sym.replace("_", "")}.P | ⚠ Connection lost — retrying…`;
      }
    } finally {
      tickBusy = false;
    }
  }

  async function refreshNews() {
    const sym = state.symbol;
    try {
      const res = await fetch(`/api/news?symbol=${sym}`);
      const items = await res.json();
      if (sym === state.symbol && Array.isArray(items)) {
        state.rawNewsItems = items;
        mapNewsToBars();
        requestDraw();
      }
    } catch (_) {}
  }

  // =====================================================================
  // 10. UI Modals, Dropdowns, Floating Drawing Bar & Background Picker
  // =====================================================================
  function openModal(id) { document.getElementById(id).classList.remove("hidden"); }
  function closeModal(id) { document.getElementById(id).classList.add("hidden"); }

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close")));
  });

  // Timeframe Dropdown (sync initial button label with restored state.interval)
  const tfBtn = document.getElementById("tf-btn");
  const tfMenu = document.getElementById("tf-menu");
  const initTfLabel = TF_LABELS[state.interval] || "15m";
  tfBtn.innerHTML = `${initTfLabel} <span class="arrow">▼</span>`;

  TIMEFRAMES.forEach(([lbl, val]) => {
    const b = document.createElement("button");
    b.textContent = lbl;
    if (val === state.interval) b.classList.add("active");
    b.addEventListener("click", () => {
      tfMenu.classList.add("hidden");
      if (val === state.interval) return;
      state.interval = val;
      tfBtn.innerHTML = `${lbl} <span class="arrow">▼</span>`;
      tfMenu.querySelectorAll("button").forEach((x) => x.classList.toggle("active", x.textContent === lbl));
      savePrefs();
      loadCandles();
    });
    tfMenu.appendChild(b);
  });
  tfBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    tfMenu.classList.toggle("hidden");
  });
  document.addEventListener("click", () => tfMenu.classList.add("hidden"));

  // Auto & News & Fullscreen buttons
  document.getElementById("auto-btn").addEventListener("click", () => setAutoScale(true));
  const newsBtn = document.getElementById("news-btn");
  newsBtn.className = state.newsEnabled ? "btn-primary" : "btn-panel";
  newsBtn.addEventListener("click", (e) => {
    state.newsEnabled = !state.newsEnabled;
    e.currentTarget.className = state.newsEnabled ? "btn-primary" : "btn-panel";
    savePrefs();
    requestDraw();
  });
  document.getElementById("fullscreen-btn").addEventListener("click", () => {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document).catch(() => {});
    } else {
      requestFullview();
    }
  });

  // Coin Picker Modal (sync initial button label with restored state.symbol)
  document.getElementById("coin-btn").innerHTML = `${state.symbol.replace("_", "")}.P <span class="arrow">▼</span>`;
  const coinSearch = document.getElementById("coin-search");
  const coinResults = document.getElementById("coin-results");
  function renderCoinList(q = "") {
    coinResults.innerHTML = "";
    const query = q.trim().toLowerCase();
    const matches = state.coins.filter((c) => c.label.toLowerCase().includes(query) || c.symbol.toLowerCase().includes(query));
    matches.slice(0, 150).forEach((coin) => {
      const btn = document.createElement("button");
      btn.className = "coin-row";
      btn.textContent = coin.label;
      btn.addEventListener("click", () => {
        closeModal("coin-modal");
        state.symbol = coin.symbol;
        state.selectedDrawingIdx = null;
        state.activeDrawTool = null;
        state.draftPoints = [];
        updateDrawingQuickBar();
        document.getElementById("coin-btn").innerHTML = `${coin.label} <span class="arrow">▼</span>`;
        state.lastPrice = null;
        priceLabel.textContent = "--";
        priceLabel.style.color = THEME.text;
        savePrefs();
        loadLogo();
        loadCandles();
        refreshNews();
      });
      coinResults.appendChild(btn);
    });
  }
  document.getElementById("coin-btn").addEventListener("click", () => {
    if (!state.coinsOk && !state.coinsLoading) loadContracts();
    coinSearch.value = "";
    renderCoinList("");
    openModal("coin-modal");
    setTimeout(() => coinSearch.focus(), 80);
  });
  coinSearch.addEventListener("input", () => renderCoinList(coinSearch.value));

  // Indicators (50) Modal
  function renderIndicatorModal() {
    const oGrid = document.getElementById("overlay-grid");
    const pGrid = document.getElementById("pane-grid");
    oGrid.innerHTML = "";
    pGrid.innerHTML = "";

    OVERLAYS.forEach(([key, kind]) => {
      const on = state.activeOverlays.has(key);
      const tile = document.createElement("div");
      tile.className = `ind-tile ${on ? "active" : ""}`;
      const swatchCol = kind === "supertrend" ? GREEN : state.colors[key];
      const main = document.createElement("button");
      main.className = "ind-tile-main";
      main.innerHTML = `<span style="color:${swatchCol};margin-right:4px;">■</span>${overlayLabel(key, state.params[key])}`;
      main.addEventListener("click", () => {
        if (state.activeOverlays.has(key)) state.activeOverlays.delete(key);
        else state.activeOverlays.add(key);
        savePrefs();
        renderIndicatorModal();
        fetchActiveIndicators(state.symbol, state.interval);
      });
      const edit = document.createElement("button");
      edit.className = "ind-tile-edit";
      edit.textContent = "Edit";
      edit.addEventListener("click", () => openIndSettingsModal(key, false));
      tile.appendChild(main);
      tile.appendChild(edit);
      oGrid.appendChild(tile);
    });

    PANE_ORDER.forEach((key) => {
      const on = state.pane === key;
      const tile = document.createElement("div");
      tile.className = `ind-tile ${on ? "active" : ""}`;
      const main = document.createElement("button");
      main.className = "ind-tile-main";
      main.textContent = paneLabel(key, state.params[key] || {});
      main.addEventListener("click", () => {
        state.pane = key;
        savePrefs();
        renderIndicatorModal();
        fetchActiveIndicators(state.symbol, state.interval);
      });
      tile.appendChild(main);
      if (key !== "off" && PANE_DEFS[key].params.length > 0) {
        const edit = document.createElement("button");
        edit.className = "ind-tile-edit";
        edit.textContent = "Edit";
        edit.addEventListener("click", () => openIndSettingsModal(key, true));
        tile.appendChild(edit);
      }
      pGrid.appendChild(tile);
    });
  }
  document.getElementById("ind-btn").addEventListener("click", () => {
    renderIndicatorModal();
    openModal("ind-modal");
  });

  // Per-Indicator Settings Modal
  function openIndSettingsModal(key, isPane) {
    const specs = isPane ? PANE_DEFS[key].params : OVERLAY_SPECS[OVERLAY_MAP[key].kind];
    const defaults = isPane ? PANE_DEFS[key].defaults : OVERLAY_MAP[key].defaults;
    const colorable = !isPane && !NO_COLOR_KINDS.has(OVERLAY_MAP[key].kind);
    const defaultCol = isPane ? null : OVERLAY_MAP[key].color;
    let chosenCol = state.colors[key];
    const inputs = {};

    document.getElementById("ind-set-title").textContent = isPane
      ? `${PANE_DEFS[key].name} settings`
      : `${overlayLabel(key, defaults).split(" ")[0]} settings`;
    const body = document.getElementById("ind-set-body");
    body.innerHTML = "";

    specs.forEach(([name, label, caster, lo, hi]) => {
      const row = document.createElement("div");
      row.className = "param-row";
      const lbl = document.createElement("span");
      lbl.textContent = label;
      const inp = document.createElement("input");
      inp.type = "number";
      inp.step = caster === "int" ? "1" : "0.1";
      inp.min = lo;
      inp.max = hi;
      inp.value = state.params[key][name];
      inputs[name] = { inp, caster, lo, hi };
      row.appendChild(lbl);
      row.appendChild(inp);
      body.appendChild(row);
    });

    if (colorable) {
      const cLbl = document.createElement("div");
      cLbl.className = "muted-lbl";
      cLbl.textContent = "Color";
      body.appendChild(cLbl);
      const swRow = document.createElement("div");
      swRow.className = "swatch-row-5";
      SWATCHES.forEach((col) => {
        const b = document.createElement("button");
        b.className = "swatch-btn";
        b.style.background = col;
        b.textContent = col === chosenCol ? "■" : "";
        b.addEventListener("click", () => {
          chosenCol = col;
          swRow.querySelectorAll("button").forEach((x) => (x.textContent = ""));
          b.textContent = "■";
        });
        swRow.appendChild(b);
      });
      body.appendChild(swRow);
    }

    if (specs.length === 0 && !colorable) {
      const msg = document.createElement("div");
      msg.className = "muted-lbl";
      msg.textContent = "Nothing to configure for this indicator.";
      body.appendChild(msg);
    }

    document.getElementById("ind-set-reset").onclick = () => {
      specs.forEach(([name]) => {
        inputs[name].inp.value = defaults[name];
      });
      if (colorable && defaultCol) chosenCol = defaultCol;
    };
    document.getElementById("ind-set-cancel").onclick = () => closeModal("ind-settings-modal");
    document.getElementById("ind-set-apply").onclick = () => {
      const nextP = { ...state.params[key] };
      specs.forEach(([name, _l, caster, lo, hi]) => {
        let v = parseFloat(inputs[name].inp.value);
        if (!Number.isFinite(v)) v = defaults[name];
        v = clamp(v, lo, hi);
        nextP[name] = caster === "int" ? Math.round(v) : v;
      });
      if ("fast" in nextP && "slow" in nextP && nextP.fast >= nextP.slow) {
        nextP.slow = Math.min(500, nextP.fast + 1);
      }
      state.params[key] = nextP;
      if (colorable) state.colors[key] = chosenCol;
      if (isPane) state.pane = key;
      else state.activeOverlays.add(key);
      savePrefs();
      renderIndicatorModal();
      fetchActiveIndicators(state.symbol, state.interval);
      closeModal("ind-settings-modal");
    };

    openModal("ind-settings-modal");
  }

  // Drawing Tools Modal
  function renderDrawingModal() {
    const list = getDrawings();
    document.getElementById("draw-status-lbl").textContent =
      `Active Tool: ${state.activeDrawTool || "None"}  |  Drawings: ${list.length}`;
    const container = document.getElementById("draw-categories");
    container.innerHTML = "";
    DRAWING_CATEGORIES.forEach((cat) => {
      const items = DRAWING_TOOLS.filter((t) => t[2] === cat);
      const sec = document.createElement("div");
      sec.className = "section-title";
      sec.textContent = `${cat} (${items.length})`;
      container.appendChild(sec);

      const grid = document.createElement("div");
      grid.className = "draw-grid";
      items.forEach(([key, label]) => {
        const btn = document.createElement("button");
        btn.className = `draw-card-btn ${state.activeDrawTool === key ? "active" : ""}`;
        btn.textContent = label;
        btn.addEventListener("click", () => {
          state.activeDrawTool = key;
          state.draftPoints = [];
          state.draftPreviewPoint = null;
          const g = getGeometry();
          state.drawCursorPos = [(g.left + g.right) * 0.5, (g.priceTop + g.priceBottom) * 0.5];
          closeModal("draw-modal");
          requestDraw();
        });
        grid.appendChild(btn);
      });
      container.appendChild(grid);
    });
  }
  document.getElementById("draw-btn").addEventListener("click", () => {
    renderDrawingModal();
    openModal("draw-modal");
  });
  document.getElementById("draw-cancel-tool").addEventListener("click", () => {
    state.activeDrawTool = null;
    state.draftPoints = [];
    state.drawCursorPos = null;
    closeModal("draw-modal");
    requestDraw();
  });
  document.getElementById("draw-clear-all").addEventListener("click", () => {
    state.drawingsBySymbol[state.symbol] = [];
    state.draftPoints = [];
    state.selectedDrawingIdx = null;
    state.drawCursorPos = null;
    updateDrawingQuickBar();
    savePrefs();
    closeModal("draw-modal");
    requestDraw();
  });

  // Floating Drawing Quick Bar
  const quickBar = document.getElementById("draw-quick-bar");
  function updateDrawingQuickBar() {
    const idx = state.selectedDrawingIdx;
    const list = getDrawings();
    if (idx === null || !list[idx]) {
      quickBar.classList.add("hidden");
      return;
    }
    const d = list[idx];
    quickBar.classList.remove("hidden");
    const colBtn = document.getElementById("dq-color");
    colBtn.style.background = d.color || "#000000";
    colBtn.style.color = "#ffffff";
    document.getElementById("dq-width").textContent = `${Math.round(d.width || 1)}px`;
    document.getElementById("dq-style").textContent = d.line_style || "Solid";
    document.getElementById("dq-lock").textContent = d.locked ? "Unlock" : "Lock";
  }

  document.getElementById("dq-color").addEventListener("click", () => {
    const d = getDrawings()[state.selectedDrawingIdx];
    if (!d) return;
    const i = SWATCHES.indexOf(d.color);
    d.color = SWATCHES[(i + 1) % SWATCHES.length];
    updateDrawingQuickBar();
    savePrefs();
    requestDraw();
  });
  document.getElementById("dq-width").addEventListener("click", () => {
    const d = getDrawings()[state.selectedDrawingIdx];
    if (!d) return;
    const widths = [1.0, 2.0, 3.0, 4.0];
    const i = widths.indexOf(Math.round(d.width || 1));
    d.width = widths[(i + 1) % widths.length];
    updateDrawingQuickBar();
    savePrefs();
    requestDraw();
  });
  document.getElementById("dq-style").addEventListener("click", () => {
    const d = getDrawings()[state.selectedDrawingIdx];
    if (!d) return;
    const styles = ["Solid", "Dashed", "Dotted"];
    d.line_style = styles[(styles.indexOf(d.line_style || "Solid") + 1) % styles.length];
    updateDrawingQuickBar();
    savePrefs();
    requestDraw();
  });
  document.getElementById("dq-settings").addEventListener("click", () => {
    if (state.selectedDrawingIdx !== null) openDrawingSettingsModal(state.selectedDrawingIdx);
  });
  document.getElementById("dq-lock").addEventListener("click", () => {
    const d = getDrawings()[state.selectedDrawingIdx];
    if (!d) return;
    d.locked = !d.locked;
    updateDrawingQuickBar();
    savePrefs();
  });
  document.getElementById("dq-del").addEventListener("click", () => {
    if (state.selectedDrawingIdx === null) return;
    getDrawings().splice(state.selectedDrawingIdx, 1);
    state.selectedDrawingIdx = null;
    updateDrawingQuickBar();
    savePrefs();
    requestDraw();
  });

  // Drawing Object Settings Modal
  function openDrawingSettingsModal(idx) {
    const list = getDrawings();
    const d = list[idx];
    if (!d) return;
    const title = DRAWING_TOOL_MAP[d.type]?.label || d.type;
    document.getElementById("ds-info").textContent = `${title}  •  Object ${idx + 1}`;
    const cRow = document.getElementById("ds-colors");
    cRow.innerHTML = "";
    SWATCHES.forEach((col) => {
      const b = document.createElement("button");
      b.className = "swatch-btn";
      b.style.background = col;
      b.textContent = d.color === col ? "✓" : "";
      b.addEventListener("click", () => {
        d.color = col;
        cRow.querySelectorAll("button").forEach((x) => (x.textContent = ""));
        b.textContent = "✓";
        updateDrawingQuickBar();
        savePrefs();
        requestDraw();
      });
      cRow.appendChild(b);
    });

    const wSlider = document.getElementById("ds-width");
    const wLbl = document.getElementById("ds-width-lbl");
    wSlider.value = d.width || 1.0;
    wLbl.textContent = `Line width: ${(d.width || 1.0).toFixed(1)}`;
    wSlider.oninput = () => {
      d.width = parseFloat(wSlider.value);
      wLbl.textContent = `Line width: ${d.width.toFixed(1)}`;
      updateDrawingQuickBar();
      scheduleSavePrefs();
      requestDraw();
    };

    const stLbl = document.getElementById("ds-style-lbl");
    stLbl.textContent = `Line style: ${d.line_style || "Solid"}`;
    document.getElementById("ds-style-btn").onclick = () => {
      const styles = ["Solid", "Dashed", "Dotted"];
      d.line_style = styles[(styles.indexOf(d.line_style || "Solid") + 1) % styles.length];
      stLbl.textContent = `Line style: ${d.line_style}`;
      updateDrawingQuickBar();
      savePrefs();
      requestDraw();
    };

    const visBtn = document.getElementById("ds-vis-btn");
    visBtn.textContent = d.visible !== false ? "Hide" : "Show";
    visBtn.onclick = () => {
      d.visible = d.visible === false;
      visBtn.textContent = d.visible ? "Hide" : "Show";
      savePrefs();
      requestDraw();
    };

    const lockBtn = document.getElementById("ds-lock-btn");
    lockBtn.textContent = d.locked ? "Unlock" : "Lock";
    lockBtn.onclick = () => {
      d.locked = !d.locked;
      lockBtn.textContent = d.locked ? "Unlock" : "Lock";
      updateDrawingQuickBar();
      savePrefs();
    };

    document.getElementById("ds-del-btn").onclick = () => {
      list.splice(idx, 1);
      state.selectedDrawingIdx = null;
      updateDrawingQuickBar();
      savePrefs();
      closeModal("draw-settings-modal");
      requestDraw();
    };

    openModal("draw-settings-modal");
  }

  // News & Macro Detail Modal
  function openNewsModal(item) {
    document.getElementById("news-modal-title").textContent = item.is_macro ? "Macro & Economic Event" : "Market News";
    const sent = item.sentiment || "NEUTRAL";
    const pill = document.getElementById("news-badge-pill");
    pill.textContent = sent;
    pill.style.background = sent === "BULLISH" ? GREEN : (sent === "BEARISH" || sent === "HIGH IMPACT") ? RED : THEME.muted;
    const phTimeStr = Number.isFinite(Number(item.timestamp))
      ? new Date((Number(item.timestamp) + 8 * 3600) * 1000).toLocaleString("en-US", {
          timeZone: "UTC",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        }) + " PHT"
      : (item.time_str || "");
    document.getElementById("news-meta-text").textContent = `${item.source || "News"}  •  ${phTimeStr}`;
    document.getElementById("news-headline").textContent = item.title || "";
    document.getElementById("news-details-text").textContent = item.details || "";

    const mediaBox = document.getElementById("news-media-box");
    mediaBox.innerHTML = "";
    if (item.image_url) {
      const img = document.createElement("img");
      img.src = item.image_url;
      mediaBox.appendChild(img);
    } else {
      mediaBox.textContent = item.badge || "MACRO";
      mediaBox.style.color = sent === "BULLISH" ? GREEN : (sent === "BEARISH" || sent === "HIGH IMPACT") ? RED : THEME.muted;
    }
    openModal("news-modal");
  }

  // Background Color Floating Panel
  const bgPanel = document.getElementById("bg-panel");
  const bgSwatches = document.getElementById("bg-swatches");
  const bgHue = document.getElementById("bg-hue");
  const bgSat = document.getElementById("bg-sat");
  const bgVal = document.getElementById("bg-val");
  const bgHex = document.getElementById("bg-hex");

  function syncBgSlidersFromHex(hex) {
    const [r, g, b] = hexToRgb(hex);
    const [h, s, v] = rgbToHsv(r, g, b);
    bgHue.value = h;
    bgSat.value = s;
    bgVal.value = v;
    bgHex.textContent = hex.toUpperCase();
  }

  BG_PRESETS.forEach((code) => {
    const b = document.createElement("button");
    b.style.background = code;
    b.addEventListener("click", () => {
      state.bgCustom = code !== DEFAULT_THEME.bg;
      applyTheme(code);
      syncBgSlidersFromHex(code);
      savePrefs();
      requestDraw();
    });
    bgSwatches.appendChild(b);
  });

  function onBgSliderInput() {
    const [r, g, b] = hsvToRgb(parseFloat(bgHue.value), parseFloat(bgSat.value), parseFloat(bgVal.value));
    const hex = rgbToHex(r, g, b);
    state.bgCustom = hex !== DEFAULT_THEME.bg;
    applyTheme(hex);
    bgHex.textContent = hex.toUpperCase();
    scheduleSavePrefs();
    requestDraw();
  }
  bgHue.addEventListener("input", onBgSliderInput);
  bgSat.addEventListener("input", onBgSliderInput);
  bgVal.addEventListener("input", onBgSliderInput);

  document.getElementById("color-dot").addEventListener("click", () => {
    const wasHidden = bgPanel.classList.contains("hidden");
    bgPanel.classList.toggle("hidden");
    if (wasHidden) syncBgSlidersFromHex(THEME.bg);
    else savePrefs();
  });
  document.getElementById("bg-reset").addEventListener("click", () => {
    state.bgCustom = false;
    applyTheme(DEFAULT_THEME.bg);
    syncBgSlidersFromHex(DEFAULT_THEME.bg);
    savePrefs();
    requestDraw();
  });
  document.getElementById("bg-done").addEventListener("click", () => {
    bgPanel.classList.add("hidden");
    savePrefs();
  });

  // =====================================================================
  // 11. Boot & Intervals (1s ticker, 10s candles, 5m news)
  // =====================================================================
  canvas.style.touchAction = "none";
  chartContainer.style.touchAction = "none";
  canvas.addEventListener("touchstart", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  canvas.addEventListener("touchmove", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  refreshAutoBtn();
  updateResponsiveScale();
  if (state.candles.length > 0) {
    clampView();
    mapNewsToBars();
    if (state.lastPrice !== null) {
      priceLabel.textContent = formatPrice(state.lastPrice);
    }
    statusLabel.textContent = `${state.symbol.replace("_", "")}.P | Cached (${state.candles.length} candles) — syncing…`;
    requestDraw();
  }
  loadLogo();
  loadContracts();
  loadCandles(state.candles.length > 0);
  refreshNews();

  setInterval(() => loadCandles(true), 10000);
  setInterval(() => pollTicker(), 1000);
  setInterval(() => refreshNews(), 300000);
})();
