/**
 * chartSymbolState.js
 * Per-symbol state persistence (drawingsBySymbol & indicatorsBySymbol)
 * keyed by normalized symbol (e.g., BTCUSDT / ZEC_USDT) with localStorage backup.
 */

const DRAWINGS_KEY = "tv_drawings_by_symbol_v1";
const INDICATORS_KEY = "tv_indicators_by_symbol_v1";

export function normalizeSymbol(sym) {
  return String(sym || "ZEC_USDT").trim().toUpperCase();
}

export class SymbolChartStateManager {
  constructor(initialSymbol = "ZEC_USDT", options = {}) {
    this.symbol = normalizeSymbol(initialSymbol);
    this.defaultOverlays = Array.isArray(options.defaultOverlays)
      ? [...options.defaultOverlays]
      : ["EMA1", "EMA2"];
    this.defaultPane = options.defaultPane || "volume";
    this.defaultParams = options.defaultParams || {};
    this.defaultColors = options.defaultColors || {};

    this.drawingsBySymbol = this._loadMap(DRAWINGS_KEY);
    this.indicatorsBySymbol = this._loadMap(INDICATORS_KEY);
    this._ensureSymbol(this.symbol);
  }

  _loadMap(storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  _saveMap(storageKey, data) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch (_) {}
  }

  _cloneDefaultIndicators() {
    const params = {};
    for (const [k, p] of Object.entries(this.defaultParams)) {
      params[k] = p && typeof p === "object" ? { ...p } : {};
    }
    return {
      activeOverlays: [...this.defaultOverlays],
      pane: this.defaultPane,
      params,
      colors: { ...this.defaultColors },
    };
  }

  _ensureSymbol(sym) {
    const key = normalizeSymbol(sym);
    if (!Array.isArray(this.drawingsBySymbol[key])) {
      this.drawingsBySymbol[key] = [];
    }
    if (!this.indicatorsBySymbol[key] || typeof this.indicatorsBySymbol[key] !== "object") {
      this.indicatorsBySymbol[key] = this._cloneDefaultIndicators();
    } else {
      if (!Array.isArray(this.indicatorsBySymbol[key].activeOverlays)) {
        this.indicatorsBySymbol[key].activeOverlays = [...this.defaultOverlays];
      }
      if (!this.indicatorsBySymbol[key].pane) {
        this.indicatorsBySymbol[key].pane = this.defaultPane;
      }
      if (!this.indicatorsBySymbol[key].params || typeof this.indicatorsBySymbol[key].params !== "object") {
        this.indicatorsBySymbol[key].params = {};
      }
      if (!this.indicatorsBySymbol[key].colors || typeof this.indicatorsBySymbol[key].colors !== "object") {
        this.indicatorsBySymbol[key].colors = { ...this.defaultColors };
      }
    }
    return key;
  }

  importDrawingsMap(mapObj) {
    if (!mapObj || typeof mapObj !== "object") return;
    for (const [sym, list] of Object.entries(mapObj)) {
      if (Array.isArray(list)) {
        const key = normalizeSymbol(sym);
        this.drawingsBySymbol[key] = list.filter(
          (d) =>
            d &&
            typeof d.type === "string" &&
            Array.isArray(d.points) &&
            d.points.every((pt) => pt && Number.isFinite(pt.time) && Number.isFinite(pt.price))
        );
      }
    }
    this._saveMap(DRAWINGS_KEY, this.drawingsBySymbol);
  }

  importIndicatorsForSymbol(sym, indConfig) {
    const key = this._ensureSymbol(sym);
    if (!indConfig || typeof indConfig !== "object") return;
    const cur = this.indicatorsBySymbol[key];
    if (Array.isArray(indConfig.activeOverlays)) {
      cur.activeOverlays = [...indConfig.activeOverlays];
    }
    if (typeof indConfig.pane === "string") {
      cur.pane = indConfig.pane;
    }
    if (indConfig.params && typeof indConfig.params === "object") {
      for (const [k, v] of Object.entries(indConfig.params)) {
        if (v && typeof v === "object") {
          cur.params[k] = { ...(cur.params[k] || {}), ...v };
        }
      }
    }
    if (indConfig.colors && typeof indConfig.colors === "object") {
      cur.colors = { ...cur.colors, ...indConfig.colors };
    }
    this._saveMap(INDICATORS_KEY, this.indicatorsBySymbol);
  }

  switchSymbol(nextSymbol) {
    const key = this._ensureSymbol(nextSymbol);
    this.symbol = key;
    return this.getSnapshot(key);
  }

  getDrawings(sym = this.symbol) {
    const key = this._ensureSymbol(sym);
    return this.drawingsBySymbol[key];
  }

  setDrawings(drawings, sym = this.symbol) {
    const key = normalizeSymbol(sym);
    this.drawingsBySymbol[key] = Array.isArray(drawings) ? drawings : [];
    this._saveMap(DRAWINGS_KEY, this.drawingsBySymbol);
  }

  getIndicators(sym = this.symbol) {
    const key = this._ensureSymbol(sym);
    return this.indicatorsBySymbol[key];
  }

  setIndicators(indConfig, sym = this.symbol) {
    const key = this._ensureSymbol(sym);
    const base = this._cloneDefaultIndicators();
    this.indicatorsBySymbol[key] = {
      activeOverlays: Array.isArray(indConfig?.activeOverlays)
        ? [...indConfig.activeOverlays]
        : [...base.activeOverlays],
      pane: typeof indConfig?.pane === "string" ? indConfig.pane : base.pane,
      params:
        indConfig?.params && typeof indConfig.params === "object"
          ? JSON.parse(JSON.stringify(indConfig.params))
          : base.params,
      colors:
        indConfig?.colors && typeof indConfig.colors === "object"
          ? { ...indConfig.colors }
          : base.colors,
    };
    this._saveMap(INDICATORS_KEY, this.indicatorsBySymbol);
    return this.indicatorsBySymbol[key];
  }

  getSnapshot(sym = this.symbol) {
    const key = this._ensureSymbol(sym);
    return {
      symbol: key,
      drawings: this.drawingsBySymbol[key],
      indicators: this.indicatorsBySymbol[key],
    };
  }
}
