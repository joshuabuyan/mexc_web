import json
import logging
from pathlib import Path
from typing import Optional
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
import core

log = logging.getLogger("mexc_web")
app = FastAPI(title="MEXC Futures Chart Web")
BASE = Path(__file__).parent
app.mount("/static", StaticFiles(directory=BASE / "static"), name="static")

MAX_END = 4_102_444_800  # 2100-01-01, sanity bound for the `end` timestamp


def _upstream_error(e: Exception) -> HTTPException:
    log.warning("upstream failure: %s", e)
    return HTTPException(502, "Upstream market data request failed")


def _check_symbol(symbol: str):
    if not core.valid_symbol(symbol):
        raise HTTPException(400, "Invalid symbol")


def _check_interval(interval: str):
    if interval not in core.INTERVAL_SECONDS:
        raise HTTPException(400, "Unsupported timeframe")


@app.get("/", response_class=HTMLResponse)
def home():
    return (BASE / "templates" / "index.html").read_text(encoding="utf-8")


@app.get("/healthz")
def healthz():
    return {"ok": True}


@app.get("/manifest.json")
def manifest():
    return JSONResponse({
        "name": "MEXC Futures Chart",
        "short_name": "MEXC Chart",
        "start_url": "/",
        "display": "fullscreen",
        "orientation": "landscape",
        "background_color": "#131722",
        "theme_color": "#131722",
        "icons": []
    })


@app.get("/api/contracts")
def contracts():
    coins, ok = core.get_contracts()
    return {"coins": coins, "ok": ok}


@app.get("/api/candles")
def candles(symbol: str = "ZEC_USDT", interval: str = "Min15", end: Optional[int] = None):
    _check_interval(interval)
    _check_symbol(symbol)
    if end is not None and not (0 < end <= MAX_END):
        raise HTTPException(400, "Invalid end timestamp")
    try:
        df = core.get_candles(symbol, interval, end=end)
        if df.empty:
            return []
        return [
            {
                "time": int(t.timestamp()),
                "open": float(o),
                "high": float(h),
                "low": float(l),
                "close": float(c),
                "volume": float(v),
            }
            for t, o, h, l, c, v in zip(df.time, df.open, df.high, df.low, df.close, df.volume)
        ]
    except Exception as e:
        raise _upstream_error(e)


@app.get("/api/ticker")
def ticker(symbol: str = "ZEC_USDT"):
    _check_symbol(symbol)
    try:
        price, rate = core.get_ticker(symbol)
        return {"price": price, "rate": rate}
    except Exception as e:
        raise _upstream_error(e)


@app.get("/api/logo")
def logo(base: str = "ZEC"):
    if not core.valid_symbol(base):
        raise HTTPException(400, "Invalid base coin")
    return {"url": core.fetch_logo_url(base)}


@app.get("/api/news")
def news(symbol: str = "ZEC_USDT"):
    _check_symbol(symbol)
    try:
        return core.fetch_crypto_news(symbol)
    except Exception:
        return []


@app.get("/api/super-coins")
def super_coins():
    try:
        return core.get_super_coins()
    except Exception as e:
        raise _upstream_error(e)


def _num(v):
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if np.isfinite(f) else None


@app.get("/api/indicator/{kind}")
def indicator(kind: str, symbol: str = "ZEC_USDT", interval: str = "Min15", params: str = "{}"):
    _check_interval(interval)
    _check_symbol(symbol)
    resolved = core.resolve_indicator(kind)
    if resolved is None:
        raise HTTPException(404, "Unknown indicator")
    is_overlay, specs, defaults = resolved
    try:
        raw = json.loads(params or "{}")
    except ValueError:
        raise HTTPException(400, "params must be valid JSON")
    p = core.sanitize_params(specs, raw, defaults)
    try:
        df = core.get_candles(symbol, interval)
        if df.empty:
            return []
        result = core.compute_overlay(kind, df, p) if is_overlay else core.compute_pane(kind, df, p)
        times = [int(t.timestamp()) for t in df.time]
        return [
            {"time": times[i], **{k: _num(v[i]) for k, v in result.items()}}
            for i in range(len(times))
        ]
    except Exception as e:
        raise _upstream_error(e)
