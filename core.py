import math
import re
import time
import threading
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

import numpy as np
import pandas as pd
import requests

MEXC_BASE = "https://contract.mexc.com"
DEFAULT_SYMBOL = "ZEC_USDT"
DEFAULT_INTERVAL = "Min15"

INTERVAL_SECONDS = {
    "Min1": 60, "Min5": 300, "Min15": 900,
    "Min60": 3600, "Hour4": 14400, "Day1": 86400,
    "Week1": 604800, "Month1": 2592000
}

PAD_BARS = 4
MIN_VISIBLE = 15
MAX_VISIBLE = 3000
MAX_CANDLES = 50000
PAGE = 1999
TAIL = 8000

TF_LABELS = {
    "Min1": "1m", "Min5": "5m", "Min15": "15m", "Min60": "1H",
    "Hour4": "4H", "Day1": "1D", "Week1": "1W", "Month1": "1M",
}
TIMEFRAMES = [(TF_LABELS[k], k) for k in
              ("Min1", "Min5", "Min15", "Min60", "Hour4", "Day1", "Week1", "Month1")]

_LEN = ("period", "Length", int, 1, 1000)

OVERLAY_SPECS = {
    "ema": [_LEN],
    "sma": [_LEN],
    "wma": [("period", "Length", int, 2, 1000)],
    "hma": [("period", "Length", int, 2, 500)],
    "tema": [("period", "Length", int, 2, 500)],
    "dema": [("period", "Length", int, 2, 500)],
    "vwma": [("period", "Length", int, 2, 500)],
    "alma": [("period", "Window", int, 3, 500),
             ("sigma", "Sigma", float, 0.5, 20.0),
             ("offset", "Offset", float, 0.0, 1.0)],
    "mcginley": [("period", "Length", int, 2, 500)],
    "linreg": [("period", "Length", int, 2, 1000)],
    "regchan": [("period", "Length", int, 5, 1000),
                ("mult", "StdDev", float, 0.1, 10.0)],
    "pivots": [],
    "ichimoku": [("tenkan", "Tenkan", int, 1, 200),
                 ("kijun", "Kijun", int, 1, 300),
                 ("senkou", "Senkou B", int, 2, 400)],
    "chandelier": [("period", "ATR len", int, 1, 200),
                   ("mult", "ATR mult", float, 0.1, 20.0)],
    "bb": [("period", "Length", int, 2, 500), ("mult", "StdDev", float, 0.1, 10)],
    "vwap": [],
    "supertrend": [("period", "ATR length", int, 1, 200),
                   ("mult", "Factor", float, 0.1, 20)],
    "psar": [("step", "Start", float, 0.001, 1.0),
             ("max", "Max", float, 0.01, 1.0)],
    "donchian": [("period", "Length", int, 2, 500)],
    "keltner": [("period", "Length", int, 2, 500),
                ("mult", "Multiplier", float, 0.1, 10)],
}

OVERLAYS = [
    ("EMA1", "ema", {"period": 20}, "#ffb838"),
    ("EMA2", "ema", {"period": 50}, "#a87ae8"),
    ("EMA3", "ema", {"period": 100}, "#40c7f2"),
    ("EMA4", "ema", {"period": 200}, "#f2f2f2"),
    ("SMA1", "sma", {"period": 20}, "#fa8cbf"),
    ("SMA2", "sma", {"period": 50}, "#8cd973"),
    ("SMA3", "sma", {"period": 200}, "#fae666"),
    ("WMA1", "wma", {"period": 20}, "#4de6cc"),
    ("HMA", "hma", {"period": 21}, "#33e0a6"),
    ("TEMA", "tema", {"period": 20}, "#f28c40"),
    ("DEMA", "dema", {"period": 20}, "#73bfff"),
    ("VWMA", "vwma", {"period": 20}, "#d9a633"),
    ("ALMA", "alma", {"period": 9, "sigma": 6.0, "offset": 0.85}, "#bf73f2"),
    ("MCGINLEY", "mcginley", {"period": 14}, "#66eb8c"),
    ("LINREG", "linreg", {"period": 100}, "#ffd133"),
    ("REGCHAN", "regchan", {"period": 100, "mult": 2.0}, "#59b8fa"),
    ("PIVOTS", "pivots", {}, "#f2cc59"),
    ("ICHIMOKU", "ichimoku", {"tenkan": 9, "kijun": 26, "senkou": 52}, "#4dd1f2"),
    ("CHAND", "chandelier", {"period": 22, "mult": 3.0}, "#f27399"),
    ("BB", "bb", {"period": 20, "mult": 2.0}, "#338cff"),
    ("VWAP", "vwap", {}, "#ff7333"),
    ("ST", "supertrend", {"period": 10, "mult": 3.0}, "#66cc80"),
    ("PSAR", "psar", {"step": 0.02, "max": 0.2}, "#ffe64d"),
    ("DC", "donchian", {"period": 20}, "#8cbff2"),
    ("KC", "keltner", {"period": 20, "mult": 2.0}, "#f299e6"),
]
OVERLAY_MAP = {k: (kind, d, c) for k, kind, d, c in OVERLAYS}

