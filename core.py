import math, time
import numpy as np, pandas as pd, requests
MEXC_BASE="https://contract.mexc.com"
DEFAULT_SYMBOL="ZEC_USDT"
PAGE=1999
TAIL=8000
INTERVAL_SECONDS = {
    "Min1": 60, "Min5": 300, "Min15": 900,
    "Min60": 3600, "Hour4": 14400, "Day1": 86400,
    "Week1": 604800, "Month1": 2592000   # (month length is approximate)
}

_LEN = ("period", "Length", int, 1, 1000)

OVERLAY_SPECS = {
    "ema": [_LEN],
    "sma": [_LEN],
    "wma": [("period", "Length", int, 2, 1000)],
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

# key, kind, default params, default color
OVERLAYS = [
    ("EMA1", "ema", {"period": 20}, (1.00, 0.72, 0.22, 1)),
    ("EMA2", "ema", {"period": 50}, (0.66, 0.48, 0.91, 1)),
    ("EMA3", "ema", {"period": 100}, (0.25, 0.78, 0.95, 1)),
    ("EMA4", "ema", {"period": 200}, (0.95, 0.95, 0.95, 1)),
    ("SMA1", "sma", {"period": 20}, (0.98, 0.55, 0.75, 1)),
    ("SMA2", "sma", {"period": 50}, (0.55, 0.85, 0.45, 1)),
    ("SMA3", "sma", {"period": 200}, (0.98, 0.90, 0.40, 1)),
    ("WMA1", "wma", {"period": 20}, (0.30, 0.90, 0.80, 1)),
    ("BB", "bb", {"period": 20, "mult": 2.0}, (0.20, 0.55, 1.00, 1)),
    ("VWAP", "vwap", {}, (1.00, 0.45, 0.20, 1)),
    ("ST", "supertrend", {"period": 10, "mult": 3.0}, (0.40, 0.80, 0.50, 1)),
    ("PSAR", "psar", {"step": 0.02, "max": 0.2}, (1.00, 0.90, 0.30, 1)),
    ("DC", "donchian", {"period": 20}, (0.55, 0.75, 0.95, 1)),
    ("KC", "keltner", {"period": 20, "mult": 2.0}, (0.95, 0.60, 0.90, 1)),
]
OVERLAY_MAP = {k: (kind, d, c) for k, kind, d, c in OVERLAYS}
NO_COLOR_KINDS = {"supertrend"}          # drawn green/red by trend direction

# kind -> [(series name, fixed color or None, width or "dots")]
GREEN = (0.12, 0.85, 0.55, 1)
RED = (0.95, 0.25, 0.30, 1)
KIND_SERIES = {
    "ema": [("v", None, 1.1)],
    "sma": [("v", None, 1.1)],
    "wma": [("v", None, 1.1)],
    "bb": [("up", None, 1.0), ("low", None, 1.0), ("mid", None, 0.8)],
    "vwap": [("v", None, 1.1)],
    "supertrend": [("up", GREEN, 1.4), ("dn", RED, 1.4)],
    "psar": [("v", None, "dots")],
    "donchian": [("up", None, 1.0), ("low", None, 1.0), ("mid", None, 0.8)],
    "keltner": [("up", None, 1.0), ("low", None, 1.0), ("mid", None, 0.8)],
}
BAND_KINDS = {"bb", "donchian", "keltner"}

PANE_DEFS = {
    "volume": dict(name="Volume", params=[], defaults={}),
    "rsi": dict(name="RSI", params=[("period", "Length", int, 2, 200)],
                defaults={"period": 14}),
    "macd": dict(name="MACD",
                 params=[("fast", "Fast length", int, 2, 200),
                         ("slow", "Slow length", int, 3, 500),
                         ("signal", "Signal length", int, 1, 200)],
                 defaults={"fast": 12, "slow": 26, "signal": 9}),
    "stoch": dict(name="Stoch",
                  params=[("k", "%K length", int, 1, 200),
                          ("d", "%D smoothing", int, 1, 100),
                          ("smooth", "%K smoothing", int, 1, 100)],
                  defaults={"k": 14, "d": 3, "smooth": 3}),
    "atr": dict(name="ATR", params=[("period", "Length", int, 1, 200)],
                defaults={"period": 14}),
    "cci": dict(name="CCI", params=[("period", "Length", int, 2, 300)],
                defaults={"period": 20}),
    "obv": dict(name="OBV", params=[], defaults={}),
    "willr": dict(name="Williams %R",
                  params=[("period", "Length", int, 2, 200)],
                  defaults={"period": 14}),
}
PANE_ORDER = ["volume", "rsi", "macd", "stoch", "atr", "cci", "obv", "willr", "off"]

RSI_COLOR = (0.62, 0.50, 1.0, 1)
LINE_BLUE = (0.25, 0.55, 1.0, 1)
LINE_ORANGE = (1.0, 0.65, 0.25, 1)
PANE_DRAW = {
    "rsi": dict(lines=[("v", RSI_COLOR)], levels=[30, 70], fixed=(0, 100)),
    "macd": dict(lines=[("macd", LINE_BLUE), ("sig", LINE_ORANGE)],
                 hist="hist", levels=[0], fixed=None),
    "stoch": dict(lines=[("k", LINE_BLUE), ("d", LINE_ORANGE)],
                  levels=[20, 80], fixed=(0, 100)),
    "atr": dict(lines=[("v", (0.95, 0.60, 0.25, 1))], levels=[], fixed=None),
    "cci": dict(lines=[("v", (0.30, 0.80, 0.90, 1))], levels=[-100, 100], fixed=None),
    "obv": dict(lines=[("v", (0.40, 0.85, 0.50, 1))], levels=[], fixed=None),
    "willr": dict(lines=[("v", (0.95, 0.50, 0.70, 1))], levels=[-80, -20],
                  fixed=(-100, 0)),
}

SWATCHES = [
    (1.00, 0.72, 0.22, 1), (0.66, 0.48, 0.91, 1), (0.25, 0.78, 0.95, 1),
    (0.95, 0.95, 0.95, 1), (0.98, 0.55, 0.75, 1), (0.55, 0.85, 0.45, 1),
    (0.20, 0.55, 1.00, 1), (1.00, 0.45, 0.20, 1), (0.98, 0.90, 0.40, 1),
    (0.94, 0.33, 0.31, 1),
]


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
    """Wilder ATR on numpy arrays (first n-1 bars are NaN)."""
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


def compute_overlay(kind, df, p):
    close = df["close"]
    n = len(df)
    if kind == "ema":
        return {"v": close.ewm(span=p["period"], adjust=False).mean().to_numpy()}
    if kind == "sma":
        return {"v": close.rolling(p["period"]).mean().to_numpy()}
    if kind == "wma":
        per = p["period"]
        out = np.full(n, np.nan)
        if n >= per:
            w = np.arange(1, per + 1, dtype=float)
            out[per - 1:] = np.convolve(
                close.to_numpy(dtype=float), w[::-1], "valid"
            ) / w.sum()
        return {"v": out}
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
        return {"up": hi.to_numpy(), "low": lo.to_numpy(),
                "mid": ((hi + lo) / 2).to_numpy()}
    if kind == "keltner":
        mid = close.ewm(span=p["period"], adjust=False).mean().to_numpy()
        atr = _atr(df["high"].to_numpy(float), df["low"].to_numpy(float),
                   close.to_numpy(float), p["period"])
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
        line = (close.ewm(span=p["fast"], adjust=False).mean()
                - close.ewm(span=p["slow"], adjust=False).mean())
        sig = line.ewm(span=p["signal"], adjust=False).mean()
        return {"macd": line.to_numpy(), "sig": sig.to_numpy(),
                "hist": (line - sig).to_numpy()}
    if kind == "stoch":
        ll = low.rolling(p["k"]).min()
        hh = high.rolling(p["k"]).max()
        raw = 100 * (close - ll) / (hh - ll).replace(0, np.nan)
        k = raw.rolling(p["smooth"]).mean() if p["smooth"] > 1 else raw
        d = k.rolling(p["d"]).mean() if p["d"] > 1 else k
        return {"k": k.to_numpy(), "d": d.to_numpy()}
    if kind == "atr":
        return {"v": _atr(high.to_numpy(float), low.to_numpy(float),
                          close.to_numpy(float), p["period"])}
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


# =====================================================================
# Market data
# =====================================================================
def parse_contracts(contracts):
    """Pick USDT-margined markets out of the /contract/detail payload.

    Tolerant on purpose: the old strict `futureType == 1` test silently
    dropped every market when the field was missing or typed differently,
    which left the picker empty.
    """
    if isinstance(contracts, dict):          # single contract returned as dict
        contracts = [contracts]

    def usdt(item):
        symbol = str(item.get("symbol", ""))
        quote = str(item.get("quoteCoin") or "")
        return bool(symbol) and (quote == "USDT" or symbol.endswith("_USDT"))

    def tradable(item):
        # state 0 = enabled; anything else (delisted/paused) is hidden.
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
        coins.append({"symbol": symbol, "label": f"{base}USDT.P"})

    coins.sort(key=lambda item: item["label"])
    return coins


def get_contracts():
    """Returns (coins, ok). ok=False means the list is only the fallback."""
    fallback = [{"symbol": DEFAULT_SYMBOL, "label": "ZECUSDT.P"}]
    try:
        response = requests.get(
            f"{MEXC_BASE}/api/v1/contract/detail",
            timeout=15
        )
        response.raise_for_status()
        coins = parse_contracts(response.json().get("data") or [])
        if coins:
            return coins, True
        return fallback, False
    except Exception:
        return fallback, False


def fetch_klines(symbol, interval, start=None, end=None):
    """One page of candles. start/end are unix seconds (optional)."""
    params = {"interval": interval}
    if start is not None:
        params["start"] = int(start)
    if end is not None:
        params["end"] = int(end)

    response = requests.get(
        f"{MEXC_BASE}/api/v1/contract/kline/{symbol}",
        params=params,
        timeout=15
    )
    response.raise_for_status()

    raw = response.json().get("data", [])

    if not raw:
        return pd.DataFrame(
            columns=["time", "open", "close", "high", "low", "volume", "amount"]
        )

    df = pd.DataFrame(raw)

    if df.shape[1] < 7:
        raise ValueError("Unexpected candle format")

    df = df.iloc[:, :7]
    df.columns = [
        "time", "open", "close", "high",
        "low", "volume", "amount"
    ]

    df = df.astype(float)
    df["time"] = pd.to_datetime(df["time"], unit="s")
    return df.sort_values("time").reset_index(drop=True)


def get_candles(symbol, interval):
    """Latest page (up to ~2000 candles). Older pages load as you pan back."""
    seconds = INTERVAL_SECONDS[interval]
    now = int(time.time())
    df = fetch_klines(symbol, interval, start=now - PAGE * seconds, end=now)
    if df.empty:
        df = fetch_klines(symbol, interval)   # fallback: plain request
    if df.empty:
        raise ValueError("No candle data returned")
    return df



