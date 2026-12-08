import json
import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
import core

log = logging.getLogger("mexc_web")
BASE = Path(__file__).parent


@asynccontextmanager
async def lifespan(_app: FastAPI):
    core.start_super_coin_background_worker()
    yield


app = FastAPI(title="MEXC Futures Chart Web", lifespan=lifespan)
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
    index_path = BASE / "templates" / "index.html"
    if not index_path.is_file():
        raise HTTPException(503, "Frontend template missing")
    return index_path.read_text(encoding="utf-8")


@app.get("/healthz")
def healthz():
    # skipped_hosts lists data hosts that refused this server's region and are paused (seconds left)
    return {"ok": True, "skipped_hosts": core.deriv_host_status()}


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
def candles(
    symbol: str = "ZEC_USDT",
    interval: str = "Min15",
    start: Optional[int] = None,
    end: Optional[int] = None,
):
    _check_interval(interval)
    _check_symbol(symbol)
    if end is not None and not (0 < end <= MAX_END):
        raise HTTPException(400, "Invalid end timestamp")
    if start is not None and not (0 <= start <= MAX_END):
        raise HTTPException(400, "Invalid start timestamp")
    if start is not None and end is not None and start > end:
        raise HTTPException(400, "start must be <= end")
    try:
        df = core.get_candles(symbol, interval, start=start, end=end)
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
    except Exception as e:
        log.warning("news fetch degraded: %s", e)
        return {
            "items": [],
            "degraded": True,
            "sources_ok": 0,
            "sources_total": len(core.CALENDAR_URLS) + len(core.NEWS_FEEDS),
            "reason": f"news_fetch_error:{type(e).__name__}",
        }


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


@app.get("/api/contract-info")
def contract_info(symbol: str = "ZEC_USDT"):
    _check_symbol(symbol)
    try:
        return core.get_contract_info(symbol)
    except Exception:
        return {"ok": False}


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

    def _compute():
        df = core.get_candles(symbol, interval)
        if df.empty:
            return []
        if kind in core.DERIV_KINDS:
            result = core.compute_deriv_pane(kind, symbol, interval, df)
            if not np.isfinite(result["v"]).any():
                return []  # no exchange had this data for this coin
        else:
            result = core.compute_overlay(kind, df, p) if is_overlay else core.compute_pane(kind, df, p)
        times = [int(t.timestamp()) for t in df.time]
        series = {k: v for k, v in result.items() if not k.startswith("_")}
        rows = [
            {"time": times[i], **{k: _num(v[i]) for k, v in series.items()}}
            for i in range(len(times))
        ]
        if result.get("_src") and rows:
            rows[-1]["src"] = result["_src"]  # data venue(s), shown next to the pane label
        return rows

    try:
        param_sig = json.dumps(p, sort_keys=True, separators=(",", ":"))
        return core.ttl_cache(
            ("indicator", kind, symbol.upper(), interval, param_sig),
            4.0,
            _compute,
            stale_ttl=30.0,
        )
    except Exception as e:
        raise _upstream_error(e)