PANE_DEFS = {
    "volume": dict(name="Volume", params=[], defaults={}),
    "rsi": dict(name="RSI", params=[("period", "Length", int, 2, 200)], defaults={"period": 14}),
    "macd": dict(name="MACD", params=[("fast", "Fast length", int, 2, 200), ("slow", "Slow length", int, 3, 500), ("signal", "Signal length", int, 1, 200)], defaults={"fast": 12, "slow": 26, "signal": 9}),
    "stoch": dict(name="Stoch", params=[("k", "%K length", int, 1, 200), ("d", "%D smoothing", int, 1, 100), ("smooth", "%K smoothing", int, 1, 100)], defaults={"k": 14, "d": 3, "smooth": 3}),
    "stochrsi": dict(name="Stoch RSI", params=[("rsi_len", "RSI length", int, 2, 200), ("stoch_len", "Stoch length", int, 2, 200), ("k", "%K smooth", int, 1, 100), ("d", "%D smooth", int, 1, 100)], defaults={"rsi_len": 14, "stoch_len": 14, "k": 3, "d": 3}),
    "mfi": dict(name="MFI", params=[("period", "Length", int, 2, 200)], defaults={"period": 14}),
    "roc": dict(name="ROC", params=[("period", "Length", int, 1, 300)], defaults={"period": 12}),
    "mom": dict(name="Momentum", params=[("period", "Length", int, 1, 300)], defaults={"period": 10}),
    "uo": dict(name="Ultimate Osc", params=[("p1", "Period 1", int, 1, 100), ("p2", "Period 2", int, 2, 200), ("p3", "Period 3", int, 3, 300)], defaults={"p1": 7, "p2": 14, "p3": 28}),
    "trix": dict(name="TRIX", params=[("period", "Length", int, 1, 200)], defaults={"period": 15}),
    "ao": dict(name="Awesome Osc", params=[("fast", "Fast len", int, 1, 100), ("slow", "Slow len", int, 2, 200)], defaults={"fast": 5, "slow": 34}),
    "ac": dict(name="Accelerator", params=[("fast", "Fast len", int, 1, 100), ("slow", "Slow len", int, 2, 200)], defaults={"fast": 5, "slow": 34}),
    "ppo": dict(name="PPO", params=[("fast", "Fast len", int, 2, 200), ("slow", "Slow len", int, 3, 500), ("signal", "Signal len", int, 1, 200)], defaults={"fast": 12, "slow": 26, "signal": 9}),
    "apo": dict(name="APO", params=[("fast", "Fast len", int, 2, 200), ("slow", "Slow len", int, 3, 500)], defaults={"fast": 12, "slow": 26}),
    "dpo": dict(name="DPO", params=[("period", "Length", int, 2, 200)], defaults={"period": 20}),
    "cmo": dict(name="CMO", params=[("period", "Length", int, 2, 200)], defaults={"period": 14}),
    "adx": dict(name="ADX / DMI", params=[("period", "DI length", int, 2, 200), ("adx_len", "ADX smooth", int, 1, 200)], defaults={"period": 14, "adx_len": 14}),
    "aroon": dict(name="Aroon", params=[("period", "Length", int, 2, 200)], defaults={"period": 25}),
    "vortex": dict(name="Vortex", params=[("period", "Length", int, 2, 200)], defaults={"period": 14}),
    "tsi": dict(name="TSI", params=[("long_p", "Long len", int, 2, 300), ("short_p", "Short len", int, 1, 200)], defaults={"long_p": 25, "short_p": 13}),
    "cmf": dict(name="CMF", params=[("period", "Length", int, 2, 200)], defaults={"period": 20}),
    "adl": dict(name="AD Line", params=[], defaults={}),
    "atr": dict(name="ATR", params=[("period", "Length", int, 1, 200)], defaults={"period": 14}),
    "cci": dict(name="CCI", params=[("period", "Length", int, 2, 300)], defaults={"period": 20}),
    "obv": dict(name="OBV", params=[], defaults={}),
    "willr": dict(name="Williams %R", params=[("period", "Length", int, 2, 200)], defaults={"period": 14}),
}
PANE_ORDER = [
    "volume", "rsi", "macd", "stoch", "stochrsi", "mfi", "roc", "mom",
    "uo", "trix", "ao", "ac", "ppo", "apo", "dpo", "cmo", "adx", "aroon",
    "vortex", "tsi", "cmf", "adl", "atr", "cci", "obv", "willr", "off"
]

def sanitize_params(specs, raw, defaults):
    out = {}
    raw = raw if isinstance(raw, dict) else {}
    for name, _label, caster, lo, hi in specs:
        value = raw.get(name, defaults.get(name))
        try:
            value = float(value)
            if not math.isfinite(value):
                raise ValueError
        except (TypeError, ValueError):
            value = float(defaults[name])
        value = max(lo, min(hi, value))
        out[name] = int(round(value)) if caster is int else float(value)
    if "fast" in out and "slow" in out and out["fast"] >= out["slow"]:
        if out["fast"] >= 500:
            out["fast"] = 499
        out["slow"] = min(500, out["fast"] + 1)
    return out

_SYMBOL_RE = re.compile(r"^[A-Za-z0-9_]{1,40}$")

def valid_symbol(symbol):
    return bool(_SYMBOL_RE.match(symbol or ""))

def resolve_indicator(kind):
    """Return (is_overlay, specs, defaults) for an indicator kind, or None if unknown."""
    for _key, (k, defaults, _color) in OVERLAY_MAP.items():
        if k == kind:
            return True, OVERLAY_SPECS.get(kind, []), defaults
    if kind in PANE_DEFS and kind != "volume":
        d = PANE_DEFS[kind]
        return False, d["params"], d["defaults"]
    if kind in OVERLAY_SPECS:
        return True, OVERLAY_SPECS[kind], {}
    return None

_CACHE = {}
_CACHE_LOCK = threading.Lock()

def ttl_cache(key, ttl, producer):
    now = time.time()
    with _CACHE_LOCK:
        hit = _CACHE.get(key)
        if hit and now - hit[0] < ttl:
            return hit[1]
    value = producer()
    with _CACHE_LOCK:
        if len(_CACHE) > 256:
            _CACHE.clear()
        _CACHE[key] = (time.time(), value)
    return value

def _pad(arr, total):
    arr = np.asarray(arr, dtype=float)
    if len(arr) == total:
        return arr
    out = np.full(total, np.nan)
    out[total - len(arr):] = arr
    return out

def _tail(df):
    return df.iloc[-TAIL:] if len(df) > TAIL else df

def _atr(h, l, c, n):
    prev = np.r_[c[0], c[:-1]]
    tr = np.maximum(h - l, np.maximum(np.abs(h - prev), np.abs(l - prev)))
    out = np.array(pd.Series(tr).ewm(alpha=1.0 / n, adjust=False).mean(), dtype=float)
    if n > 1:
        out[:n - 1] = np.nan
    return out

def _supertrend(h, l, c, period, mult):
    n = len(c)
    up_line = np.full(n, np.nan)
    dn_line = np.full(n, np.nan)
    if n < 2:
        return up_line, dn_line
    atr = _atr(h, l, c, period)
    hl2 = (h + l) / 2.0
    ub = (hl2 + mult * atr).tolist()
    lb = (hl2 - mult * atr).tolist()
    cl = c.tolist()
    fub, flb = ub[:], lb[:]
    direction = 1
    for i in range(1, n):
        if not (math.isfinite(ub[i]) and math.isfinite(fub[i - 1])):
            continue
        fub[i] = ub[i] if (ub[i] < fub[i - 1] or cl[i - 1] > fub[i - 1]) else fub[i - 1]
        flb[i] = lb[i] if (lb[i] > flb[i - 1] or cl[i - 1] < flb[i - 1]) else flb[i - 1]
        if direction == 1 and cl[i] < flb[i]:
            direction = -1
        elif direction == -1 and cl[i] > fub[i]:
            direction = 1
        if direction == 1:
            up_line[i] = flb[i]
        else:
            dn_line[i] = fub[i]
    return up_line, dn_line

