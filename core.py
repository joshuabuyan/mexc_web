from __future__ import annotations

import asyncio
import math
import os
import time
from typing import Any

import httpx
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

# ==============================================================================
# Scanner Configuration (4H Primary Context + 1H Decision + 15m Golden Early)
# ==============================================================================
COIN_SCANNER_OI_MIN_4H_PCT = float(os.getenv("COIN_SCANNER_OI_MIN_4H_PCT", "1.5"))
COIN_SCANNER_OI_MIN_1H_PCT = float(os.getenv("COIN_SCANNER_OI_MIN_1H_PCT", "0.8"))
COIN_SCANNER_15M_PRICE_MIN_PCT = float(os.getenv("COIN_SCANNER_15M_PRICE_MIN_PCT", "0.9"))
COIN_SCANNER_15M_OI_MIN_PCT = float(os.getenv("COIN_SCANNER_15M_OI_MIN_PCT", "1.0"))
COIN_SCANNER_CROWDED_FUNDING_ABS = float(os.getenv("COIN_SCANNER_CROWDED_FUNDING_ABS", "0.0005"))  # 0.05% per 8h
COIN_SCANNER_MAX_CANDIDATES = int(os.getenv("COIN_SCANNER_MAX_CANDIDATES", "28"))
COIN_SCANNER_CONCURRENCY = int(os.getenv("COIN_SCANNER_CONCURRENCY", "8"))

MEXC_FUTURES_BASE = "https://contract.mexc.com"
BINANCE_FAPI_BASE = "https://fapi.binance.com"
BYBIT_API_BASE = "https://api.bybit.com"
COINGECKO_API_BASE = "https://api.coingecko.com/api/v3"

