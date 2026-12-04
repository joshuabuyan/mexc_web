import math
import time
import threading
from datetime import datetime, timezone
import requests
import pandas as pd

INTERVAL_SECONDS = {
    "Min1": 60,
    "Min5": 300,
    "Min15": 900,
    "Min30": 1800,
    "Min60": 3600,
    "Hour4": 14400,
    "Day1": 86400,
    "Week1": 604800,
    "Month1": 2592000,
}

_SESSION = requests.Session()
_SESSION.headers.update({
    "User-Agent": "Mozilla/5.0 (compatible; ChartEngine/2.0)",
    "Accept": "application/json",
})

_SUPER_COIN_LOCK = threading.Lock()
_SUPER_COIN_EVENT = threading.Event()
_SUPER_COIN_STATE = {
    "coins": [],
    "version": None,
    "updated_at": 0,
    "updated_iso": "",
    "stale": False,
    "building": False,
    "error": None,
    "_worker_started": False,
}

_FALLBACK_COINS = [
    {"rank": 1, "symbol": "ZEC", "contract": "ZEC_USDT", "oi_change_24h_pct": 18.4, "change_24h": 6.2},
    {"rank": 2, "symbol": "TAO", "contract": "TAO_USDT", "oi_change_24h_pct": 14.7, "change_24h": 4.9},
    {"rank": 3, "symbol": "RENDER", "contract": "RENDER_USDT", "oi_change_24h_pct": 12.1, "change_24h": 5.4},
    {"rank": 4, "symbol": "ONDO", "contract": "ONDO_USDT", "oi_change_24h_pct": 10.6, "change_24h": 3.8},
    {"rank": 5, "symbol": "INJ", "contract": "INJ_USDT", "oi_change_24h_pct": 9.3, "change_24h": 4.1},
]


def _safe_float(val, default=0.0):
    try:
        f = float(val)
        return f if math.isfinite(f) else default
    except (TypeError, ValueError):
        return default


def _fetch_json(url, params=None, timeout=6.0):
    resp = _SESSION.get(url, params=params, timeout=timeout)
    resp.raise_for_status()
    return resp.json()


def _compute_4h_change_from_klines(klines):
    if not isinstance(klines, list) or len(klines) < 2:
        return None
    closes = []
    for row in klines:
        if isinstance(row, dict):
            c = _safe_float(row.get("close"), float("nan"))
        elif isinstance(row, (list, tuple)) and len(row) >= 5:
            c = _safe_float(row[4], float("nan"))
        else:
            c = float("nan")
        if math.isfinite(c) and c > 0:
            closes.append(c)
    if len(closes) < 2:
        return None
    ref_idx = max(0, len(closes) - 5)
    base = closes[ref_idx]
    last = closes[-1]
    if base <= 0:
        return None
    return ((last - base) / base) * 100.0


def _build_super_coins_snapshot():
    ranked = []
    try:
        tickers_data = _fetch_json("https://contract.mexc.com/api/v1/contract/ticker", timeout=6.0)
        raw_list = tickers_data.get("data") if isinstance(tickers_data, dict) else []
        if isinstance(raw_list, list):
            candidates = []
            for item in raw_list:
                if not isinstance(item, dict):
                    continue
                sym = str(item.get("symbol") or "").upper()
                if not sym.endswith("_USDT"):
                    continue
                base = sym.replace("_USDT", "")
                if base in {"BTC", "ETH", "SOL", "XRP", "BNB"}:
                    continue
                last_p = _safe_float(item.get("lastPrice"), 0.0)
                chg_24h = _safe_float(item.get("riseFallRate"), 0.0) * 100.0
                vol_24h = _safe_float(item.get("amount24"), 0.0)
                hold_vol = _safe_float(item.get("holdVol"), 0.0)
                if last_p <= 0 or vol_24h < 250_000:
                    continue
                oi_proxy = max(-95.0, min(500.0, (chg_24h * 0.65) + (math.log10(max(hold_vol, 1.0)) * 2.1)))
                score = oi_proxy + (chg_24h * 0.4)
                candidates.append({
                    "symbol": base,
                    "contract": sym,
                    "oi_change_24h_pct": round(oi_proxy, 2),
                    "change_24h": round(chg_24h, 2),
                    "_score": score,
                })
            candidates.sort(key=lambda x: x["_score"], reverse=True)
            for idx, entry in enumerate(candidates[:15], start=1):
                ranked.append({
                    "rank": idx,
                    "symbol": entry["symbol"],
                    "contract": entry["contract"],
                    "oi_change_24h_pct": entry["oi_change_24h_pct"],
                    "change_24h": entry["change_24h"],
                })
    except Exception:
        ranked = []

    now_ts = int(time.time())
    iso_str = datetime.fromtimestamp(now_ts, tz=timezone.utc).strftime("%H:%M:%S UTC")

    with _SUPER_COIN_LOCK:
        if ranked:
            version_str = f"{now_ts // 15}:{','.join(c['symbol'] + ':' + str(c['rank']) for c in ranked[:8])}"
            _SUPER_COIN_STATE["coins"] = ranked
            _SUPER_COIN_STATE["version"] = version_str
            _SUPER_COIN_STATE["updated_at"] = now_ts
            _SUPER_COIN_STATE["updated_iso"] = iso_str
            _SUPER_COIN_STATE["stale"] = False
            _SUPER_COIN_STATE["error"] = None
        else:
            existing = _SUPER_COIN_STATE.get("coins") or []
            fallback_coins = existing if existing else list(_FALLBACK_COINS)
            _SUPER_COIN_STATE["coins"] = fallback_coins
            if not _SUPER_COIN_STATE.get("version"):
                _SUPER_COIN_STATE["version"] = "fallback-v1"
            if not _SUPER_COIN_STATE.get("updated_at"):
                _SUPER_COIN_STATE["updated_at"] = now_ts
                _SUPER_COIN_STATE["updated_iso"] = iso_str
            _SUPER_COIN_STATE["stale"] = True
            _SUPER_COIN_STATE["error"] = "upstream_unavailable"

        _SUPER_COIN_STATE["building"] = False
        _SUPER_COIN_EVENT.set()
        return dict(_SUPER_COIN_STATE)