def _psar(h, l, step, max_step):
    n = len(h)
    out = np.full(n, np.nan)
    if n < 3:
        return out
    hh, ll = h.tolist(), l.tolist()
    bull = True
    af = step
    ep = hh[0]
    sar = ll[0]
    out[0] = sar
    for i in range(1, n):
        sar = sar + af * (ep - sar)
        if bull:
            sar = min(sar, ll[i - 1], ll[i - 2] if i > 1 else ll[i - 1])
            if ll[i] < sar:
                bull, sar, ep, af = False, ep, ll[i], step
            elif hh[i] > ep:
                ep, af = hh[i], min(af + step, max_step)
        else:
            sar = max(sar, hh[i - 1], hh[i - 2] if i > 1 else hh[i - 1])
            if hh[i] > sar:
                bull, sar, ep, af = True, ep, hh[i], step
            elif ll[i] < ep:
                ep, af = ll[i], min(af + step, max_step)
        out[i] = sar
    return out

def _wma_series(arr, per):
    s = pd.Series(arr, dtype=float)
    n = len(s)
    out = np.full(n, np.nan)
    if n >= per and per >= 1:
        w = np.arange(1, per + 1, dtype=float)
        out[per - 1:] = np.convolve(s.to_numpy(dtype=float), w[::-1], "valid") / w.sum()
    return out

