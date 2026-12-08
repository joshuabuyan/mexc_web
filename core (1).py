import hashlib
import json
import math
import os
import re
import threading
import time
import xml.etree.ElementTree as ET
from collections import Counter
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
    "oi": dict(name="Open Interest", params=[], defaults={}),
    "funding": dict(name="Funding %", params=[], defaults={}),
    "basis": dict(name="Basis %", params=[], defaults={}),
    "lsr": dict(name="Long/Short", params=[], defaults={}),
}
PANE_ORDER = [
    "volume", "rsi", "macd", "stoch", "stochrsi", "mfi", "roc", "mom",
    "uo", "trix", "ao", "ac", "ppo", "apo", "dpo", "cmo", "adx", "aroon",
    "vortex", "tsi", "cmf", "adl", "atr", "cci", "obv", "willr", "oi", "funding", "basis", "lsr", "off"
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

# =====================================================================
# Single-Flight TTL Cache (Coalesces Concurrent Requests Across Users)
# =====================================================================
_CACHE = {}
_CACHE_LOCK = threading.Lock()
_INFLIGHT = {}
_INFLIGHT_LOCK = threading.Lock()

def ttl_cache(key, ttl, producer, stale_ttl=0):
    now = time.time()
    stale_entry = None
    with _CACHE_LOCK:
        hit = _CACHE.get(key)
        if hit:
            age = now - hit[0]
            if age < ttl:
                return hit[1]
            if stale_ttl > 0 and age < stale_ttl:
                stale_entry = hit[1]

    with _INFLIGHT_LOCK:
        ev = _INFLIGHT.get(key)
        if ev is None:
            ev = threading.Event()
            _INFLIGHT[key] = ev
            is_owner = True
        else:
            is_owner = False

    if not is_owner:
        ev.wait(timeout=15.0)
        with _CACHE_LOCK:
            hit = _CACHE.get(key)
            if hit:
                return hit[1]
        if stale_entry is not None:
            return stale_entry
        return producer()

    try:
        value = producer()
        with _CACHE_LOCK:
            if len(_CACHE) > 512:
                cutoff = time.time() - 600
                expired = [k for k, v in _CACHE.items() if v[0] < cutoff]
                for k in expired:
                    _CACHE.pop(k, None)
                if len(_CACHE) > 512:
                    _CACHE.clear()
            _CACHE[key] = (time.time(), value)
        return value
    except Exception:
        if stale_entry is not None:
            return stale_entry
        raise
    finally:
        with _INFLIGHT_LOCK:
            _INFLIGHT.pop(key, None)
            ev.set()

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

def _normalize_mexc_kline_raw(raw):
    """Handle both MEXC contract kline response shapes:
    1) Columnar dict: {"time": [...], "open": [...], "close": [...], "high": [...], "low": [...], "vol": [...], "amount": [...]}
    2) Row list: [[time, open, close, high, low, volume, amount], ...]
    """
    if not raw:
        return pd.DataFrame(columns=["time", "open", "close", "high", "low", "volume", "amount"])
    if isinstance(raw, dict):
        times = raw.get("time") or []
        if not isinstance(times, list) or len(times) == 0:
            return pd.DataFrame(columns=["time", "open", "close", "high", "low", "volume", "amount"])
        df = pd.DataFrame({
            "time": times,
            "open": raw.get("open", []),
            "close": raw.get("close", []),
            "high": raw.get("high", []),
            "low": raw.get("low", []),
            "volume": raw.get("vol") if "vol" in raw else raw.get("volume", [0.0] * len(times)),
            "amount": raw.get("amount", [0.0] * len(times)),
        })
    else:
        df = pd.DataFrame(raw)
        if df.shape[1] < 7:
            raise ValueError("Unexpected candle format")
        df = df.iloc[:, :7]
        df.columns = ["time", "open", "close", "high", "low", "volume", "amount"]

    df = df.apply(pd.to_numeric, errors="coerce").replace([np.inf, -np.inf], np.nan)
    df = df.dropna(subset=["time", "open", "high", "low", "close"])
    if df.empty:
        return pd.DataFrame(columns=["time", "open", "close", "high", "low", "volume", "amount"])
    # Normalize millisecond timestamps if returned in ms
    if float(df["time"].iloc[0]) > 1e12:
        df["time"] = df["time"] // 1000
    df[["volume", "amount"]] = df[["volume", "amount"]].fillna(0.0)
    df["time"] = pd.to_datetime(df["time"].astype("int64"), unit="s")
    return df.drop_duplicates("time", keep="last").sort_values("time").reset_index(drop=True)

def fetch_klines(symbol, interval, start=None, end=None):
    params = {"interval": interval}
    if start is not None:
        params["start"] = int(start)
    if end is not None:
        params["end"] = int(end)
    response = requests.get(f"{MEXC_BASE}/api/v1/contract/kline/{symbol}", params=params, timeout=15)
    response.raise_for_status()
    raw = response.json().get("data")
    return _normalize_mexc_kline_raw(raw)

def get_candles(symbol, interval, start=None, end=None):
    seconds = INTERVAL_SECONDS[interval]
    now = int(end) if end is not None else int(time.time())
    start_ts = int(start) if start is not None else max(0, now - PAGE * seconds)
    # Coalesce concurrent requests for the same (symbol, interval, bucketed window)
    bucket_end = (now // 2) * 2 if end is None else now
    cache_key = ("candles", symbol.upper(), interval, start_ts, bucket_end)
    ttl = 3 if end is None else 60
    return ttl_cache(
        cache_key,
        ttl,
        lambda: _get_candles_uncached(symbol, interval, start_ts, now, end is None),
        stale_ttl=30 if end is None else 300,
    )

def _get_candles_uncached(symbol, interval, start_ts, now, is_live_tail):
    df = fetch_klines(symbol, interval, start=start_ts, end=now)
    if df.empty and is_live_tail:
        df = fetch_klines(symbol, interval)
    return df

def get_ticker(symbol):
    # 1-second single-flight TTL cache prevents N concurrent users from multiplying MEXC ticker calls
    return ttl_cache(
        ("ticker", symbol.upper()),
        1.0,
        lambda: _get_ticker_uncached(symbol),
        stale_ttl=10.0,
    )

def _get_ticker_uncached(symbol):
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
    ok_sources = sum(1 for v in fetched.values() if isinstance(v, list))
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
    return items, ok_sources

def _select_news(items, limit, now=None):
    """Trim to `limit` without losing the nearest upcoming or latest past items."""
    now = time.time() if now is None else now
    today_start = (int(now) + 8 * 3600) // 86400 * 86400 - 8 * 3600  # 00:00 UTC+8
    relevant = lambda x: bool(x["mentions_coin"] or x.get("is_macro"))
    chosen = []
    for group in ([x for x in items if relevant(x)], [x for x in items if not relevant(x)]):
        room = limit - len(chosen)
        if room <= 0:
            break
        future = sorted((x for x in group if x["timestamp"] > now), key=lambda x: x["timestamp"])
        past = sorted((x for x in group if x["timestamp"] <= now), key=lambda x: -x["timestamp"])
        # newest item from yesterday goes to the front so it is always kept
        for i, x in enumerate(past):
            if today_start - 86400 <= x["timestamp"] < today_start:
                past.insert(0, past.pop(i))
                break
        # share the room: up to half for past, the rest for the nearest future
        n_past = min(len(past), max(room // 2, room - len(future)))
        chosen += past[:n_past] + future[:room - n_past]
    chosen.sort(key=lambda x: (not relevant(x), -x["timestamp"]))
    return chosen

def fetch_crypto_news(symbol, limit=45):
    return ttl_cache(
        ("news_meta", symbol.upper(), limit),
        120,
        lambda: _fetch_crypto_news(symbol, limit),
        stale_ttl=600,
    )

def _fetch_crypto_news(symbol, limit=45):
    base = re.sub(r"^\d+", "", symbol.split("_")[0]).upper()
    items, cal_ok = fetch_macro_calendars()
    roots = _fetch_all([f[2] for f in NEWS_FEEDS], lambda r: ET.fromstring(r.content))
    feed_ok = sum(1 for v in roots.values() if v is not None)
    total_sources = len(CALENDAR_URLS) + len(NEWS_FEEDS)
    ok_sources = cal_ok + feed_ok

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
    return {
        "items": _select_news(items, limit),
        "degraded": ok_sources < total_sources,
        "sources_ok": ok_sources,
        "sources_total": total_sources,
        "reason": None if ok_sources > 0 else "all_upstream_news_feeds_unavailable",
    }


# =====================================================================
# CoinGecko Mid/Low-Cap OI Conviction Scanner (Background + Single-Flight)
# =====================================================================
CG_BASE = os.getenv("COINGECKO_API_BASE", "https://api.coingecko.com/api/v3").rstrip("/")
PRICE_BOUNDARY = max(0.1, float(os.getenv("COIN_SCANNER_OI_PRICE_BOUNDARY", "1.9")))
PRICE_BOUNDARY_24H = max(0.1, float(os.getenv("COIN_SCANNER_OI_PRICE_BOUNDARY_24H", "3.5")))
MAX_MARKET_CAP = max(1_000_000.0, float(os.getenv("COIN_SCANNER_OI_MAX_MARKET_CAP", "1500000000")))
LOW_CAP_POOL = max(20, min(150, int(os.getenv("COIN_SCANNER_OI_LOW_CAP_POOL", "100"))))
OUTPUT_LIMIT = max(1, min(100, int(os.getenv("COIN_SCANNER_OI_OUTPUT_LIMIT", "50"))))
# Multi-timeframe thresholds (percent). Funding is a fraction per 8h (0.0005 = 0.05%).
OI_MIN_4H = float(os.getenv("COIN_SCANNER_OI_MIN_4H_PCT", "1.5"))
OI_MIN_1H = float(os.getenv("COIN_SCANNER_OI_MIN_1H_PCT", "0.8"))
PRICE_TRIGGER_15M = float(os.getenv("COIN_SCANNER_PRICE_TRIGGER_15M_PCT", "0.9"))
CROWDED_FUNDING = float(os.getenv("COIN_SCANNER_CROWDED_FUNDING", "0.0005"))
_MIN = 60 * 1000
OI_WINDOWS = {"15m": 15 * _MIN, "1h": 60 * _MIN, "4h": 240 * _MIN, "24h": 1440 * _MIN}
SUPER_COIN_TTL = max(45, int(os.getenv("SUPER_COIN_CACHE_TTL", "90")))
SUPER_COIN_STALE_TTL = max(SUPER_COIN_TTL, int(os.getenv("SUPER_COIN_STALE_TTL", "600")))

STABLES = {
    "USDT", "USDC", "BUSD", "TUSD", "FDUSD", "DAI", "USDE", "USDS", "PYUSD",
    "FRAX", "LUSD", "GUSD", "USD0", "EURC", "EURS", "XAUT", "PAXG",
}
LEVERAGED_SUFFIXES = ("UP", "DOWN", "BULL", "BEAR", "2L", "2S", "3L", "3S", "5L", "5S")

_SUPER_COIN_LOCK = threading.Lock()
_SUPER_COIN_EVENT = threading.Event()
_SUPER_COIN_STATE = {
    "payload": None,
    "fetched_at": 0.0,
    "backoff_until": 0.0,
    "in_flight": False,
    "last_error": None,
}
_SC_BG_STARTED = False


def _sc_float(value, default=None):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return default
    return number if math.isfinite(number) else default


def _sc_symbol(value):
    return re.sub(r"[^A-Z0-9]", "", str(value or "").upper())


def _sc_excluded(symbol, name):
    sym = _sc_symbol(symbol)
    upper_name = str(name or "").upper()
    if not sym or sym in STABLES:
        return True
    if any(sym.endswith(suffix) and len(sym) > len(suffix) + 1 for suffix in LEVERAGED_SUFFIXES):
        return True
    return any(word in upper_name for word in ("STABLECOIN", "WRAPPED ", "BRIDGED ", "PEGGED ", "STAKED "))


def _sc_http_json(session, url, params=None, timeout=15, api_key=""):
    headers = {"x-cg-demo-api-key": api_key} if api_key and url.startswith(CG_BASE) else None
    for attempt in range(3):
        try:
            resp = session.get(url, params=params, headers=headers, timeout=timeout)
            if 400 <= resp.status_code < 500 and resp.status_code != 429:
                return None
            if resp.status_code == 429:
                if not url.startswith(CG_BASE):
                    time.sleep(1.0 + attempt)
                    continue
                retry_after = _sc_float(resp.headers.get("Retry-After"), 2.5 + attempt * 2.0) or (2.5 + attempt * 2.0)
                with _SUPER_COIN_LOCK:
                    _SUPER_COIN_STATE["backoff_until"] = max(
                        float(_SUPER_COIN_STATE.get("backoff_until") or 0.0),
                        time.time() + min(30.0, max(2.0, retry_after)),
                    )
                    _SUPER_COIN_STATE["last_error"] = "rate_limited_429"
                time.sleep(min(4.0, 1.5 + attempt * 1.2))
                continue
            resp.raise_for_status()
            return resp.json()
        except (requests.RequestException, ValueError) as exc:
            if attempt == 2:
                with _SUPER_COIN_LOCK:
                    if not _SUPER_COIN_STATE.get("last_error"):
                        _SUPER_COIN_STATE["last_error"] = f"upstream_error:{type(exc).__name__}"
                return None
            time.sleep(0.5 * (attempt + 1))
    return None


def _compute_mtf_price_changes_from_klines(session, symbol):
    """15m / 1H / 4H price change from closed MEXC 15m candles (one request)."""
    now = int(time.time())
    try:
        resp = session.get(
            f"{MEXC_BASE}/api/v1/contract/kline/{symbol}_USDT",
            params={"interval": "Min15", "start": now - 24 * 900, "end": now},
            timeout=8,
        )
        if resp.status_code != 200:
            return None
        raw = resp.json().get("data")
        if isinstance(raw, dict):
            pairs = zip(raw.get("time") or [], raw.get("close") or [])
        else:  # row list: [time, open, close, ...]
            pairs = [(row[0], row[2]) for row in (raw or [])]
        closes = {}
        for ts, close in pairs:
            ts, close = _sc_float(ts, 0.0) or 0.0, _sc_float(close, 0.0) or 0.0
            ts = ts / 1000 if ts > 1e12 else ts
            if close > 0 and ts + 900 <= now:  # skip the candle still forming
                closes[int(ts)] = close
        if not closes:
            return None
        last = max(closes)
        if now - last > 2 * 900 + 60:
            return None
        out = {}
        for name, seconds in (("15m", 900), ("1h", 3600), ("4h", 14400)):
            past = closes.get(last - seconds)
            out[name] = (closes[last] / past - 1.0) * 100.0 if past else None
        return out
    except Exception:
        return None


def _sc_passes_any_volatility(c15m, c1h, c4h, c24h):
    checks = ((c15m, PRICE_TRIGGER_15M), (c1h, PRICE_BOUNDARY), (c4h, PRICE_BOUNDARY), (c24h, PRICE_BOUNDARY_24H))
    return any(value is not None and abs(value) >= limit for value, limit in checks)


def _sign(value):
    return 0 if value is None or value == 0 else (1 if value > 0 else -1)


def _sc_classification(price, oi):
    """Return (label, direction, golden_early, confluence_4h_1h)."""
    d4, d1, d15 = _sign(price.get("4h")), _sign(price.get("1h")), _sign(price.get("15m"))
    oi4, oi1, oi15 = oi.get("4h"), oi.get("1h"), oi.get("15m")
    expanding_1h = oi1 is not None and oi1 >= OI_MIN_1H
    confluence = bool(d4 and d4 == d1 and expanding_1h and oi4 is not None and oi4 >= OI_MIN_4H)
    golden = bool(
        d1 and d15 == d1 and expanding_1h and oi15 is not None and oi15 > 0
        and abs(price["15m"]) >= PRICE_TRIGGER_15M
    )
    direction = d1 if golden else (d4 or d1)
    side = "LONG" if direction >= 0 else "SHORT"
    if golden:
        label = "4H+1H+15m GOLD" if confluence else f"15m GOLD {side}"
    elif confluence:
        label = f"4H+1H {side}"
    elif d4 > 0 and oi4 is not None and oi4 < 0:
        label = "SHORT COVERING"
    elif d4 < 0 and oi4 is not None and oi4 < 0:
        label = "LONG LIQUIDATION"
    else:
        label = "WATCH"
    return label, ("BULLISH" if direction >= 0 else "BEARISH"), golden, confluence


def _conviction_score(price, oi, change_24h, golden, confluence, crowded, direction):
    d = 1 if direction == "BULLISH" else -1
    score = 0.0
    for name, minimum, weight in (("4h", OI_MIN_4H, 3.0), ("1h", OI_MIN_1H, 2.0)):
        value, move = oi.get(name), _sign(price.get(name))
        if value is not None and value > 0 and move:
            # positive when price agrees with the setup direction, negative when it fights it
            score += move * d * weight * min(value / max(minimum, 0.01), 5.0)
    score += 6.0 if confluence else 0.0
    score += 5.0 if golden else 0.0
    score += 1.0 if _sign(change_24h) == d else 0.0
    score -= 6.0 if crowded else 0.0
    return round(score, 2)


def _funding_per_8h(session, symbol):
    """Largest-magnitude funding rate seen on Binance, Bybit and MEXC."""
    rates = []
    data = _sc_http_json(session, "https://fapi.binance.com/fapi/v1/premiumIndex",
                         params={"symbol": f"{symbol}USDT"}, timeout=8)
    if isinstance(data, dict):
        rates.append(_sc_float(data.get("lastFundingRate")))
    data = _sc_http_json(session, "https://api.bybit.com/v5/market/tickers",
                         params={"category": "linear", "symbol": f"{symbol}USDT"}, timeout=8)
    rows = ((data.get("result") or {}).get("list") or []) if isinstance(data, dict) else []
    if rows:
        rate = _sc_float(rows[0].get("fundingRate"))
        hours = _sc_float(rows[0].get("fundingIntervalHour"), 8.0) or 8.0
        rates.append(None if rate is None else rate * 8.0 / hours)
    data = _sc_http_json(session, f"{MEXC_BASE}/api/v1/contract/funding_rate/{symbol}_USDT", timeout=8)
    row = data.get("data") if isinstance(data, dict) else None
    if isinstance(row, dict):
        rate = _sc_float(row.get("fundingRate"))
        hours = _sc_float(row.get("collectCycle"), 8.0) or 8.0
        rates.append(None if rate is None else rate * 8.0 / hours)
    rates = [r for r in rates if r is not None]
    return max(rates, key=abs) if rates else None


def _oi_mtf(points, venue):
    """points: [(timestamp_ms, quantity, usd_notional)] -> OI change per window.

    Changes use quantity (coins/contracts) so that price moves alone do not
    read as new positions; usd_notional is only the weight between venues.
    """
    points = sorted(p for p in points if p[0] > 0 and p[1] > 0 and p[2] > 0)
    if len(points) < 2:
        return None
    latest_ts, latest_qty, latest_usd = points[-1]
    if time.time() * 1000 - latest_ts > 90 * _MIN:
        return None
    changes = {}
    for name, window in OI_WINDOWS.items():
        target = latest_ts - window
        old_ts, old_qty, _ = min(points[:-1], key=lambda p: abs(p[0] - target))
        if abs(old_ts - target) <= min(window * 0.4, 180 * _MIN):
            changes[name] = (latest_qty / old_qty - 1.0) * 100.0
    return {"venue": venue, "usd": latest_usd, "changes": changes} if changes else None


def _ts(value):
    return int(_sc_float(value, 0.0) or 0)


def _num_or_zero(value):
    return _sc_float(value, 0.0) or 0.0


def _binance_oi_mtf(session, symbol):
    rows = _sc_http_json(
        session,
        "https://fapi.binance.com/futures/data/openInterestHist",
        params={"symbol": f"{symbol}USDT", "period": "15m", "limit": 100},
        timeout=10,
    )
    if not isinstance(rows, list):
        return None
    return _oi_mtf([(_ts(r.get("timestamp")), _num_or_zero(r.get("sumOpenInterest")),
                     _num_or_zero(r.get("sumOpenInterestValue"))) for r in rows if isinstance(r, dict)], "Binance")


def _bybit_oi_mtf(session, symbol):
    contract = f"{symbol}USDT"
    payload = _sc_http_json(
        session,
        "https://api.bybit.com/v5/market/open-interest",
        params={"category": "linear", "symbol": contract, "intervalTime": "15min", "limit": 100},
        timeout=10,
    )
    rows = ((payload.get("result") or {}).get("list") or []) if isinstance(payload, dict) else []
    if not rows:
        return None
    ticker = _sc_http_json(session, "https://api.bybit.com/v5/market/tickers",
                           params={"category": "linear", "symbol": contract}, timeout=8)
    listed = ((ticker.get("result") or {}).get("list") or []) if isinstance(ticker, dict) else []
    price = _num_or_zero(listed[0].get("lastPrice")) if listed else 0.0
    return _oi_mtf([(_ts(r.get("timestamp")), _num_or_zero(r.get("openInterest")),
                     _num_or_zero(r.get("openInterest")) * price) for r in rows if isinstance(r, dict)], "Bybit")


_OKX_LOCK = threading.Lock()
_OKX_NEXT = 0.0


def _okx_oi_mtf(session, symbol):
    global _OKX_NEXT
    with _OKX_LOCK:  # space requests out to stay under OKX's rate limit
        wait = _OKX_NEXT - time.time()
        if wait > 0:
            time.sleep(wait)
        _OKX_NEXT = time.time() + 0.25
    payload = _sc_http_json(
        session,
        "https://www.okx.com/api/v5/rubik/stat/contracts/open-interest-history",
        params={"instId": f"{symbol}-USDT-SWAP", "period": "5m", "limit": 100},
        timeout=10,
    )
    rows = (payload.get("data") or []) if isinstance(payload, dict) else []
    # Row: [timestamp_ms, contracts, base_currency, usd]. 100 x 5m covers ~8h.
    return _oi_mtf([(_ts(r[0]), _num_or_zero(r[2]), _num_or_zero(r[3]))
                    for r in rows if isinstance(r, list) and len(r) >= 4], "OKX")


def _gate_oi_mtf(session, symbol):
    rows = _sc_http_json(
        session,
        "https://api.gateio.ws/api/v4/futures/usdt/contract_stats",
        params={"contract": f"{symbol}_USDT", "interval": "15m", "limit": 100},
        timeout=10,
    )
    if not isinstance(rows, list):
        return None
    return _oi_mtf([(_ts(r.get("time")) * 1000, _num_or_zero(r.get("open_interest")),
                     _num_or_zero(r.get("open_interest_usd"))) for r in rows if isinstance(r, dict)], "Gate")


def _htx_oi_mtf(session, symbol):
    # HTX has no 15m history, so it contributes to 1H / 4H / 24H only
    payload = _sc_http_json(
        session,
        "https://api.hbdm.com/linear-swap-api/v1/swap_his_open_interest",
        params={"contract_code": f"{symbol}-USDT", "contract_type": "swap",
                "period": "60min", "amount_type": 2, "size": 30},
        timeout=10,
    )
    data = payload.get("data") if isinstance(payload, dict) else None
    rows = (data.get("tick") or []) if isinstance(data, dict) else []
    return _oi_mtf([(_ts(r.get("ts")), _num_or_zero(r.get("volume")), _num_or_zero(r.get("value")))
                    for r in rows if isinstance(r, dict)], "HTX")


# MEXC publishes only current open interest, so its history is recorded here.
# It is held in memory: a restart clears it. MEXC rejoins the 15m window after
# about 15 minutes, 4H after 4 hours and 24H after a day.
_MEXC_STEP_MS = 5 * 60 * 1000
_MEXC_HISTORY = {}  # contract -> [(timestamp_ms, contracts, usd_notional)]
_MEXC_LATEST = {}
_MEXC_SIZES = {}
_MEXC_LOCK = threading.Lock()


def _record_mexc_oi(session):
    if not _MEXC_SIZES:
        detail = _sc_http_json(session, f"{MEXC_BASE}/api/v1/contract/detail", timeout=15)
        for row in (detail.get("data") or []) if isinstance(detail, dict) else []:
            size = _sc_float(row.get("contractSize"), 0.0) or 0.0
            if size > 0:
                _MEXC_SIZES[str(row.get("symbol"))] = size
    payload = _sc_http_json(session, f"{MEXC_BASE}/api/v1/contract/ticker", timeout=10)
    rows = (payload.get("data") or []) if isinstance(payload, dict) else []
    now_ms = int(time.time() * 1000)
    with _MEXC_LOCK:
        _MEXC_LATEST.clear()
        for row in rows if isinstance(rows, list) else []:
            contract = str(row.get("symbol"))
            notional = ((_sc_float(row.get("holdVol"), 0.0) or 0.0)
                        * (_sc_float(row.get("lastPrice"), 0.0) or 0.0)
                        * _MEXC_SIZES.get(contract, 0.0))
            if notional <= 0:
                continue
            point = (now_ms, _sc_float(row.get("holdVol"), 0.0), notional)
            _MEXC_LATEST[contract] = point
            history = _MEXC_HISTORY.setdefault(contract, [])
            if not history or now_ms - history[-1][0] >= _MEXC_STEP_MS:
                history.append(point)
            while history and now_ms - history[0][0] > 27 * 60 * 60 * 1000:
                history.pop(0)


def _mexc_oi_mtf(session, symbol):
    contract = f"{symbol}_USDT"
    with _MEXC_LOCK:
        latest = _MEXC_LATEST.get(contract)
        history = list(_MEXC_HISTORY.get(contract, []))
    if not latest:
        return None
    return _oi_mtf([p for p in history if p[0] < latest[0]] + [latest], "MEXC")


def _aggregate_oi_mtf(session, symbol):
    """Notional-weighted OI change per window across every venue that answers."""
    seen = []
    for collector in (_binance_oi_mtf, _bybit_oi_mtf, _okx_oi_mtf, _gate_oi_mtf, _htx_oi_mtf, _mexc_oi_mtf):
        try:
            item = collector(session, symbol)
        except Exception:
            item = None
        if item:
            seen.append(item)
    if not seen:
        return None
    changes = {}
    for name in OI_WINDOWS:
        having = [v for v in seen if name in v["changes"]]
        total = sum(v["usd"] for v in having)
        changes[name] = sum(v["changes"][name] * v["usd"] for v in having) / total if total else None
    return {
        "changes": changes,
        "oi_now_usd": sum(v["usd"] for v in seen),
        "oi_sources": [v["venue"] for v in seen],
    }


MIN_ROWS = max(1, min(30, int(os.getenv("COIN_SCANNER_MIN_ROWS", "8"))))


def _sc_basic_row(symbol, price, label, change_24h=None, cg=None, tradable=True):
    """Row with real price data but no OI signal; never scored as a setup."""
    cg, price = cg or {}, price or {}
    return {
        "rank": 0,
        "symbol": symbol,
        "mexc_symbol": f"{symbol}_USDT" if tradable else "",
        "name": str(cg.get("name") or symbol),
        "market_cap_rank": int(_sc_float(cg.get("market_cap_rank"), 0.0) or 0),
        "market_cap": _sc_float(cg.get("market_cap"), 0.0) or 0.0,
        "price": _sc_float(cg.get("current_price"), 0.0) or 0.0,
        "change_15m": price.get("15m"),
        "change_1h": price.get("1h"),
        "change_4h": price.get("4h"),
        "change_24h": change_24h,
        "oi_change_15m_pct": None,
        "oi_change_1h_pct": None,
        "oi_change_4h_pct": None,
        "oi_change_24h_pct": None,
        "oi_now_usd": None,
        "oi_sources": [],
        "funding_8h": None,
        "crowded_funding": False,
        "golden_early": False,
        "confluence_4h_1h": False,
        "direction": "none",
        "classification": label,
        "label": label,
        "conviction_score": 0.0,
    }


def _sc_move(item):
    price = item.get("price_changes") or {}
    values = [price.get("15m"), price.get("1h"), price.get("4h"),
              item.get("change_1h"), item.get("change_24h")]
    return max((abs(v) for v in values if v is not None), default=0.0)


def _sc_mexc_only_rows():
    """Last resort when CoinGecko gives nothing: biggest MEXC futures movers."""
    session = requests.Session()
    try:
        resp = session.get(f"{MEXC_BASE}/api/v1/contract/ticker", timeout=8)
        resp.raise_for_status()
        movers = []
        for t in resp.json().get("data") or []:
            base, _, quote = str(t.get("symbol") or "").partition("_")
            change = _sc_float(t.get("riseFallRate"))
            if (quote != "USDT" or change is None or base in ("BTC", "ETH")
                    or (_sc_float(t.get("amount24"), 0.0) or 0.0) < 500_000
                    or _sc_excluded(base, base)):
                continue
            movers.append((abs(change), base, change * 100.0))
        movers.sort(reverse=True)
        movers = movers[:MIN_ROWS]
        with ThreadPoolExecutor(max_workers=6) as ex:
            prices = list(ex.map(lambda m: _compute_mtf_price_changes_from_klines(session, m[1]), movers))
        rows = [_sc_basic_row(base, price, "MEXC ONLY", change)
                for (_, base, change), price in zip(movers, prices)]
        for idx, row in enumerate(rows, start=1):
            row["rank"] = idx
        return rows
    except Exception:
        return []
    finally:
        session.close()


def _build_super_coins_snapshot():
    api_key = os.getenv("COINGECKO_API_KEY") or ""
    session = requests.Session()
    session.headers.update({
        "User-Agent": "MEXC-Chart-SuperCoin-Scanner/1.0",
        "Accept": "application/json",
    })
    try:
        try:
            _record_mexc_oi(session)  # before CoinGecko, so history grows even if it fails
        except Exception:
            pass
        cg_rows = []
        pages_ok = 0
        for page in (1, 2):
            payload = _sc_http_json(
                session,
                f"{CG_BASE}/coins/markets",
                params={
                    "vs_currency": "usd",
                    "order": "market_cap_desc",
                    "per_page": 250,
                    "page": page,
                    "sparkline": "false",
                    "price_change_percentage": "1h,24h",
                    "precision": "full",
                },
                timeout=18,
                api_key=api_key,
            )
            if isinstance(payload, list):
                pages_ok += 1
                cg_rows.extend(item for item in payload if isinstance(item, dict))
            if page == 1:
                time.sleep(0.8)

        if pages_ok == 0:
            raise RuntimeError("coingecko_markets_unavailable")

        dedup = {}
        for row in cg_rows:
            coin_id = str(row.get("id") or "").strip()
            rank = int(_sc_float(row.get("market_cap_rank"), 0.0) or 0)
            mcap = _sc_float(row.get("market_cap"), 0.0) or 0.0
            if not coin_id or rank < 50 or rank > 500 or mcap <= 0 or mcap >= MAX_MARKET_CAP:
                continue
            if _sc_excluded(str(row.get("symbol") or ""), str(row.get("name") or "")):
                continue
            dedup[coin_id] = row

        symbol_counts = Counter(_sc_symbol(row.get("symbol")) for row in dedup.values())
        candidates = []
        for cg in dedup.values():
            sym = _sc_symbol(cg.get("symbol"))
            if not sym or symbol_counts[sym] > 1:
                continue
            mcap = _sc_float(cg.get("market_cap"), 0.0) or 0.0
            c1h = _sc_float(cg.get("price_change_percentage_1h_in_currency"))
            c24h = _sc_float(cg.get("price_change_percentage_24h"))
            if c1h is None and c24h is None:
                continue
            candidates.append({
                "cg": cg,
                "symbol": sym,
                "market_cap": mcap,
                "change_1h": c1h,
                "change_24h": c24h,
            })

        candidates.sort(key=lambda item: item["market_cap"])
        lowest_pool = candidates[:LOW_CAP_POOL]

        with ThreadPoolExecutor(max_workers=6) as ex:
            prices = list(ex.map(lambda i: _compute_mtf_price_changes_from_klines(session, i["symbol"]), lowest_pool))
        tradable = []  # only coins with a live MEXC perpetual can be opened on the chart
        for item, price in zip(lowest_pool, prices):
            if price:
                item["price_changes"] = price
                tradable.append(item)
        volatile = [
            item for item in tradable
            if _sc_passes_any_volatility(item["price_changes"]["15m"], item["price_changes"]["1h"],
                                         item["price_changes"]["4h"], item.get("change_24h"))
        ]

        with ThreadPoolExecutor(max_workers=6) as ex:
            oi_map = dict(zip(
                [i["symbol"] for i in volatile],
                ex.map(lambda i: _aggregate_oi_mtf(session, i["symbol"]), volatile),
            ))
            with_oi = [i for i in volatile if oi_map.get(i["symbol"])]
            funding = dict(zip(
                [i["symbol"] for i in with_oi],
                ex.map(lambda i: _funding_per_8h(session, i["symbol"]), with_oi),
            ))

        super_coins = []
        for item in with_oi:
            oi, price = oi_map[item["symbol"]], item["price_changes"]
            changes = oi["changes"]
            if changes.get("4h") is None and changes.get("1h") is None:
                continue
            rate = funding.get(item["symbol"])
            crowded = rate is not None and abs(rate) >= CROWDED_FUNDING
            label, direction, golden, confluence = _sc_classification(price, changes)
            cg = item["cg"]
            super_coins.append({
                "rank": 0,
                "symbol": item["symbol"],
                "mexc_symbol": f"{item['symbol']}_USDT",
                "name": str(cg.get("name") or item["symbol"]),
                "market_cap_rank": int(_sc_float(cg.get("market_cap_rank"), 0.0) or 0),
                "market_cap": item["market_cap"],
                "price": _sc_float(cg.get("current_price"), 0.0) or 0.0,
                "change_15m": price["15m"],
                "change_1h": price["1h"],
                "change_4h": price["4h"],
                "change_24h": item.get("change_24h"),
                "oi_change_15m_pct": changes.get("15m"),
                "oi_change_1h_pct": changes.get("1h"),
                "oi_change_4h_pct": changes.get("4h"),
                "oi_change_24h_pct": changes.get("24h"),
                "oi_now_usd": oi["oi_now_usd"],
                "oi_sources": oi["oi_sources"],
                "funding_8h": rate,
                "crowded_funding": crowded,
                "golden_early": golden,
                "confluence_4h_1h": confluence,
                "direction": direction,
                "classification": label,
                "label": label,
                "conviction_score": _conviction_score(price, changes, item.get("change_24h"),
                                                      golden, confluence, crowded, direction),
            })

        super_coins.sort(
            key=lambda r: (r["conviction_score"], abs(r["oi_change_4h_pct"] or 0.0), -r["market_cap"]),
            reverse=True,
        )
        # never leave the table short: add real price-only rows below the signals
        shown = {row["symbol"] for row in super_coins}
        for item in sorted(lowest_pool, key=lambda i: (bool(i.get("price_changes")), _sc_move(i)), reverse=True):
            if len(super_coins) >= MIN_ROWS:
                break
            if item["symbol"] in shown:
                continue
            price = item.get("price_changes")
            if not price:  # MEXC candles unavailable: CoinGecko 1H only
                price, label = {"1h": item.get("change_1h")}, "NO MEXC DATA"
            elif item["symbol"] in oi_map:
                label = "NO OI YET"
            else:
                label = "QUIET - NO SIGNAL"
            super_coins.append(_sc_basic_row(
                item["symbol"], price, label, item.get("change_24h"), item["cg"],
                tradable=bool(item.get("price_changes")),
            ))
        super_coins = super_coins[:OUTPUT_LIMIT]
        for idx, row in enumerate(super_coins, start=1):
            row["rank"] = idx

        prices_missing = bool(lowest_pool) and not tradable
        oi_missing = bool(volatile) and not any(oi_map.values())
        now_ts = int(time.time())
        version_basis = json.dumps(
            [(r["rank"], r["symbol"], r["label"], r["golden_early"]) for r in super_coins],
            separators=(",", ":"),
        )
        version_hash = hashlib.sha256(version_basis.encode("utf-8")).hexdigest()[:12]

        return {
            "title": "CoinGecko Mid/Low-Cap OI Conviction",
            "classification": "OI CONVICTION",
            "coins": super_coins,
            "count": len(super_coins),
            "updated_at": now_ts,
            "updated_iso": datetime.fromtimestamp(now_ts, tz=timezone.utc).strftime("%H:%M:%S UTC"),
            "version": version_hash,
            "cache_ttl": SUPER_COIN_TTL,
            "rate_limited": False,
            "degraded": pages_ok < 2 or oi_missing or prices_missing,
            "reason": "mexc_prices_unavailable" if prices_missing else "open_interest_unavailable" if oi_missing else (None if pages_ok == 2 else "partial_coingecko_pages"),
        }
    finally:
        session.close()


def _refresh_super_coins_singleflight():
    with _SUPER_COIN_LOCK:
        if _SUPER_COIN_STATE["in_flight"]:
            return False
        _SUPER_COIN_STATE["in_flight"] = True
        _SUPER_COIN_STATE["last_error"] = None
        _SUPER_COIN_EVENT.clear()

    try:
        fresh_payload = _build_super_coins_snapshot()
        with _SUPER_COIN_LOCK:
            _SUPER_COIN_STATE["payload"] = fresh_payload
            _SUPER_COIN_STATE["fetched_at"] = time.time()
            _SUPER_COIN_STATE["last_error"] = None
            _SUPER_COIN_STATE["in_flight"] = False
            _SUPER_COIN_EVENT.set()
        return True
    except Exception as exc:
        with _SUPER_COIN_LOCK:
            _SUPER_COIN_STATE["in_flight"] = False
            if not _SUPER_COIN_STATE.get("last_error"):
                _SUPER_COIN_STATE["last_error"] = f"{type(exc).__name__}:{exc}"
            _SUPER_COIN_EVENT.set()
        return False


def start_super_coin_background_worker():
    global _SC_BG_STARTED
    with _SUPER_COIN_LOCK:
        if _SC_BG_STARTED:
            return
        _SC_BG_STARTED = True

    def _loop():
        while True:
            now = time.time()
            with _SUPER_COIN_LOCK:
                fetched_at = float(_SUPER_COIN_STATE["fetched_at"] or 0.0)
                backoff_until = float(_SUPER_COIN_STATE["backoff_until"] or 0.0)
            age = now - fetched_at
            if now >= backoff_until and age >= max(30, SUPER_COIN_TTL - 10):
                _refresh_super_coins_singleflight()
            time.sleep(10)

    t = threading.Thread(target=_loop, name="super-coin-bg-refresher", daemon=True)
    t.start()


def get_super_coins(force=False):
    payload = _get_super_coins(force)
    if payload.get("coins"):
        return payload
    rows = ttl_cache(("sc_mexc_only",), 60, _sc_mexc_only_rows)
    if not rows:
        return payload
    return dict(
        payload,
        coins=rows,
        count=len(rows),
        version="mexc-only",
        degraded=True,
        reason=payload.get("reason") or "mexc_only_fallback",
    )


def _get_super_coins(force=False):
    start_super_coin_background_worker()
    now = time.time()
    with _SUPER_COIN_LOCK:
        cached = _SUPER_COIN_STATE["payload"]
        fetched_at = float(_SUPER_COIN_STATE["fetched_at"] or 0.0)
        backoff_until = float(_SUPER_COIN_STATE["backoff_until"] or 0.0)
        in_flight = bool(_SUPER_COIN_STATE["in_flight"])
        last_err = _SUPER_COIN_STATE.get("last_error")

    age = now - fetched_at if cached else float("inf")
    fresh = cached is not None and age < SUPER_COIN_TTL
    if fresh and not force:
        return dict(cached, cached_age_sec=int(age), stale=False)

    if cached is not None and now < backoff_until and age < SUPER_COIN_STALE_TTL:
        return dict(
            cached,
            cached_age_sec=int(age),
            stale=True,
            rate_limited=True,
            degraded=True,
            reason=last_err or "rate_limited_backoff",
        )

    # If stale data exists, serve immediately and trigger async refresh so request latency stays near 0ms
    if cached is not None and age < SUPER_COIN_STALE_TTL and not force:
        if not in_flight:
            threading.Thread(target=_refresh_super_coins_singleflight, daemon=True).start()
        return dict(cached, cached_age_sec=int(age), stale=True)

    if in_flight:
        _SUPER_COIN_EVENT.wait(timeout=18.0)
    else:
        _refresh_super_coins_singleflight()

    with _SUPER_COIN_LOCK:
        updated = _SUPER_COIN_STATE["payload"]
        f_at = float(_SUPER_COIN_STATE["fetched_at"] or 0.0)
        err = _SUPER_COIN_STATE.get("last_error")

    if updated is not None:
        up_age = int(max(0.0, time.time() - f_at))
        return dict(
            updated,
            cached_age_sec=up_age,
            stale=up_age >= SUPER_COIN_TTL,
            degraded=bool(updated.get("degraded")) or bool(err),
            reason=err or updated.get("reason"),
        )

    now_ts = int(time.time())
    is_429 = bool(err and "429" in err)
    return {
        "title": "CoinGecko Mid/Low-Cap OI Conviction",
        "classification": "SUPER COIN",
        "coins": [],
        "count": 0,
        "updated_at": now_ts,
        "updated_iso": datetime.fromtimestamp(now_ts, tz=timezone.utc).strftime("%H:%M:%S UTC"),
        "version": "empty",
        "cache_ttl": SUPER_COIN_TTL,
        "cached_age_sec": 0,
        "stale": True,
        "rate_limited": is_429,
        "degraded": True,
        "reason": err or "upstream_unavailable",
    }



# =====================================================================
# Derivatives panes: Open Interest, Funding, Basis (futures-only data)
# =====================================================================
DERIV_KINDS = ("oi", "funding", "basis", "lsr")

_OI_PERIOD = {"Min1": "5m", "Min5": "5m", "Min15": "15m", "Min60": "1h", "Hour4": "4h",
              "Day1": "1d", "Week1": "1d", "Month1": "1d"}
_BYBIT_OI_PERIOD = {"5m": "5min", "15m": "15min", "30m": "30min", "1h": "1h", "4h": "4h", "1d": "1d"}


_DERIV_HTTP = requests.Session()
_DERIV_HTTP.headers.update({"User-Agent": "Mozilla/5.0 (compatible; MexcFuturesChart/1.0)", "Accept": "application/json"})
# Binance and Bybit refuse some regions (HTTP 451/403, for example US data centres). When that
# happens we stop calling the host for a while instead of paying a timeout on every request.
_GEO_HOSTS = {"fapi.binance.com", "api.bybit.com"}
_HOST_DOWN = {}
_HOST_LOCK = threading.Lock()


def _host_of(url):
    return url.split("/")[2] if "://" in url else ""


def _host_blocked(host):
    with _HOST_LOCK:
        until = _HOST_DOWN.get(host, 0.0)
    return until > time.time()


def _host_cooldown(host, seconds):
    with _HOST_LOCK:
        _HOST_DOWN[host] = time.time() + seconds


def deriv_host_status():
    """Which public data hosts are currently being skipped (for diagnostics)."""
    now = time.time()
    with _HOST_LOCK:
        return {h: int(t - now) for h, t in _HOST_DOWN.items() if t > now}


def _deriv_get_json(url, params=None, timeout=8, retries=1):
    global _OKX_NEXT
    host = _host_of(url)
    if host in _GEO_HOSTS and _host_blocked(host):
        return None
    if host == "www.okx.com":
        with _OKX_LOCK:  # OKX allows about 5 requests per 2 seconds on these endpoints; share the scanner's pacing
            wait = _OKX_NEXT - time.time()
            if wait > 0:
                time.sleep(wait)
            _OKX_NEXT = time.time() + 0.45
    for attempt in range(retries + 1):
        try:
            response = _DERIV_HTTP.get(url, params=params, timeout=timeout)
        except requests.RequestException:
            continue
        code = response.status_code
        if code in (403, 451) and host in _GEO_HOSTS:
            _host_cooldown(host, 900)  # region block: retry in 15 minutes
            return None
        if code == 429:
            if host in _GEO_HOSTS:
                _host_cooldown(host, 60)
            return None
        if code >= 500:
            time.sleep(0.3 * (attempt + 1))
            continue
        if code >= 400:
            return None
        try:
            return response.json()
        except ValueError:
            return None
    return None


def _deriv_float(value):
    try:
        f = float(value)
    except (TypeError, ValueError):
        return None
    return f if np.isfinite(f) else None


def _base_coin(symbol):
    return symbol.upper().split("_")[0]


_PERIOD_SEC = {"5m": 300, "15m": 900, "30m": 1800, "1h": 3600, "4h": 14400, "1d": 86400}
_OKX_PERIOD = {"5m": "5m", "15m": "5m", "30m": "5m", "1h": "1H", "4h": "1H", "1d": "1D"}
_FETCH_BUDGET = 14.0  # seconds one venue may spend paging


def _dedupe_sorted(rows):
    """Sorted rows with one entry per timestamp (rows are tuples whose first item is the time)."""
    by_ts = {}
    for r in rows:
        by_ts[r[0]] = r
    return [by_ts[k] for k in sorted(by_ts)]


def _oi_binance(base, period, t0):
    rows, end_ms, t_start = [], None, time.time()
    for _ in range(24):
        params = {"symbol": f"{base}USDT", "period": period, "limit": 500}
        if end_ms:
            params["endTime"] = end_ms
        data = _deriv_get_json("https://fapi.binance.com/futures/data/openInterestHist", params)
        if not isinstance(data, list) or not data:
            break
        page = []
        for r in data:
            if not isinstance(r, dict):
                continue
            ts, qty, usd = _deriv_float(r.get("timestamp")), _deriv_float(r.get("sumOpenInterest")), _deriv_float(r.get("sumOpenInterestValue"))
            if ts and (qty or usd):
                page.append((int(ts // 1000), qty, usd))
        if not page:
            break
        rows.extend(page)
        oldest = min(r[0] for r in page)
        if oldest <= t0 or len(data) < 500 or time.time() - t_start > _FETCH_BUDGET:
            break
        end_ms = oldest * 1000 - 1  # Binance keeps only about 30 days; an empty page ends the loop
    return _dedupe_sorted(rows)


def _oi_bybit(base, period, t0):
    rows, cursor, t_start = [], None, time.time()
    for _ in range(40):
        params = {"category": "linear", "symbol": f"{base}USDT",
                  "intervalTime": _BYBIT_OI_PERIOD.get(period, "15min"), "limit": 200,
                  "startTime": int(t0 * 1000)}
        if cursor:
            params["cursor"] = cursor
        data = _deriv_get_json("https://api.bybit.com/v5/market/open-interest", params)
        result = (data.get("result") or {}) if isinstance(data, dict) else {}
        items = result.get("list") or []
        if not items:
            break
        for r in items:
            if not isinstance(r, dict):
                continue
            ts, qty = _deriv_float(r.get("timestamp")), _deriv_float(r.get("openInterest"))
            if ts and qty:
                rows.append((int(ts // 1000), qty, None))
        cursor = result.get("nextPageCursor")
        if not cursor or time.time() - t_start > _FETCH_BUDGET:
            break
    return _dedupe_sorted(rows)


def _oi_okx(base, period, t0):
    rows, end_ms, t_start = [], None, time.time()
    for _ in range(15):
        params = {"instId": f"{base}-USDT-SWAP", "period": _OKX_PERIOD.get(period, "5m"), "limit": 100}
        if end_ms:
            params["end"] = end_ms
        data = _deriv_get_json("https://www.okx.com/api/v5/rubik/stat/contracts/open-interest-history", params)
        items = (data.get("data") or []) if isinstance(data, dict) else []
        page = []
        for r in items:
            if isinstance(r, list) and len(r) >= 4:
                ts, qty, usd = _deriv_float(r[0]), _deriv_float(r[2]), _deriv_float(r[3])
                if ts and (qty or usd):
                    page.append((int(ts // 1000), qty, usd))
        if not page:
            break
        rows.extend(page)
        oldest = min(r[0] for r in page)
        if oldest <= t0 or len(items) < 100 or time.time() - t_start > _FETCH_BUDGET:
            break
        end_ms = oldest * 1000
    return _dedupe_sorted(rows)


def _gate_stats(base, period, t0, pick):
    """Pages Gate contract_stats backwards; pick(row) -> tuple or None."""
    rows, to_s, t_start = [], None, time.time()
    for _ in range(60):
        params = {"contract": f"{base}_USDT", "interval": period, "limit": 100}
        if to_s:
            params["to"] = to_s
        data = _deriv_get_json("https://api.gateio.ws/api/v4/futures/usdt/contract_stats", params)
        if not isinstance(data, list) or not data:
            break
        page = [x for x in (pick(r) for r in data if isinstance(r, dict)) if x]
        if not page:
            break
        rows.extend(page)
        oldest = min(r[0] for r in page)
        if oldest <= t0 or len(data) < 100 or time.time() - t_start > _FETCH_BUDGET:
            break
        to_s = oldest - 1
    return _dedupe_sorted(rows)


def _oi_gate(base, period, t0):
    def pick(r):
        ts, usd = _deriv_float(r.get("time")), _deriv_float(r.get("open_interest_usd"))
        return (int(ts), None, usd) if ts and usd else None
    return _gate_stats(base, period, t0, pick)


def _best_by_coverage(results, t0, step):
    """results: {venue: rows}. Prefer the first venue that reaches back to t0, else the longest history."""
    usable = {v: r for v, r in results.items() if r and len(r) >= 2}
    if not usable:
        return [], None
    for venue in results:  # insertion order = preference order
        rows = usable.get(venue)
        if rows and rows[0][0] <= t0 + 3 * step:
            return rows, venue
    venue = min(usable, key=lambda v: usable[v][0][0])
    return usable[venue], venue


def _run_venues(jobs):
    """Run {venue: callable} in parallel; failures become empty results."""
    out = {}
    with ThreadPoolExecutor(max_workers=max(1, len(jobs))) as pool:
        futures = {v: pool.submit(fn) for v, fn in jobs.items()}
        for v, f in futures.items():
            try:
                out[v] = f.result(timeout=_FETCH_BUDGET + 6)
            except Exception:
                out[v] = []
    return out


def _fetch_oi_history(symbol, interval, t0=0):
    """Open-interest history [(ts_s, coin_qty|None, usd|None)] from the venue that reaches furthest back.

    MEXC publishes only a live OI snapshot, so history comes from Binance (about 30 days), Bybit (since
    listing), OKX (latest 1,440 points) or Gate. Venues are never spliced: units differ between them.
    """
    base = _base_coin(symbol)
    period = _OI_PERIOD.get(interval, "15m")
    results = _run_venues({
        "Binance": lambda: _oi_binance(base, period, t0),
        "Bybit": lambda: _oi_bybit(base, period, t0),
        "OKX": lambda: _oi_okx(base, period, t0),
        "Gate": lambda: _oi_gate(base, period, t0),
    })
    return _best_by_coverage(results, t0, _PERIOD_SEC.get(period, 900))


def _fetch_funding_history(symbol):
    """Settled funding rates as [(ts_seconds, percent)] - MEXC first, then Binance, then Bybit."""
    data = _deriv_get_json(f"{MEXC_BASE}/api/v1/contract/funding_rate/history",
                           {"symbol": symbol.upper(), "page_num": 1, "page_size": 100})
    items = ((data.get("data") or {}).get("resultList") or []) if isinstance(data, dict) else []
    rows = []
    for r in items:
        if not isinstance(r, dict):
            continue
        ts, rate = _deriv_float(r.get("settleTime")), _deriv_float(r.get("fundingRate"))
        if ts and rate is not None:
            rows.append((int(ts // 1000), rate * 100.0))
    if len(rows) >= 2:
        return sorted(rows), "MEXC"

    pair = f"{_base_coin(symbol)}USDT"
    data = _deriv_get_json("https://fapi.binance.com/fapi/v1/fundingRate", {"symbol": pair, "limit": 1000})
    rows = []
    if isinstance(data, list):
        for r in data:
            if not isinstance(r, dict):
                continue
            ts, rate = _deriv_float(r.get("fundingTime")), _deriv_float(r.get("fundingRate"))
            if ts and rate is not None:
                rows.append((int(ts // 1000), rate * 100.0))
    if len(rows) >= 2:
        return sorted(rows), "Binance"

    data = _deriv_get_json("https://api.bybit.com/v5/market/funding/history",
                           {"category": "linear", "symbol": pair, "limit": 200})
    items = ((data.get("result") or {}).get("list") or []) if isinstance(data, dict) else []
    rows = []
    for r in items:
        if not isinstance(r, dict):
            continue
        ts, rate = _deriv_float(r.get("fundingRateTimestamp")), _deriv_float(r.get("fundingRate"))
        if ts and rate is not None:
            rows.append((int(ts // 1000), rate * 100.0))
    return (sorted(rows), "Bybit") if len(rows) >= 2 else ([], None)


def _fetch_index_klines(symbol, interval, start, end):
    response = requests.get(f"{MEXC_BASE}/api/v1/contract/kline/index_price/{symbol}",
                            params={"interval": interval, "start": int(start), "end": int(end)}, timeout=15)
    response.raise_for_status()
    return _normalize_mexc_kline_raw(response.json().get("data"))


def _asof(points_ts, points_val, times, max_age=None):
    """Last known value at or before each time. NaN before the first point, and when the latest point
    is older than max_age seconds (so a feed that stopped does not paint stale values forward)."""
    out = np.full(len(times), np.nan)
    if len(points_ts) == 0:
        return out
    idx = np.searchsorted(points_ts, times, side="right") - 1
    ok = idx >= 0
    if max_age is not None:
        ok &= (times - points_ts[np.clip(idx, 0, None)]) <= max_age
    out[ok] = points_val[idx[ok]]
    return out


def _median_step(ts, default=900):
    if len(ts) < 3:
        return default
    d = np.diff(ts)
    d = d[d > 0]
    return int(np.median(d)) if len(d) else default


def _lsr_binance(base, period, t0):
    rows, end_ms, t_start = [], None, time.time()
    for _ in range(24):
        params = {"symbol": f"{base}USDT", "period": period, "limit": 500}
        if end_ms:
            params["endTime"] = end_ms
        data = _deriv_get_json("https://fapi.binance.com/futures/data/globalLongShortAccountRatio", params)
        if not isinstance(data, list) or not data:
            break
        page = []
        for r in data:
            if isinstance(r, dict):
                ts, ratio = _deriv_float(r.get("timestamp")), _deriv_float(r.get("longShortRatio"))
                if ts and ratio and ratio > 0:
                    page.append((int(ts // 1000), ratio))
        if not page:
            break
        rows.extend(page)
        oldest = min(r[0] for r in page)
        if oldest <= t0 or len(data) < 500 or time.time() - t_start > _FETCH_BUDGET:
            break
        end_ms = oldest * 1000 - 1
    return _dedupe_sorted(rows)


def _lsr_bybit(base, period, t0):
    rows, cursor, t_start = [], None, time.time()
    for _ in range(30):
        params = {"category": "linear", "symbol": f"{base}USDT",
                  "period": _BYBIT_OI_PERIOD.get(period, "15min"), "limit": 500,
                  "startTime": int(t0 * 1000)}
        if cursor:
            params["cursor"] = cursor
        data = _deriv_get_json("https://api.bybit.com/v5/market/account-ratio", params)
        result = (data.get("result") or {}) if isinstance(data, dict) else {}
        items = result.get("list") or []
        if not items:
            break
        for r in items:
            if isinstance(r, dict):
                ts, buy, sell = _deriv_float(r.get("timestamp")), _deriv_float(r.get("buyRatio")), _deriv_float(r.get("sellRatio"))
                if ts and buy and sell and sell > 0:
                    rows.append((int(ts // 1000), buy / sell))
        cursor = result.get("nextPageCursor")
        if not cursor or time.time() - t_start > _FETCH_BUDGET:
            break
    return _dedupe_sorted(rows)


def _lsr_okx(base, period, t0):
    rows, end_ms, t_start = [], None, time.time()
    for _ in range(15):
        params = {"ccy": base, "period": _OKX_PERIOD.get(period, "5m"), "limit": 100}
        if end_ms:
            params["end"] = end_ms
        data = _deriv_get_json("https://www.okx.com/api/v5/rubik/stat/contracts/long-short-account-ratio", params)
        items = (data.get("data") or []) if isinstance(data, dict) else []
        page = []
        for r in items:
            if isinstance(r, list) and len(r) >= 2:
                ts, ratio = _deriv_float(r[0]), _deriv_float(r[1])
                if ts and ratio and ratio > 0:
                    page.append((int(ts // 1000), ratio))
        if not page:
            break
        rows.extend(page)
        oldest = min(r[0] for r in page)
        if oldest <= t0 or len(items) < 100 or time.time() - t_start > _FETCH_BUDGET:
            break
        end_ms = oldest * 1000
    return _dedupe_sorted(rows)


def _lsr_gate(base, period, t0):
    def pick(r):
        ts, lu, su = _deriv_float(r.get("time")), _deriv_float(r.get("long_users")), _deriv_float(r.get("short_users"))
        return (int(ts), lu / su) if ts and lu and su and su > 0 else None
    return _gate_stats(base, period, t0, pick)


def _fetch_lsr_all(symbol, interval, t0=0):
    """Long/short account ratio per venue: {venue: [(ts_s, ratio)]}. MEXC does not publish one."""
    base = _base_coin(symbol)
    period = _OI_PERIOD.get(interval, "15m")
    return _run_venues({
        "Binance": lambda: _lsr_binance(base, period, t0),
        "Bybit": lambda: _lsr_bybit(base, period, t0),
        "OKX": lambda: _lsr_okx(base, period, t0),
        "Gate": lambda: _lsr_gate(base, period, t0),
    })


def compute_deriv_pane(kind, symbol, interval, df):
    """Derivatives pane values aligned to the candle times in df. Returns {"v": array}."""
    n = len(df)
    nan = np.full(n, np.nan)
    if n == 0:
        return {"v": nan}
    times = np.array([int(t.timestamp()) for t in df["time"]], dtype=np.int64)
    closes = df["close"].to_numpy(dtype=float)
    sym = symbol.upper()

    if kind == "oi":
        t0 = int(times[0]) // 86400 * 86400
        rows, venue = ttl_cache(("deriv_oi", sym, _OI_PERIOD.get(interval, "15m"), t0), 60,
                                lambda: _fetch_oi_history(sym, interval, t0), stale_ttl=900)
        if not rows:
            return {"v": nan}
        ts = np.array([r[0] for r in rows], dtype=np.int64)
        qty = np.array([np.nan if r[1] is None else r[1] for r in rows], dtype=float)
        usd = np.array([np.nan if r[2] is None else r[2] for r in rows], dtype=float)
        age = 3 * _median_step(ts)
        usd_at = _asof(ts, usd, times, age)
        qty_at = _asof(ts, qty, times, age)
        value = np.where(np.isfinite(usd_at), usd_at, qty_at * closes)
        return {"v": value, "_src": venue}

    if kind == "funding":
        rows, _venue = ttl_cache(("deriv_funding", sym), 300, lambda: _fetch_funding_history(sym), stale_ttl=3600)
        if not rows:
            return {"v": nan}
        ts = np.array([r[0] for r in rows], dtype=np.int64)
        val = np.array([r[1] for r in rows], dtype=float)
        return {"v": _asof(ts, val, times)}

    if kind == "lsr":
        t0 = int(times[0]) // 86400 * 86400
        per_venue = ttl_cache(("deriv_lsr", sym, _OI_PERIOD.get(interval, "15m"), t0), 60,
                              lambda: _fetch_lsr_all(sym, interval, t0), stale_ttl=900)
        series = {}
        for venue, rows in per_venue.items():
            if len(rows) < 2:
                continue
            ts = np.array([r[0] for r in rows], dtype=np.int64)
            val = np.array([r[1] for r in rows], dtype=float)
            at = _asof(ts, val, times, 3 * _median_step(ts))
            if np.isfinite(at).any():
                series[venue] = at
        if not series:
            return {"v": nan}
        best = max(int(np.isfinite(a).sum()) for a in series.values())
        # only blend venues that cover most of what the best one covers, so the line has no seams
        series = {v: a for v, a in series.items() if int(np.isfinite(a).sum()) >= 0.6 * best}
        stack = np.log(np.vstack(list(series.values())))
        with np.errstate(all="ignore"):
            blended = np.exp(np.nanmean(stack, axis=0))  # geometric mean of the venues' ratios
        blended[~np.isfinite(blended)] = np.nan
        return {"v": blended, "_src": "+".join(series)}

    if kind == "basis":
        start, end = int(times[0]), int(times[-1])
        idx_df = ttl_cache(("deriv_index", sym, interval, start // 60, end // 60), 5,
                           lambda: _fetch_index_klines(sym, interval, start, end), stale_ttl=60)
        if idx_df is None or idx_df.empty:
            return {"v": nan}
        its = np.array([int(t.timestamp()) for t in idx_df["time"]], dtype=np.int64)
        ic = idx_df["close"].to_numpy(dtype=float)
        index_at = _asof(its, ic, times)
        with np.errstate(divide="ignore", invalid="ignore"):
            basis = (closes - index_at) / index_at * 100.0
        basis[~np.isfinite(basis)] = np.nan
        return {"v": basis}

    return {"v": nan}


def get_contract_info(symbol):
    """Contract limits used by the risk planner (max leverage, fees, maintenance margin)."""
    def _load():
        data = _deriv_get_json(f"{MEXC_BASE}/api/v1/contract/detail", {"symbol": symbol.upper()}, timeout=8)
        row = data.get("data") if isinstance(data, dict) else None
        if isinstance(row, list):
            row = next((d for d in row if isinstance(d, dict) and d.get("symbol") == symbol.upper()), None)
        if not isinstance(row, dict):
            return {"ok": False}
        return {
            "ok": True,
            "max_leverage": _deriv_float(row.get("maxLeverage")),
            "taker_fee": _deriv_float(row.get("takerFeeRate")),
            "maker_fee": _deriv_float(row.get("makerFeeRate")),
            "maintenance_margin_rate": _deriv_float(row.get("maintenanceMarginRate")),
            "contract_size": _deriv_float(row.get("contractSize")),
        }
    return ttl_cache(("contract_info", symbol.upper()), 3600, _load, stale_ttl=86400)