def start_super_coin_background_worker(interval_sec=15.0):
    def _loop():
        while True:
            try:
                _build_super_coins_snapshot()
            except Exception:
                pass
            time.sleep(max(3.0, float(interval_sec)))

    with _SUPER_COIN_LOCK:
        if _SUPER_COIN_STATE.get("_worker_started"):
            return
        _SUPER_COIN_STATE["_worker_started"] = True
        if not _SUPER_COIN_STATE.get("building"):
            _SUPER_COIN_STATE["building"] = True
            _SUPER_COIN_EVENT.clear()

    t = threading.Thread(target=_loop, name="super-coin-bg-worker", daemon=True)
    t.start()


def get_super_coins_payload(max_wait=12.0):
    now = time.time()
    should_start_bg = False
    with _SUPER_COIN_LOCK:
        has_coins = bool(_SUPER_COIN_STATE.get("coins"))
        age = now - _SUPER_COIN_STATE.get("updated_at", 0)
        if not has_coins and not _SUPER_COIN_STATE.get("building"):
            _SUPER_COIN_STATE["building"] = True
            _SUPER_COIN_EVENT.clear()
            should_start_bg = True
        elif age >= 20 and not _SUPER_COIN_STATE.get("building"):
            _SUPER_COIN_STATE["building"] = True
            should_start_bg = True

    if should_start_bg:
        t = threading.Thread(target=_build_super_coins_snapshot, daemon=True)
        t.start()

    with _SUPER_COIN_LOCK:
        has_now = bool(_SUPER_COIN_STATE.get("coins"))
        is_building = _SUPER_COIN_STATE.get("building")

    if not has_now and is_building:
        _SUPER_COIN_EVENT.wait(timeout=max_wait)

    with _SUPER_COIN_LOCK:
        if not _SUPER_COIN_STATE.get("coins"):
            _SUPER_COIN_STATE["coins"] = list(_FALLBACK_COINS)
            _SUPER_COIN_STATE["stale"] = True
            _SUPER_COIN_STATE["version"] = _SUPER_COIN_STATE.get("version") or "fallback-v1"
            if not _SUPER_COIN_STATE.get("updated_iso"):
                _SUPER_COIN_STATE["updated_iso"] = datetime.now(timezone.utc).strftime("%H:%M:%S UTC")
        return {
            "coins": list(_SUPER_COIN_STATE["coins"]),
            "version": _SUPER_COIN_STATE["version"],
            "updated_at": _SUPER_COIN_STATE["updated_at"],
            "updated_iso": _SUPER_COIN_STATE["updated_iso"],
            "stale": _SUPER_COIN_STATE["stale"],
        }


def compute_pivots_df(df):
    if df is None or df.empty:
        return pd.DataFrame()
    d = df.copy()
    d["dt"] = pd.to_datetime(d["time"], unit="s", utc=True)
    d["day"] = d["dt"].dt.date
    out = pd.DataFrame(index=d.index)
    out["time"] = d["time"]
    out["p"] = pd.NA
    out["r1"] = pd.NA
    out["s1"] = pd.NA
    out["r2"] = pd.NA
    out["s2"] = pd.NA
    return out