app = FastAPI(title="MEXC Web - 4H/1H/15m OI Conviction Scanner", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")
TEMPLATES_DIR = os.path.join(BASE_DIR, "templates")

if os.path.isdir(STATIC_DIR):
    app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

_CACHE: dict[str, tuple[float, Any]] = {}


def _cache_get(key: str, ttl: float) -> Any | None:
    entry = _CACHE.get(key)
    if not entry:
        return None
    ts, val = entry
    if (time.monotonic() - ts) <= ttl:
        return val
    return None


def _cache_set(key: str, val: Any) -> None:
    _CACHE[key] = (time.monotonic(), val)


def _safe_float(val: Any, default: float = 0.0) -> float:
    try:
        num = float(val)
        return default if (math.isnan(num) or math.isinf(num)) else num
    except (TypeError, ValueError):
        return default


def _pct_delta(latest: float, earlier: float) -> float:
    if earlier <= 0.0:
        return 0.0
    return ((latest - earlier) / earlier) * 100.0


def _normalize_base_symbol(raw: str) -> str:
    s = (raw or "").upper().strip()
    if not s:
        return ""
    for suffix in ("_USDT", "-USDT", "/USDT", "USDT", "_PERP", "-PERP"):
        if s.endswith(suffix):
            s = s[: -len(suffix)]
            break
    return s.strip("_-/ ")


def _to_mexc_contract(base_sym: str) -> str:
    clean = _normalize_base_symbol(base_sym)
    return f"{clean}_USDT" if clean else ""


def _to_pair_symbol(base_sym: str) -> str:
    clean = _normalize_base_symbol(base_sym)
    return f"{clean}USDT" if clean else ""


# ==============================================================================
# 1. Single-Request 15m / 1H / 4H Price Engine (_compute_mtf_price_changes_from_klines)
# ==============================================================================
def _compute_mtf_price_changes_from_klines(klines_payload: Any) -> dict[str, Any]:
    """
    Parses MEXC Min15 futures klines (limit=24) and computes:
      - 15m price change (1 bar back: index -2 vs -1)
      - 1H  price change (4 bars back: index -5 vs -1)
      - 4H  price change (16 bars back: index -17 vs -1)
    Handles list-of-lists or dict-of-arrays MEXC kline shapes gracefully.
    """
    closes: list[float] = []
    highs: list[float] = []
    lows: list[float] = []
    volumes: list[float] = []

    if isinstance(klines_payload, dict):
        data = klines_payload.get("data")
        if isinstance(data, dict):
            raw_closes = data.get("close") or data.get("c") or []
            raw_highs = data.get("high") or data.get("h") or []
            raw_lows = data.get("low") or data.get("l") or []
            raw_vols = data.get("vol") or data.get("volume") or data.get("v") or []
            if isinstance(raw_closes, list):
                closes = [_safe_float(x) for x in raw_closes if _safe_float(x, -1.0) > 0.0]
            if isinstance(raw_highs, list):
                highs = [_safe_float(x) for x in raw_highs if _safe_float(x, -1.0) > 0.0]
            if isinstance(raw_lows, list):
                lows = [_safe_float(x) for x in raw_lows if _safe_float(x, -1.0) > 0.0]
            if isinstance(raw_vols, list):
                volumes = [_safe_float(x) for x in raw_vols]
        elif isinstance(data, list):
            klines_payload = data

    if isinstance(klines_payload, list):
        # Sort by timestamp if rows have timestamps
        rows: list[tuple[float, list[Any]]] = []
        for idx, row in enumerate(klines_payload):
            if isinstance(row, dict):
                ts = _safe_float(row.get("time") or row.get("t"), float(idx))
                c = _safe_float(row.get("close") or row.get("c"))
                h = _safe_float(row.get("high") or row.get("h"), c)
                l = _safe_float(row.get("low") or row.get("l"), c)
                v = _safe_float(row.get("vol") or row.get("volume") or row.get("v"), 0.0)
                if c > 0.0:
                    rows.append((ts, [ts, l, h, 0.0, c, v]))
            elif isinstance(row, (list, tuple)) and len(row) >= 5:
                ts = _safe_float(row[0], float(idx))
                # MEXC futures kline format: [time, open, close, high, low, vol, amount]
                # Some endpoints use [time, low, high, open, close, vol]
                o_val = _safe_float(row[1])
                c_val = _safe_float(row[2])
                h_val = _safe_float(row[3])
                l_val = _safe_float(row[4])
                v_val = _safe_float(row[5]) if len(row) > 5 else 0.0
                # If row[2] looks like close and row[3..4] are high/low:
                if c_val > 0.0 and h_val >= min(o_val, c_val) and l_val <= max(o_val, c_val):
                    close_p, high_p, low_p = c_val, h_val, l_val
                else:
                    # Fallback [time, low, high, open, close, vol]
                    low_p = _safe_float(row[1])
                    high_p = _safe_float(row[2])
                    close_p = _safe_float(row[4])
                if close_p > 0.0:
                    rows.append((ts, [ts, low_p, high_p, close_p, v_val]))

        rows.sort(key=lambda item: item[0])
        for _, item in rows:
            lows.append(item[1])
            highs.append(item[2])
            closes.append(item[3])
            volumes.append(item[4])

    n = len(closes)
    if n == 0:
        return {
            "last_price": 0.0,
            "price_15m_pct": 0.0,
            "price_1h_pct": 0.0,
            "price_4h_pct": 0.0,
            "bars_count": 0,
            "vol_15m_ratio": 1.0,
        }

    latest_close = closes[-1]

    def _lookback_pct(bars_back: int) -> float:
        if n > bars_back:
            ref = closes[-(bars_back + 1)]
            return round(_pct_delta(latest_close, ref), 3)
        if n > 1:
            return round(_pct_delta(latest_close, closes[0]), 3)
        return 0.0

    p_15m = _lookback_pct(1)   # 1 x 15m = 15m
    p_1h = _lookback_pct(4)    # 4 x 15m = 60m (1H)
    p_4h = _lookback_pct(16)   # 16 x 15m = 240m (4H)

    avg_vol = (sum(volumes[:-1]) / max(1, len(volumes) - 1)) if len(volumes) > 1 else (volumes[-1] if volumes else 0.0)
    last_vol = volumes[-1] if volumes else 0.0
    vol_ratio = round(last_vol / avg_vol, 2) if avg_vol > 0.0 else 1.0

    return {
        "last_price": latest_close,
        "price_15m_pct": p_15m,
        "price_1h_pct": p_1h,
        "price_4h_pct": p_4h,
        "bars_count": n,
        "vol_15m_ratio": vol_ratio,
    }


async def _fetch_mexc_mtf_price(client: httpx.AsyncClient, contract: str) -> dict[str, Any]:
    cache_key = f"mexc_klines_15m:{contract}"
    cached = _cache_get(cache_key, ttl=25.0)
    if cached is not None:
        return cached

    url = f"{MEXC_FUTURES_BASE}/api/v1/contract/kline/{contract}"
    params = {"interval": "Min15", "limit": 24}
    try:
        resp = await client.get(url, params=params, timeout=7.0)
        if resp.status_code == 200:
            parsed = _compute_mtf_price_changes_from_klines(resp.json())
            if parsed["bars_count"] > 0:
                _cache_set(cache_key, parsed)
                return parsed
    except Exception:
        pass

    fallback = _compute_mtf_price_changes_from_klines([])
    return fallback


# ==============================================================================
# 2. 15m-Granularity Multi-Timeframe OI Engine (_binance_oi_mtf & _bybit_oi_mtf)
# ==============================================================================
def _extract_oi_series_15m(rows: list[dict[str, Any]], venue: str) -> list[tuple[float, float]]:
    """
    Returns sorted list of (timestamp, notional_oi_usdt) at 15m granularity.
    """
    pts: list[tuple[float, float]] = []
    for idx, item in enumerate(rows):
        if not isinstance(item, dict):
            continue
        ts = _safe_float(item.get("timestamp") or item.get("t"), float(idx))
        if venue == "binance":
            notional = _safe_float(item.get("sumOpenInterestValue"))
            if notional <= 0.0:
                oi_qty = _safe_float(item.get("sumOpenInterest"))
                px = _safe_float(item.get("markPrice") or item.get("price"), 0.0)
                notional = oi_qty * px if (oi_qty > 0.0 and px > 0.0) else oi_qty
        else:
            notional = _safe_float(item.get("openInterestValue"))
            if notional <= 0.0:
                oi_qty = _safe_float(item.get("openInterest"))
                px = _safe_float(item.get("price") or item.get("markPrice"), 0.0)
                notional = oi_qty * px if (oi_qty > 0.0 and px > 0.0) else oi_qty
        if notional > 0.0:
            pts.append((ts, notional))
    pts.sort(key=lambda x: x[0])
    return pts


def _compute_oi_deltas_from_15m_series(pts: list[tuple[float, float]]) -> dict[str, Any]:
    """
    From 15m OI buckets (up to 100 bars = ~25 hours):
      - 15m  delta: 1 bar back (-2 vs -1)
      - 1H   delta: 4 bars back (-5 vs -1)
      - 4H   delta: 16 bars back (-17 vs -1)
      - 24H  delta: 96 bars back (-97 vs -1, or earliest available if < 97 bars)
    """
    n = len(pts)
    if n == 0:
        return {
            "latest_oi_usd": 0.0,
            "oi_15m_pct": 0.0,
            "oi_1h_pct": 0.0,
            "oi_4h_pct": 0.0,
            "oi_24h_pct": 0.0,
            "samples": 0,
        }

    latest_val = pts[-1][1]

    def _delta(bars_back: int, allow_earliest_fallback: bool = False) -> float:
        if n > bars_back:
            base_val = pts[-(bars_back + 1)][1]
            return round(_pct_delta(latest_val, base_val), 3)
        if allow_earliest_fallback and n > 1:
            return round(_pct_delta(latest_val, pts[0][1]), 3)
        return 0.0

    return {
        "latest_oi_usd": round(latest_val, 2),
        "oi_15m_pct": _delta(1, allow_earliest_fallback=False),
        "oi_1h_pct": _delta(4, allow_earliest_fallback=False),
        "oi_4h_pct": _delta(16, allow_earliest_fallback=False),
        "oi_24h_pct": _delta(96, allow_earliest_fallback=True),
        "samples": n,
    }


async def _binance_oi_mtf(client: httpx.AsyncClient, base_sym: str) -> dict[str, Any]:
    pair = _to_pair_symbol(base_sym)
    cache_key = f"bn_oi_15m:{pair}"
    cached = _cache_get(cache_key, ttl=30.0)
    if cached is not None:
        return cached

    url = f"{BINANCE_FAPI_BASE}/futures/data/openInterestHist"
    params = {"symbol": pair, "period": "15m", "limit": 100}
    try:
        resp = await client.get(url, params=params, timeout=7.0)
        if resp.status_code == 200 and isinstance(resp.json(), list):
            pts = _extract_oi_series_15m(resp.json(), venue="binance")
            res = _compute_oi_deltas_from_15m_series(pts)
            res["venue"] = "binance"
            if res["samples"] > 0:
                _cache_set(cache_key, res)
                return res
    except Exception:
        pass

    return {
        "venue": "binance",
        "latest_oi_usd": 0.0,
        "oi_15m_pct": 0.0,
        "oi_1h_pct": 0.0,
        "oi_4h_pct": 0.0,
        "oi_24h_pct": 0.0,
        "samples": 0,
    }


async def _bybit_oi_mtf(client: httpx.AsyncClient, base_sym: str) -> dict[str, Any]:
    pair = _to_pair_symbol(base_sym)
    cache_key = f"bb_oi_15m:{pair}"
    cached = _cache_get(cache_key, ttl=30.0)
    if cached is not None:
        return cached

    url = f"{BYBIT_API_BASE}/v5/market/open-interest"
    params = {"category": "linear", "symbol": pair, "intervalTime": "15min", "limit": 100}
    try:
        resp = await client.get(url, params=params, timeout=7.0)
        if resp.status_code == 200:
            payload = resp.json()
            rows = ((payload.get("result") or {}).get("list")) if isinstance(payload, dict) else []
            if isinstance(rows, list):
                pts = _extract_oi_series_15m(rows, venue="bybit")
                res = _compute_oi_deltas_from_15m_series(pts)
                res["venue"] = "bybit"
                if res["samples"] > 0:
                    _cache_set(cache_key, res)
                    return res
    except Exception:
        pass

    return {
        "venue": "bybit",
        "latest_oi_usd": 0.0,
        "oi_15m_pct": 0.0,
        "oi_1h_pct": 0.0,
        "oi_4h_pct": 0.0,
        "oi_24h_pct": 0.0,
        "samples": 0,
    }


def _combine_mtf_oi(bn: dict[str, Any], bb: dict[str, Any]) -> dict[str, Any]:
    """
    Notional-weighted combination of Binance and Bybit 15m OI deltas across 15m, 1H, 4H, and 24H.
    """
    sources = [s for s in (bn, bb) if s.get("samples", 0) > 0 and s.get("latest_oi_usd", 0.0) > 0.0]
    if not sources:
        return {
            "oi_usd": 0.0,
            "oi_15m_pct": 0.0,
            "oi_1h_pct": 0.0,
            "oi_4h_pct": 0.0,
            "oi_24h_pct": 0.0,
            "oi_sources": [],
        }

    total_oi = sum(s["latest_oi_usd"] for s in sources)
    venues_used = [s["venue"] for s in sources]

    def _weighted_key(field: str) -> float:
        acc = 0.0
        w_sum = 0.0
        for s in sources:
            w = max(s["latest_oi_usd"], 1.0)
            acc += _safe_float(s.get(field)) * w
            w_sum += w
        return round(acc / w_sum, 2) if w_sum > 0.0 else 0.0

    return {
        "oi_usd": round(total_oi, 2),
        "oi_15m_pct": _weighted_key("oi_15m_pct"),
        "oi_1h_pct": _weighted_key("oi_1h_pct"),
        "oi_4h_pct": _weighted_key("oi_4h_pct"),
        "oi_24h_pct": _weighted_key("oi_24h_pct"),
        "oi_sources": venues_used,
    }


# ==============================================================================
# 3. Crowded Funding Check (Binance & Bybit Live Funding Rates)
# ==============================================================================
async def _fetch_funding_map(client: httpx.AsyncClient) -> dict[str, dict[str, Any]]:
    cache_key = "mtf_funding_map"
    cached = _cache_get(cache_key, ttl=25.0)
    if cached is not None:
        return cached

    funding_map: dict[str, list[float]] = {}

    async def _get_binance_funding() -> None:
        try:
            r = await client.get(f"{BINANCE_FAPI_BASE}/fapi/v1/premiumIndex", timeout=7.0)
            if r.status_code == 200 and isinstance(r.json(), list):
                for item in r.json():
                    sym = _normalize_base_symbol(item.get("symbol", ""))
                    fr = _safe_float(item.get("lastFundingRate"))
                    if sym:
                        funding_map.setdefault(sym, []).append(fr)
        except Exception:
            pass

    async def _get_bybit_funding() -> None:
        try:
            r = await client.get(
                f"{BYBIT_API_BASE}/v5/market/tickers",
                params={"category": "linear"},
                timeout=7.0,
            )
            if r.status_code == 200:
                rows = ((r.json() or {}).get("result") or {}).get("list") or []
                for item in rows:
                    sym = _normalize_base_symbol(item.get("symbol", ""))
                    fr = _safe_float(item.get("fundingRate"))
                    if sym:
                        funding_map.setdefault(sym, []).append(fr)
        except Exception:
            pass

    await asyncio.gather(_get_binance_funding(), _get_bybit_funding())

    out: dict[str, dict[str, Any]] = {}
    for sym, rates in funding_map.items():
        if not rates:
            continue
        avg_rate = sum(rates) / len(rates)  # decimal e.g. 0.0005 = 0.05%
        abs_rate = abs(avg_rate)
        is_crowded = abs_rate >= COIN_SCANNER_CROWDED_FUNDING_ABS
        side = "LONG_CROWDED" if avg_rate >= COIN_SCANNER_CROWDED_FUNDING_ABS else (
            "SHORT_CROWDED" if avg_rate <= -COIN_SCANNER_CROWDED_FUNDING_ABS else "NEUTRAL"
        )
        out[sym] = {
            "funding_rate": avg_rate,
            "funding_pct": round(avg_rate * 100.0, 4),
            "crowded": is_crowded,
            "crowded_side": side,
        }

    _cache_set(cache_key, out)
    return out


# ==============================================================================
# 4. Confluence Classification & Conviction Ranking (_sc_classification & _conviction_score)
# ==============================================================================
def _dir_from_price_oi(price_pct: float, oi_pct: float) -> str:
    """
    New position expansion:
      - Price up + OI up => LONG
      - Price down + OI down => SHORT
    """
    if price_pct > 0.0 and oi_pct > 0.0:
        return "LONG"
    if price_pct < 0.0 and oi_pct < 0.0:
        return "SHORT"
    return "NEUTRAL"


def _sc_classification(
    price_4h_pct: float,
    oi_4h_pct: float,
    price_1h_pct: float,
    oi_1h_pct: float,
    price_15m_pct: float,
    oi_15m_pct: float,
    crowded_side: str = "NEUTRAL",
) -> dict[str, Any]:
    """
    Implements:
      - 4H + 1H Primary Confluence:
          4H+1H LONG / 4H+1H SHORT above COIN_SCANNER_OI_MIN_4H_PCT & COIN_SCANNER_OI_MIN_1H_PCT
      - 1H + 15m Golden Early Trigger (golden_early):
          1H sets directional/OI bias and 15m OI (>= COIN_SCANNER_OI_MIN_15M_PCT) +
          15m price (>= COIN_SCANNER_15M_PRICE_MIN_PCT) break out in alignment
          (4H+1H+15m GOLD / 15m GOLD LONG / 15m GOLD SHORT), ignoring noisy standalone 1m/5m spikes.
    """
    d_4h = _dir_from_price_oi(price_4h_pct, oi_4h_pct)
    d_1h = _dir_from_price_oi(price_1h_pct, oi_1h_pct)
    d_15m = _dir_from_price_oi(price_15m_pct, oi_15m_pct)

    has_4h_oi = abs(oi_4h_pct) >= COIN_SCANNER_OI_MIN_4H_PCT
    has_1h_oi = abs(oi_1h_pct) >= COIN_SCANNER_OI_MIN_1H_PCT
    has_15m_breakout = (
        abs(oi_15m_pct) >= COIN_SCANNER_OI_MIN_15M_PCT
        and abs(price_15m_pct) >= COIN_SCANNER_15M_PRICE_MIN_PCT
    )

    primary_4h_1h = (d_4h != "NEUTRAL") and (d_4h == d_1h) and has_4h_oi and has_1h_oi
    golden_early = (d_1h != "NEUTRAL") and (d_15m == d_1h) and has_1h_oi and has_15m_breakout

    if primary_4h_1h and golden_early and (d_15m == d_4h):
        badge = "4H+1H+15m GOLD"
        direction = d_4h
        tier = "GOLD_FULL"
    elif primary_4h_1h:
        badge = f"4H+1H {d_4h}"
        direction = d_4h
        tier = "PRIMARY_4H_1H"
    elif golden_early:
        badge = f"15m GOLD {d_15m}"
        direction = d_15m
        tier = "GOLDEN_EARLY"
    elif d_4h != "NEUTRAL" and has_4h_oi:
        badge = f"4H {d_4h}"
        direction = d_4h
        tier = "CONTEXT_4H"
    elif d_1h != "NEUTRAL" and has_1h_oi:
        badge = f"1H {d_1h}"
        direction = d_1h
        tier = "DECISION_1H"
    else:
        badge = "WATCH"
        direction = d_4h if d_4h != "NEUTRAL" else (d_1h if d_1h != "NEUTRAL" else "NEUTRAL")
        tier = "WATCH"

    crowded_against = (
        (direction == "LONG" and crowded_side == "LONG_CROWDED")
        or (direction == "SHORT" and crowded_side == "SHORT_CROWDED")
    )

    return {
        "badge": badge,
        "direction": direction,
        "tier": tier,
        "primary_4h_1h": primary_4h_1h,
        "golden_early": golden_early,
        "dir_4h": d_4h,
        "dir_1h": d_1h,
        "dir_15m": d_15m,
        "crowded_against": crowded_against,
    }


def _conviction_score(
    price_4h_pct: float,
    oi_4h_pct: float,
    price_1h_pct: float,
    oi_1h_pct: float,
    price_15m_pct: float,
    oi_15m_pct: float,
    oi_24h_pct: float,
    classification: dict[str, Any],
    crowded: bool,
    crowded_against: bool,
) -> float:
    """
    Composite ranking score:
      1. Weighted 4H OI/price alignment (primary)
      2. 1H confirmation (secondary)
      3. 15m golden early trigger bonus
      4. 24H backdrop
      5. Crowded-funding penalty
    """
    score = 0.0

    # 1. Primary 4H alignment
    if classification["dir_4h"] != "NEUTRAL":
        p4_mag = min(abs(price_4h_pct), 25.0)
        o4_mag = min(abs(oi_4h_pct), 30.0)
        score += (o4_mag * 2.2) + (p4_mag * 1.4)
        if abs(oi_4h_pct) >= COIN_SCANNER_OI_MIN_4H_PCT:
            score += 8.0

    # 2. Secondary 1H confirmation
    if classification["dir_1h"] != "NEUTRAL":
        p1_mag = min(abs(price_1h_pct), 15.0)
        o1_mag = min(abs(oi_1h_pct), 20.0)
        score += (o1_mag * 1.4) + (p1_mag * 0.9)
        if classification["primary_4h_1h"]:
            score += 14.0

    # 3. 15m golden early trigger bonus
    if classification["golden_early"]:
        score += 16.0 + min(abs(oi_15m_pct), 12.0) * 0.8 + min(abs(price_15m_pct), 10.0) * 0.7

    # 4. 24H backdrop
    if classification["direction"] == "LONG" and oi_24h_pct > 0:
        score += min(oi_24h_pct * 0.25, 8.0)
    elif classification["direction"] == "SHORT" and oi_24h_pct > 0:
        score += min(oi_24h_pct * 0.2, 6.0)
    elif abs(oi_24h_pct) > 0:
        score += min(abs(oi_24h_pct) * 0.1, 3.0)

    # 5. Crowded-funding penalty
    if crowded_against:
        score -= 18.0
    elif crowded:
        score -= 7.5

    return round(max(0.0, score), 2)


# ==============================================================================
# Candidate Discovery & Scanner Pipeline
# ==============================================================================
async def _discover_mid_low_cap_candidates(client: httpx.AsyncClient, limit: int) -> list[dict[str, Any]]:
    cache_key = f"cg_mid_low_cap:{limit}"
    cached = _cache_get(cache_key, ttl=90.0)
    if cached is not None:
        return cached

    # Fetch MEXC perpetual symbols first so we prioritize tradable MEXC contracts
    mexc_contracts: set[str] = set()
    try:
        r_mexc = await client.get(f"{MEXC_FUTURES_BASE}/api/v1/contract/detail", timeout=7.0)
        if r_mexc.status_code == 200:
            rows = (r_mexc.json() or {}).get("data") or []
            for row in rows:
                sym = str(row.get("symbol") or "").upper()
                if sym.endswith("_USDT") and row.get("state", 0) == 0:
                    mexc_contracts.add(sym)
    except Exception:
        pass

    candidates: list[dict[str, Any]] = []
    # Pages 2..4 of CoinGecko markets generally capture mid/low-cap coins with active volume
    for page in (2, 3, 4):
        try:
            r = await client.get(
                f"{COINGECKO_API_BASE}/coins/markets",
                params={
                    "vs_currency": "usd",
                    "order": "volume_desc",
                    "per_page": 50,
                    "page": page,
                    "sparkline": "false",
                },
                timeout=8.0,
            )
            if r.status_code == 200 and isinstance(r.json(), list):
                for coin in r.json():
                    base = _normalize_base_symbol(coin.get("symbol", ""))
                    if not base or base in ("BTC", "ETH", "SOL", "BNB", "XRP", "USDT", "USDC", "FDUSD", "DAI"):
                        continue
                    contract = _to_mexc_contract(base)
                    if mexc_contracts and contract not in mexc_contracts:
                        continue
                    mcap = _safe_float(coin.get("market_cap"))
                    # Focus on mid & low caps (< $3.5B)
                    if mcap > 3_500_000_000.0 and mcap > 0.0:
                        continue
                    candidates.append(
                        {
                            "symbol": base,
                            "contract": contract,
                            "name": coin.get("name") or base,
                            "market_cap_usd": mcap,
                            "cg_price_usd": _safe_float(coin.get("current_price")),
                        }
                    )
                    if len(candidates) >= limit:
                        break
        except Exception:
            continue
        if len(candidates) >= limit:
            break

    # Fallback seed list if CoinGecko rate-limits
    if not candidates:
        fallback_bases = [
            "PENDLE", "ONDO", "WIF", "TIA", "SEI", "INJ", "RUNE", "AR",
            "JUP", "PYTH", "ENA", "STRK", "ORDI", "SUI", "TON", "KAS",
            "GALA", "SAND", "MANA", "AXS", "FET", "RENDER", "STX", "IMX",
        ]
        for base in fallback_bases[:limit]:
            candidates.append(
                {
                    "symbol": base,
                    "contract": _to_mexc_contract(base),
                    "name": base,
                    "market_cap_usd": 0.0,
                    "cg_price_usd": 0.0,
                }
            )

    _cache_set(cache_key, candidates)
    return candidates


async def run_oi_conviction_scan(limit: int = COIN_SCANNER_MAX_CANDIDATES) -> dict[str, Any]:
    capped_limit = max(5, min(int(limit), 60))
    sem = asyncio.Semaphore(COIN_SCANNER_CONCURRENCY)

    async with httpx.AsyncClient(headers={"User-Agent": "MEXC-Web-OI-Scanner/2.0"}) as client:
        candidates, funding_map = await asyncio.gather(
            _discover_mid_low_cap_candidates(client, capped_limit),
            _fetch_funding_map(client),
        )

        async def _eval_one(cand: dict[str, Any]) -> dict[str, Any] | None:
            async with sem:
                sym = cand["symbol"]
                contract = cand["contract"]
                price_task = _fetch_mexc_mtf_price(client, contract)
                bn_task = _binance_oi_mtf(client, sym)
                bb_task = _bybit_oi_mtf(client, sym)

                px_data, bn_oi, bb_oi = await asyncio.gather(price_task, bn_task, bb_task)
                oi_data = _combine_mtf_oi(bn_oi, bb_oi)

                f_info = funding_map.get(
                    sym,
                    {"funding_rate": 0.0, "funding_pct": 0.0, "crowded": False, "crowded_side": "NEUTRAL"},
                )

                p_4h = px_data["price_4h_pct"]
                p_1h = px_data["price_1h_pct"]
                p_15m = px_data["price_15m_pct"]

                o_4h = oi_data["oi_4h_pct"]
                o_1h = oi_data["oi_1h_pct"]
                o_15m = oi_data["oi_15m_pct"]
                o_24h = oi_data["oi_24h_pct"]

                classification = _sc_classification(
                    price_4h_pct=p_4h,
                    oi_4h_pct=o_4h,
                    price_1h_pct=p_1h,
                    oi_1h_pct=o_1h,
                    price_15m_pct=p_15m,
                    oi_15m_pct=o_15m,
                    crowded_side=f_info["crowded_side"],
                )

                score = _conviction_score(
                    price_4h_pct=p_4h,
                    oi_4h_pct=o_4h,
                    price_1h_pct=p_1h,
                    oi_1h_pct=o_1h,
                    price_15m_pct=p_15m,
                    oi_15m_pct=o_15m,
                    oi_24h_pct=o_24h,
                    classification=classification,
                    crowded=f_info["crowded"],
                    crowded_against=classification["crowded_against"],
                )

                price_usd = px_data["last_price"] if px_data["last_price"] > 0.0 else cand["cg_price_usd"]

                return {
                    "symbol": sym,
                    "contract": contract,
                    "name": cand["name"],
                    "price_usd": price_usd,
                    "market_cap_usd": cand["market_cap_usd"],
                    "oi_usd": oi_data["oi_usd"],
                    "oi_sources": oi_data["oi_sources"],
                    "oi_4h_pct": o_4h,
                    "oi_1h_pct": o_1h,
                    "oi_15m_pct": o_15m,
                    "oi_24h_pct": o_24h,
                    "price_4h_pct": p_4h,
                    "price_1h_pct": p_1h,
                    "price_15m_pct": p_15m,
                    "vol_15m_ratio": px_data["vol_15m_ratio"],
                    "funding_pct": f_info["funding_pct"],
                    "crowded": f_info["crowded"],
                    "crowded_against": classification["crowded_against"],
                    "badge": classification["badge"],
                    "direction": classification["direction"],
                    "tier": classification["tier"],
                    "primary_4h_1h": classification["primary_4h_1h"],
                    "golden_early": classification["golden_early"],
                    "conviction_score": score,
                }

        results = await asyncio.gather(*[_eval_one(c) for c in candidates])
        rows = [r for r in results if r is not None]
        rows.sort(key=lambda r: (-r["conviction_score"], -abs(r["oi_4h_pct"])))

    return {
        "updated_at": int(time.time() * 1000),
        "stack": "4H Primary Context + 1H Decision + 15m Golden Early Trigger",
        "thresholds": {
            "oi_min_4h_pct": COIN_SCANNER_OI_MIN_4H_PCT,
            "oi_min_1h_pct": COIN_SCANNER_OI_MIN_1H_PCT,
            "oi_min_15m_pct": COIN_SCANNER_OI_MIN_15M_PCT,
            "price_min_15m_pct": COIN_SCANNER_15M_PRICE_MIN_PCT,
            "crowded_funding_pct": round(COIN_SCANNER_CROWDED_FUNDING_ABS * 100.0, 4),
        },
        "count": len(rows),
        "rows": rows,
    }


@app.get("/api/scanner/oi-conviction")
async def api_oi_conviction(limit: int = Query(default=COIN_SCANNER_MAX_CANDIDATES, ge=5, le=60)) -> dict[str, Any]:
    return await run_oi_conviction_scan(limit=limit)


@app.get("/", response_class=HTMLResponse)
async def index() -> HTMLResponse:
    html_path = os.path.join(TEMPLATES_DIR, "index.html")
    if os.path.isfile(html_path):
        with open(html_path, "r", encoding="utf-8") as fh:
            return HTMLResponse(content=fh.read())
    return HTMLResponse(content="<h1>MEXC Web Scanner</h1>", status_code=200)