def compute_overlay(kind, df, p):
    close = df["close"]
    n = len(df)
    if kind == "ema":
        return {"v": close.ewm(span=p["period"], adjust=False).mean().to_numpy()}
    if kind == "sma":
        return {"v": close.rolling(p["period"]).mean().to_numpy()}
    if kind == "wma":
        return {"v": _wma_series(close.to_numpy(dtype=float), p["period"])}
    if kind == "hma":
        per = max(2, int(p["period"]))
        half_n = max(1, per // 2)
        sqrt_n = max(1, int(round(math.sqrt(per))))
        wma_half = _wma_series(close.to_numpy(dtype=float), half_n)
        wma_full = _wma_series(close.to_numpy(dtype=float), per)
        diff = 2.0 * wma_half - wma_full
        return {"v": _wma_series(diff, sqrt_n)}
    if kind == "tema":
        e1 = close.ewm(span=p["period"], adjust=False).mean()
        e2 = e1.ewm(span=p["period"], adjust=False).mean()
        e3 = e2.ewm(span=p["period"], adjust=False).mean()
        return {"v": (3.0 * e1 - 3.0 * e2 + e3).to_numpy()}
    if kind == "dema":
        e1 = close.ewm(span=p["period"], adjust=False).mean()
        e2 = e1.ewm(span=p["period"], adjust=False).mean()
        return {"v": (2.0 * e1 - e2).to_numpy()}
    if kind == "vwma":
        per = max(1, int(p["period"]))
        pv = (close * df["volume"]).rolling(per).sum()
        vol = df["volume"].rolling(per).sum().replace(0, np.nan)
        return {"v": (pv / vol).to_numpy()}
    if kind == "alma":
        per = max(3, int(p["period"]))
        sigma = max(0.5, float(p.get("sigma", 6.0)))
        offset = max(0.0, min(1.0, float(p.get("offset", 0.85))))
        m = offset * (per - 1)
        s_den = 2.0 * ((per / sigma) ** 2)
        idx_w = np.arange(per, dtype=float)
        wts = np.exp(-((idx_w - m) ** 2) / max(s_den, 1e-9))
        wts /= np.sum(wts)
        arr = close.to_numpy(dtype=float)
        out = np.full(n, np.nan)
        if n >= per:
            out[per - 1:] = np.convolve(arr, wts[::-1], "valid")
        return {"v": out}
    if kind == "mcginley":
        per = max(1, int(p["period"]))
        arr = close.to_numpy(dtype=float)
        out = np.full(n, np.nan)
        if n > 0:
            out[0] = arr[0]
            for i in range(1, n):
                prev = out[i - 1]
                denom = per * ((arr[i] / max(prev, 1e-12)) ** 4)
                out[i] = prev + (arr[i] - prev) / max(denom, 1.0)
        return {"v": out}
    if kind == "linreg":
        per = max(2, int(p["period"]))
        arr = close.to_numpy(dtype=float)
        out = np.full(n, np.nan)
        if n >= per:
            x = np.arange(per, dtype=float)
            x_mean = x.mean()
            denom = np.sum((x - x_mean) ** 2)
            win = np.lib.stride_tricks.sliding_window_view(arr, per)
            y_mean = win.mean(axis=1)
            slope = np.sum((x - x_mean)[None, :] * (win - y_mean[:, None]), axis=1) / max(denom, 1e-12)
            out[per - 1:] = y_mean + slope * (x[-1] - x_mean)
        return {"v": out}
    if kind == "regchan":
        per = max(5, int(p["period"]))
        mult = float(p.get("mult", 2.0))
        arr = close.to_numpy(dtype=float)
        mid = np.full(n, np.nan)
        up = np.full(n, np.nan)
        low = np.full(n, np.nan)
        if n >= per:
            x = np.arange(per, dtype=float)
            x_mean = x.mean()
            denom = np.sum((x - x_mean) ** 2)
            win = np.lib.stride_tricks.sliding_window_view(arr, per)
            y_mean = win.mean(axis=1)
            slope = np.sum((x - x_mean)[None, :] * (win - y_mean[:, None]), axis=1) / max(denom, 1e-12)
            fitted = y_mean[:, None] + slope[:, None] * (x[None, :] - x_mean)
            std_dev = np.std(win - fitted, axis=1)
            m_val = y_mean + slope * (x[-1] - x_mean)
            mid[per - 1:] = m_val
            up[per - 1:] = m_val + mult * std_dev
            low[per - 1:] = m_val - mult * std_dev
        return {"mid": mid, "up": up, "low": low}
    if kind == "pivots":
        day = df["time"].dt.date
        d_hi = df["high"].groupby(day).transform("max").to_numpy(float)
        d_lo = df["low"].groupby(day).transform("min").to_numpy(float)
        d_cl = df["close"].groupby(day).transform("last").to_numpy(float)
        days_arr = day.to_numpy()
        p_arr = np.full(n, np.nan)
        r1_arr = np.full(n, np.nan)
        s1_arr = np.full(n, np.nan)
        r2_arr = np.full(n, np.nan)
        s2_arr = np.full(n, np.nan)
        prev_stats = {}
        cur_day = None
        last_h = last_l = last_c = None
        for i in range(n):
            d_val = days_arr[i]
            if d_val != cur_day:
                if cur_day is not None and last_h is not None:
                    prev_stats[d_val] = (last_h, last_l, last_c)
                cur_day = d_val
            last_h, last_l, last_c = d_hi[i], d_lo[i], d_cl[i]
            h_ref, l_ref, c_ref = prev_stats.get(d_val, (d_hi[i], d_lo[i], d_cl[i]))
            piv = (h_ref + l_ref + c_ref) / 3.0
            rng = h_ref - l_ref
            p_arr[i] = piv
            r1_arr[i] = 2.0 * piv - l_ref
            s1_arr[i] = 2.0 * piv - h_ref
            r2_arr[i] = piv + rng
            s2_arr[i] = piv - rng
        return {"p": p_arr, "r1": r1_arr, "s1": s1_arr, "r2": r2_arr, "s2": s2_arr}
    if kind == "ichimoku":
        t_len = max(1, int(p.get("tenkan", 9)))
        k_len = max(1, int(p.get("kijun", 26)))
        s_len = max(2, int(p.get("senkou", 52)))
        hi, lo = df["high"], df["low"]
        tenkan = ((hi.rolling(t_len).max() + lo.rolling(t_len).min()) / 2.0).to_numpy()
        kijun = ((hi.rolling(k_len).max() + lo.rolling(k_len).min()) / 2.0).to_numpy()
        span_a_raw = (tenkan + kijun) / 2.0
        span_b_raw = ((hi.rolling(s_len).max() + lo.rolling(s_len).min()) / 2.0).to_numpy()
        shift = min(k_len, max(0, n - 1))
        senkou_a = np.full(n, np.nan)
        senkou_b = np.full(n, np.nan)
        if shift > 0 and n > shift:
            senkou_a[shift:] = span_a_raw[:n - shift]
            senkou_b[shift:] = span_b_raw[:n - shift]
        else:
            senkou_a, senkou_b = span_a_raw, span_b_raw
        return {"tenkan": tenkan, "kijun": kijun, "senkou_a": senkou_a, "senkou_b": senkou_b}
    if kind == "chandelier":
        per = max(1, int(p.get("period", 22)))
        mult = float(p.get("mult", 3.0))
        hi = df["high"].rolling(per).max().to_numpy(float)
        lo = df["low"].rolling(per).min().to_numpy(float)
        atr = _atr(df["high"].to_numpy(float), df["low"].to_numpy(float), close.to_numpy(float), per)
        return {"long_stop": hi - mult * atr, "short_stop": lo + mult * atr}
    if kind == "bb":
        mid = close.rolling(p["period"]).mean()
        dev = close.rolling(p["period"]).std(ddof=0)
        return {
            "mid": mid.to_numpy(),
            "up": (mid + p["mult"] * dev).to_numpy(),
            "low": (mid - p["mult"] * dev).to_numpy(),
        }
    if kind == "vwap":
        typical = (df["high"] + df["low"] + df["close"]) / 3
        day = df["time"].dt.date
        cum_pv = (typical * df["volume"]).groupby(day).cumsum()
        cum_v = df["volume"].groupby(day).cumsum().replace(0, np.nan)
        return {"v": (cum_pv / cum_v).to_numpy()}
    if kind == "supertrend":
        t = _tail(df)
        up, dn = _supertrend(
            t["high"].to_numpy(float), t["low"].to_numpy(float),
            t["close"].to_numpy(float), p["period"], p["mult"]
        )
        return {"up": _pad(up, n), "dn": _pad(dn, n)}
    if kind == "psar":
        t = _tail(df)
        return {"v": _pad(_psar(
            t["high"].to_numpy(float), t["low"].to_numpy(float),
            p["step"], p["max"]
        ), n)}
    if kind == "donchian":
        hi = df["high"].rolling(p["period"]).max()
        lo = df["low"].rolling(p["period"]).min()
        return {"up": hi.to_numpy(), "low": lo.to_numpy(), "mid": ((hi + lo) / 2).to_numpy()}
    if kind == "keltner":
        mid = close.ewm(span=p["period"], adjust=False).mean().to_numpy()
        atr = _atr(df["high"].to_numpy(float), df["low"].to_numpy(float), close.to_numpy(float), p["period"])
        return {"mid": mid, "up": mid + p["mult"] * atr, "low": mid - p["mult"] * atr}
    return {}

def compute_pane(kind, df, p):
    n = len(df)
    close, high, low = df["close"], df["high"], df["low"]
    if kind == "rsi":
        per = p["period"]
        delta = close.diff()
        gain = delta.clip(lower=0).ewm(alpha=1 / per, adjust=False).mean()
        loss = (-delta.clip(upper=0)).ewm(alpha=1 / per, adjust=False).mean()
        rs = gain / loss
        out = np.array(100 - 100 / (1 + rs), dtype=float)
        out[:per] = np.nan
        return {"v": out}
    if kind == "macd":
        f_span = max(1, int(p.get("fast", 12)))
        s_span = max(f_span + 1, int(p.get("slow", 26)))
        sig_span = max(1, int(p.get("signal", 9)))
        c_clean = close.astype(float).ffill().bfill()
        line = c_clean.ewm(span=f_span, adjust=False).mean() - c_clean.ewm(span=s_span, adjust=False).mean()
        sig = line.ewm(span=sig_span, adjust=False).mean()
        return {
            "macd": line.to_numpy(dtype=float),
            "sig": sig.to_numpy(dtype=float),
            "hist": (line - sig).to_numpy(dtype=float),
        }
    if kind == "stoch":
        ll = low.rolling(p["k"]).min()
        hh = high.rolling(p["k"]).max()
        raw = 100 * (close - ll) / (hh - ll).replace(0, np.nan)
        k = raw.rolling(p["smooth"]).mean() if p["smooth"] > 1 else raw
        d = k.rolling(p["d"]).mean() if p["d"] > 1 else k
        return {"k": k.to_numpy(), "d": d.to_numpy()}
    if kind == "stochrsi":
        r_len = max(2, int(p.get("rsi_len", 14)))
        s_len = max(2, int(p.get("stoch_len", 14)))
        k_sm = max(1, int(p.get("k", 3)))
        d_sm = max(1, int(p.get("d", 3)))
        delta = close.diff()
        gain = delta.clip(lower=0).ewm(alpha=1 / r_len, adjust=False).mean()
        loss = (-delta.clip(upper=0)).ewm(alpha=1 / r_len, adjust=False).mean()
        rsi_s = pd.Series(100 - 100 / (1 + (gain / loss)))
        ll = rsi_s.rolling(s_len).min()
        hh = rsi_s.rolling(s_len).max()
        raw = 100 * (rsi_s - ll) / (hh - ll).replace(0, np.nan)
        k = raw.rolling(k_sm).mean() if k_sm > 1 else raw
        d = k.rolling(d_sm).mean() if d_sm > 1 else k
        return {"k": k.to_numpy(), "d": d.to_numpy()}
    if kind == "mfi":
        per = max(2, int(p.get("period", 14)))
        tp = (high + low + close) / 3.0
        mf = tp * df["volume"]
        delta = tp.diff()
        pos_mf = mf.where(delta > 0, 0.0).rolling(per).sum()
        neg_mf = mf.where(delta < 0, 0.0).abs().rolling(per).sum().replace(0, np.nan)
        mfi = 100.0 - (100.0 / (1.0 + (pos_mf / neg_mf)))
        return {"v": mfi.to_numpy()}
    if kind == "roc":
        per = max(1, int(p.get("period", 12)))
        prev = close.shift(per).replace(0, np.nan)
        return {"v": (100.0 * (close - prev) / prev).to_numpy()}
    if kind == "mom":
        per = max(1, int(p.get("period", 10)))
        return {"v": (close - close.shift(per)).to_numpy()}
    if kind == "uo":
        p1 = max(1, int(p.get("p1", 7)))
        p2 = max(2, int(p.get("p2", 14)))
        p3 = max(3, int(p.get("p3", 28)))
        prev_c = close.shift(1)
        bp = close - pd.concat([low, prev_c], axis=1).min(axis=1)
        tr = pd.concat([high - low, (high - prev_c).abs(), (low - prev_c).abs()], axis=1).max(axis=1).replace(0, np.nan)
        avg1 = bp.rolling(p1).sum() / tr.rolling(p1).sum()
        avg2 = bp.rolling(p2).sum() / tr.rolling(p2).sum()
        avg3 = bp.rolling(p3).sum() / tr.rolling(p3).sum()
        uo = 100.0 * (4.0 * avg1 + 2.0 * avg2 + avg3) / 7.0
        return {"v": uo.to_numpy()}
    if kind == "trix":
        per = max(1, int(p.get("period", 15)))
        e1 = close.ewm(span=per, adjust=False).mean()
        e2 = e1.ewm(span=per, adjust=False).mean()
        e3 = e2.ewm(span=per, adjust=False).mean().replace(0, np.nan)
        return {"v": (10000.0 * e3.diff() / e3).to_numpy()}
    if kind == "ao":
        f_len = max(1, int(p.get("fast", 5)))
        s_len = max(2, int(p.get("slow", 34)))
        med = (high + low) / 2.0
        ao = med.rolling(f_len).mean() - med.rolling(s_len).mean()
        return {"v": ao.to_numpy()}
    if kind == "ac":
        f_len = max(1, int(p.get("fast", 5)))
        s_len = max(2, int(p.get("slow", 34)))
        med = (high + low) / 2.0
        ao = med.rolling(f_len).mean() - med.rolling(s_len).mean()
        ac = ao - ao.rolling(f_len).mean()
        return {"v": ac.to_numpy()}
    if kind == "ppo":
        f_len = max(2, int(p.get("fast", 12)))
        s_len = max(3, int(p.get("slow", 26)))
        sig_len = max(1, int(p.get("signal", 9)))
        ema_f = close.ewm(span=f_len, adjust=False).mean()
        ema_s = close.ewm(span=s_len, adjust=False).mean().replace(0, np.nan)
        ppo = 100.0 * (ema_f - ema_s) / ema_s
        sig = ppo.ewm(span=sig_len, adjust=False).mean()
        return {"ppo": ppo.to_numpy(), "sig": sig.to_numpy(), "hist": (ppo - sig).to_numpy()}
    if kind == "apo":
        f_len = max(2, int(p.get("fast", 12)))
        s_len = max(3, int(p.get("slow", 26)))
        apo = close.ewm(span=f_len, adjust=False).mean() - close.ewm(span=s_len, adjust=False).mean()
        return {"v": apo.to_numpy()}
    if kind == "dpo":
        per = max(2, int(p.get("period", 20)))
        shift_bars = per // 2 + 1
        sma = close.rolling(per).mean().shift(shift_bars)
        return {"v": (close - sma).to_numpy()}
    if kind == "cmo":
        per = max(2, int(p.get("period", 14)))
        delta = close.diff()
        up_s = delta.clip(lower=0).rolling(per).sum()
        dn_s = (-delta.clip(upper=0)).rolling(per).sum()
        denom = (up_s + dn_s).replace(0, np.nan)
        return {"v": (100.0 * (up_s - dn_s) / denom).to_numpy()}
    if kind == "adx":
        per = max(2, int(p.get("period", 14)))
        adx_s = max(1, int(p.get("adx_len", 14)))
        h_a, l_a, c_a = high.to_numpy(float), low.to_numpy(float), close.to_numpy(float)
        atr_a = _atr(h_a, l_a, c_a, per)
        up_m = high.diff()
        dn_m = -low.diff()
        plus_dm = up_m.where((up_m > dn_m) & (up_m > 0), 0.0).ewm(alpha=1.0 / per, adjust=False).mean().to_numpy(float)
        minus_dm = dn_m.where((dn_m > up_m) & (dn_m > 0), 0.0).ewm(alpha=1.0 / per, adjust=False).mean().to_numpy(float)
        with np.errstate(divide="ignore", invalid="ignore"):
            p_di = 100.0 * plus_dm / np.where(atr_a > 0, atr_a, np.nan)
            m_di = 100.0 * minus_dm / np.where(atr_a > 0, atr_a, np.nan)
            dx = 100.0 * np.abs(p_di - m_di) / np.where((p_di + m_di) > 0, p_di + m_di, np.nan)
        adx_val = pd.Series(dx).ewm(alpha=1.0 / adx_s, adjust=False).mean().to_numpy(float)
        return {"adx": adx_val, "plus_di": p_di, "minus_di": m_di}
    if kind == "aroon":
        per = max(2, int(p.get("period", 25)))
        h_s, l_s = high.to_numpy(float), low.to_numpy(float)
        a_up = np.full(n, np.nan)
        a_dn = np.full(n, np.nan)
        for i in range(per - 1, n):
            win_h = h_s[i - per + 1:i + 1]
            win_l = l_s[i - per + 1:i + 1]
            bars_since_hi = (per - 1) - int(np.argmax(win_h))
            bars_since_lo = (per - 1) - int(np.argmin(win_l))
            a_up[i] = 100.0 * (per - bars_since_hi) / per
            a_dn[i] = 100.0 * (per - bars_since_lo) / per
        return {"up": a_up, "down": a_dn}
    if kind == "vortex":
        per = max(2, int(p.get("period", 14)))
        prev_c = close.shift(1)
        tr = pd.concat([high - low, (high - prev_c).abs(), (low - prev_c).abs()], axis=1).max(axis=1).rolling(per).sum().replace(0, np.nan)
        vm_plus = (high - low.shift(1)).abs().rolling(per).sum()
        vm_minus = (low - high.shift(1)).abs().rolling(per).sum()
        return {"vi_plus": (vm_plus / tr).to_numpy(), "vi_minus": (vm_minus / tr).to_numpy()}
    if kind == "tsi":
        long_p = max(2, int(p.get("long_p", 25)))
        short_p = max(1, int(p.get("short_p", 13)))
        mom = close.diff().fillna(0.0)
        s1 = mom.ewm(span=long_p, adjust=False).mean().ewm(span=short_p, adjust=False).mean()
        a1 = mom.abs().ewm(span=long_p, adjust=False).mean().ewm(span=short_p, adjust=False).mean().replace(0, np.nan)
        tsi_s = 100.0 * s1 / a1
        sig_s = tsi_s.ewm(span=7, adjust=False).mean()
        return {"tsi": tsi_s.to_numpy(), "sig": sig_s.to_numpy()}
    if kind == "cmf":
        per = max(2, int(p.get("period", 20)))
        rng = (high - low).replace(0, np.nan)
        mfm = ((close - low) - (high - close)) / rng
        mfv = mfm * df["volume"]
        vol_sum = df["volume"].rolling(per).sum().replace(0, np.nan)
        return {"v": (mfv.rolling(per).sum() / vol_sum).to_numpy()}
    if kind == "adl":
        rng = (high - low).replace(0, np.nan)
        mfm = ((close - low) - (high - close)) / rng
        adl = (mfm * df["volume"]).fillna(0.0).cumsum()
        return {"v": adl.to_numpy()}
    if kind == "atr":
        return {"v": _atr(high.to_numpy(float), low.to_numpy(float), close.to_numpy(float), p["period"])}
    if kind == "cci":
        per = p["period"]
        t = _tail(df)
        tp = ((t["high"] + t["low"] + t["close"]) / 3).to_numpy(float)
        out = np.full(len(tp), np.nan)
        if len(tp) >= per:
            win = np.lib.stride_tricks.sliding_window_view(tp, per)
            mean = win.mean(axis=1)
            md = np.abs(win - mean[:, None]).mean(axis=1)
            with np.errstate(divide="ignore", invalid="ignore"):
                val = (tp[per - 1:] - mean) / (0.015 * md)
            val[~np.isfinite(val)] = np.nan
            out[per - 1:] = val
        return {"v": _pad(out, n)}
    if kind == "obv":
        sign = np.sign(close.diff().fillna(0).to_numpy(float))
        return {"v": np.cumsum(sign * df["volume"].to_numpy(float))}
    if kind == "willr":
        per = p["period"]
        ll = low.rolling(per).min()
        hh = high.rolling(per).max()
        out = -100 * (hh - close) / (hh - ll).replace(0, np.nan)
        return {"v": out.to_numpy()}
    return {}

def parse_contracts(contracts):
    if isinstance(contracts, dict):
        contracts = [contracts]
    def usdt(item):
        symbol = str(item.get("symbol", ""))
        quote = str(item.get("quoteCoin") or "")
        return bool(symbol) and (quote == "USDT" or symbol.endswith("_USDT"))
    def tradable(item):
        return str(item.get("state", 0)) in ("0", "0.0", "None", "")
    candidates = [i for i in contracts if isinstance(i, dict) and usdt(i)]
    chosen = [i for i in candidates if tradable(i)] or candidates
    coins, seen = [], set()
    for item in chosen:
        symbol = str(item["symbol"])
        if symbol in seen:
            continue
        seen.add(symbol)
        base = item.get("baseCoin") or symbol.split("_")[0]
        coins.append({"symbol": symbol, "label": f"{base}USDT.P", "base": base})
    coins.sort(key=lambda item: item["label"])
    return coins

def get_contracts():
    with _CACHE_LOCK:
        hit = _CACHE.get("contracts")
    if hit and time.time() - hit[0] < 300:
        return hit[1]
    result = _get_contracts_uncached()
    if result[1]:  # only cache successful lookups, never the offline fallback
        with _CACHE_LOCK:
            _CACHE["contracts"] = (time.time(), result)
    return result

def _get_contracts_uncached():
    fallback = [{"symbol": DEFAULT_SYMBOL, "label": "ZECUSDT.P", "base": "ZEC"}]
    try:
        response = requests.get(f"{MEXC_BASE}/api/v1/contract/detail", timeout=15)
        response.raise_for_status()
        coins = parse_contracts(response.json().get("data") or [])
        return (coins, True) if coins else (fallback, False)
    except Exception:
        return fallback, False

def fetch_klines(symbol, interval, start=None, end=None):
    params = {"interval": interval}
    if start is not None:
        params["start"] = int(start)
    if end is not None:
        params["end"] = int(end)
    response = requests.get(f"{MEXC_BASE}/api/v1/contract/kline/{symbol}", params=params, timeout=15)
    response.raise_for_status()
    raw = response.json().get("data", [])
    if not raw:
        return pd.DataFrame(columns=["time", "open", "close", "high", "low", "volume", "amount"])
    df = pd.DataFrame(raw)
    if df.shape[1] < 7:
        raise ValueError("Unexpected candle format")
    df = df.iloc[:, :7]
    df.columns = ["time", "open", "close", "high", "low", "volume", "amount"]
    df = df.apply(pd.to_numeric, errors="coerce").replace([np.inf, -np.inf], np.nan)
    df = df.dropna(subset=["time", "open", "high", "low", "close"])
    df[["volume", "amount"]] = df[["volume", "amount"]].fillna(0.0)
    df["time"] = pd.to_datetime(df["time"].astype("int64"), unit="s")
    return df.drop_duplicates("time", keep="last").sort_values("time").reset_index(drop=True)

def get_candles(symbol, interval, end=None):
    seconds = INTERVAL_SECONDS[interval]
    now = int(end) if end is not None else int(time.time())
    df = fetch_klines(symbol, interval, start=max(0, now - PAGE * seconds), end=now)
    if df.empty and end is None:
        df = fetch_klines(symbol, interval)
    return df

def get_ticker(symbol):
    response = requests.get(f"{MEXC_BASE}/api/v1/contract/ticker", params={"symbol": symbol}, timeout=5)
    response.raise_for_status()
    data = response.json().get("data")
    if isinstance(data, list):
        data = next((d for d in data if d.get("symbol") == symbol), None)
    if not data:
        raise ValueError("No ticker data")
    price = float(data["lastPrice"])
    rate = data.get("riseFallRate")
    return price, (float(rate) * 100 if rate is not None else None)

def fetch_logo_url(base):
    return ttl_cache(("logo", base.upper()), 3600, lambda: _fetch_logo_url(base))

def _fetch_logo_url(base):
    query = re.sub(r"^\d+", "", base) or base
    try:
        response = requests.get("https://api.coingecko.com/api/v3/search", params={"query": query}, timeout=6)
        response.raise_for_status()
        coins = [c for c in response.json().get("coins", []) if str(c.get("symbol", "")).upper() == query.upper()]
        coins.sort(key=lambda c: c.get("market_cap_rank") or 10 ** 9)
        for coin in coins:
            u = coin.get("large") or coin.get("thumb")
            if u:
                return u
    except Exception:
        pass
    return f"https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/128/color/{query.lower()}.png"

BULLISH_WORDS = {
    "bull", "bullish", "surge", "surges", "rally", "rallies", "gain", "gains",
    "approve", "approved", "approval", "adoption", "partnership", "launch",
    "breakout", "inflow", "inflows", "high", "buy", "accumulates", "upgrade",
    "soar", "soars", "jump", "jumps", "rebound", "growth", "win", "wins",
    "dovish", "cut", "cuts", "easing", "pause", "cooling", "cools", "slows",
    "disinflation", "stimulus", "injects", "liquidity",
}
BEARISH_WORDS = {
    "bear", "bearish", "drop", "drops", "plunge", "plunges", "crash", "crashes",
    "hack", "hacked", "exploit", "ban", "banned", "lawsuit", "sec", "fine",
    "outflow", "outflows", "sell", "dump", "liquidation", "liquidations", "fear",
    "dip", "dips", "fall", "falls", "slump", "shutdown", "shut", "fraud", "seize",
    "hawkish", "hike", "hikes", "tightening", "hotter", "recession", "tariff",
    "tariffs", "war", "default", "stagflation", "inflation",
}
MACRO_KEYWORDS = (
    "cpi", "fomc", "fed", "federal reserve", "powell", "nfp", "non-farm", "nonfarm",
    "payroll", "interest rate", "rate decision", "gdp", "pce", "ppi", "unemployment",
    "jobless", "retail sales", "ism", "pmi", "treasury", "yield", "inflation", "boe",
    "ecb", "boj", "central bank", "balance sheet", "qe", "qt",
)
_MACRO_RE = re.compile(r"\b(?:" + "|".join(re.escape(k) for k in MACRO_KEYWORDS) + r")\b", re.I)

def _is_macro(text):
    return bool(_MACRO_RE.search(text or ""))

def _has_word(text, *words):
    return any(re.search(rf"\b{re.escape(w)}\b", text) for w in words)

NEWS_FEEDS = [
    ("CoinDesk", "CD", "https://www.coindesk.com/arc/outboundfeeds/rss/", False),
    ("Cointelegraph", "CT", "https://cointelegraph.com/rss", False),
    ("ForexLive Macro", "FXL", "https://www.forexlive.com/feed/news", True),
    ("CNBC Economy", "CNBC", "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258", True),
    ("MarketWatch Macro", "MW", "https://feeds.content.dowjones.io/public/rss/MW_topstories", True),
]
CALENDAR_URLS = [
    ("CryptoCraft", "https://nfs.faireconomy.media/cc_calendar_thisweek.json"),
    ("CryptoCraft", "https://nfs.faireconomy.media/cc_calendar_nextweek.json"),
    ("ForexFactory Macro", "https://nfs.faireconomy.media/ff_calendar_thisweek.json"),
]

def _macro_badge(title, default_badge):
    t = (title or "").lower()
    if _has_word(t, "cpi") or "consumer price" in t: return "CPI"
    if _has_word(t, "fomc", "powell") or "federal funds" in t or "fed chair" in t: return "FOMC"
    if _has_word(t, "non-farm", "nonfarm", "nfp", "payroll", "payrolls"): return "NFP"
    if _has_word(t, "gdp"): return "GDP"
    if _has_word(t, "pce"): return "PCE"
    if _has_word(t, "ppi") or "producer price" in t: return "PPI"
    if _has_word(t, "unemployment", "jobless"): return "JOBS"
    if _has_word(t, "rate", "ecb", "boj", "boe"): return "RATE"
    if _is_macro(t): return "MACRO"
    return default_badge

def _parse_num(val_str):
    if not val_str: return None
    m = re.search(r"-?\d+(?:\.\d+)?", str(val_str).replace(",", ""))
    return float(m.group(0)) if m else None

def classify_sentiment(text):
    tokens = set(re.findall(r"[a-z0-9]+", (text or "").lower()))
    bull_hits = len(tokens & BULLISH_WORDS)
    bear_hits = len(tokens & BEARISH_WORDS)
    if bull_hits > bear_hits: return "BULLISH"
    if bear_hits > bull_hits: return "BEARISH"
    return "NEUTRAL"

def _infer_macro_event_sentiment(title, actual_str, forecast_str, impact):
    t = (title or "").lower()
    act = _parse_num(actual_str)
    fcst = _parse_num(forecast_str)
    if act is not None and fcst is not None and act != fcst:
        if _has_word(t, "unemployment", "jobless"):
            return "BULLISH" if act > fcst else "BEARISH"
        if _has_word(t, "cpi", "ppi", "pce", "inflation", "rate", "yield"):
            return "BULLISH" if act < fcst else "BEARISH"
        if _has_word(t, "gdp", "pmi", "ism") or "retail sales" in t:
            return "BULLISH" if act > fcst else "BEARISH"
    sent = classify_sentiment(title)
    if sent == "NEUTRAL" and str(impact).lower() == "high":
        return "HIGH IMPACT"
    return sent

def _http_get(url, parse):
    try:
        resp = requests.get(url, timeout=8, headers={"User-Agent": "Mozilla/5.0"})
        resp.raise_for_status()
        return parse(resp)
    except Exception:
        return None

def _fetch_all(urls, parse):
    with ThreadPoolExecutor(max_workers=max(1, min(8, len(urls)))) as ex:
        return dict(zip(urls, ex.map(lambda u: _http_get(u, parse), urls)))

def fetch_macro_calendars():
    items, seen = [], set()
    fetched = _fetch_all([u for _s, u in CALENDAR_URLS], lambda r: r.json())
    for source_label, url in CALENDAR_URLS:
        events = fetched.get(url)
        if not isinstance(events, list):
            continue
        for ev in events:
            if not isinstance(ev, dict):
                continue
            title = str(ev.get("title") or "").strip()
            country = str(ev.get("country") or "ALL").strip()
            impact = str(ev.get("impact") or "Low").strip()
            date_str = str(ev.get("date") or "").strip()
            forecast = str(ev.get("forecast") or "").strip()
            previous = str(ev.get("previous") or "").strip()
            actual = str(ev.get("actual") or "").strip()
            if not title or not date_str:
                continue
            is_macro_hit = _is_macro(title)
            if source_label != "CryptoCraft" and impact.lower() == "low" and not is_macro_hit:
                continue
            try:
                dt = datetime.fromisoformat(date_str).astimezone(timezone.utc).replace(tzinfo=None)
            except Exception:
                continue
            dedup_key = (title.lower(), country.upper(), int(dt.timestamp() // 60))
            if dedup_key in seen:
                continue
            seen.add(dedup_key)
            parts = [
                "Category: Macroeconomic / Policy Event",
                f"Region / Currency: {country}",
                f"Impact Level: {impact}",
            ]
            if actual: parts.append(f"Actual: {actual}")
            if forecast: parts.append(f"Forecast: {forecast}")
            if previous: parts.append(f"Previous: {previous}")
            items.append({
                "title": f"[{country}] {title}",
                "details": "\n".join(parts),
                "source": source_label,
                "badge": _macro_badge(title, "CC"),
                "url": "https://www.cryptocraft.com/calendar",
                "timestamp": int(dt.replace(tzinfo=timezone.utc).timestamp()),
                "time_str": dt.strftime("%Y-%m-%d %H:%M UTC"),
                "sentiment": _infer_macro_event_sentiment(title, actual, forecast, impact),
                "impact": impact,
                "image_url": None,
                "mentions_coin": True,
                "is_macro": True,
            })
    return items

def fetch_crypto_news(symbol, limit=45):
    return ttl_cache(("news", symbol.upper(), limit), 120, lambda: _fetch_crypto_news(symbol, limit))

def _fetch_crypto_news(symbol, limit=45):
    base = re.sub(r"^\d+", "", symbol.split("_")[0]).upper()
    items = fetch_macro_calendars()
    roots = _fetch_all([f[2] for f in NEWS_FEEDS], lambda r: ET.fromstring(r.content))
    for source_name, default_badge, feed_url, macro_only_filter in NEWS_FEEDS:
        root = roots.get(feed_url)
        if root is None:
            continue
        for node in root.findall(".//item"):
            title = (node.findtext("title") or "").strip()
            desc_raw = (node.findtext("description") or "").strip()
            desc = re.sub(r"<[^>]+>", "", desc_raw).strip()
            link = (node.findtext("link") or "").strip()
            pub_raw = (node.findtext("pubDate") or "").strip()
            combined = f"{title} {desc}"
            is_macro = _is_macro(combined)
            if macro_only_filter and not is_macro:
                continue
            img_url = None
            for child in node:
                if child.tag.endswith("content") or child.tag.endswith("thumbnail"):
                    if child.attrib.get("url"):
                        img_url = child.attrib["url"]
                        break
            if not img_url:
                enc = node.find("enclosure")
                if enc is not None and enc.attrib.get("url"):
                    img_url = enc.attrib["url"]
            if not img_url:
                m = re.search(r'<img[^>]+src=["\']([^"\']+)["\']', desc_raw, re.I)
                if m:
                    img_url = m.group(1)
            try:
                dt = parsedate_to_datetime(pub_raw)
                if dt.tzinfo is not None:
                    dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
            except Exception:
                dt = datetime.now(timezone.utc).replace(tzinfo=None)
            sentiment = classify_sentiment(combined)
            mentions_coin = bool(re.search(rf"\b{re.escape(base)}\b", combined, re.I))
            items.append({
                "title": title or "Market Update",
                "details": desc or "No additional summary available.",
                "source": source_name,
                "badge": _macro_badge(title, default_badge),
                "url": link,
                "timestamp": int(dt.replace(tzinfo=timezone.utc).timestamp()),
                "time_str": dt.strftime("%Y-%m-%d %H:%M UTC"),
                "sentiment": sentiment,
                "impact": "Macro" if is_macro else "News",
                "image_url": img_url,
                "mentions_coin": mentions_coin or is_macro,
                "is_macro": is_macro,
            })
    items.sort(key=lambda x: (not (x["mentions_coin"] or x.get("is_macro")), -x["timestamp"]))
    return items[:limit]
