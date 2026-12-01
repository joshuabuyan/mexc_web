import json
from pathlib import Path
from typing import Optional
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
import core

app = FastAPI(title="MEXC Futures Chart Web")
BASE = Path(__file__).parent
app.mount("/static", StaticFiles(directory=BASE / "static"), name="static")

@app.get("/", response_class=HTMLResponse)
def home():
    return (BASE / "templates" / "index.html").read_text(encoding="utf-8")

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
    if interval not in core.INTERVAL_SECONDS:
        raise HTTPException(400, "Unsupported timeframe")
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
        raise HTTPException(502, str(e))

@app.get("/api/ticker")
def ticker(symbol: str = "ZEC_USDT"):
    try:
        price, rate = core.get_ticker(symbol)
        return {"price": price, "rate": rate}
    except Exception as e:
        raise HTTPException(502, str(e))

@app.get("/api/logo")
def logo(base: str = "ZEC"):
    return {"url": core.fetch_logo_url(base)}

@app.get("/api/news")
def news(symbol: str = "ZEC_USDT"):
    try:
        return core.fetch_crypto_news(symbol)
    except Exception as e:
        return []

@app.get("/api/indicator/{kind}")
def indicator(kind: str, symbol: str = "ZEC_USDT", interval: str = "Min15", params: str = "{}"):
    if interval not in core.INTERVAL_SECONDS:
        raise HTTPException(400, "Unsupported timeframe")
    try:
        df = core.get_candles(symbol, interval)
        if df.empty:
            return []
        p = json.loads(params)
        overlay_kinds = {x[0] for x in core.OVERLAY_MAP.values()}
        result = core.compute_overlay(kind, df, p) if kind in overlay_kinds else core.compute_pane(kind, df, p)
        return [
            {
                "time": int(t.timestamp()),
                **{k: (None if not np.isfinite(float(v[i])) else float(v[i])) for k, v in result.items()}
            }
            for i, t in enumerate(df.time)
        ]
    except Exception as e:
        raise HTTPException(502, str(e))
