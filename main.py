import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path
import core

app=FastAPI(title='MEXC Futures Chart Web')
BASE=Path(__file__).parent
app.mount('/static',StaticFiles(directory=BASE/'static'),name='static')

@app.get('/',response_class=HTMLResponse)
def home(): return (BASE/'templates'/'index.html').read_text()

@app.get('/api/contracts')
def contracts():
    try:
        r=core.requests.get(f'{core.MEXC_BASE}/api/v1/contract/detail',timeout=15); r.raise_for_status()
        return core.parse_contracts(r.json().get('data') or [])
    except Exception as e: raise HTTPException(502,str(e))

@app.get('/api/candles')
def candles(symbol:str='ZEC_USDT',interval:str='Min15'):
    if interval not in core.INTERVAL_SECONDS: raise HTTPException(400,'Unsupported timeframe')
    try:
        df=core.get_candles(symbol,interval)
        return [{'time':int(t.timestamp()),'open':float(o),'high':float(h),'low':float(l),'close':float(c),'volume':float(v)} for t,o,h,l,c,v in zip(df.time,df.open,df.high,df.low,df.close,df.volume)]
    except Exception as e: raise HTTPException(502,str(e))

@app.get('/api/ticker')
def ticker(symbol:str='ZEC_USDT'):
    try:
        r=core.requests.get(f'{core.MEXC_BASE}/api/v1/contract/ticker',params={'symbol':symbol},timeout=8); r.raise_for_status()
        d=r.json().get('data'); d=d if isinstance(d,dict) else next((x for x in d or [] if x.get('symbol')==symbol),None)
        if not d: raise ValueError('No ticker data')
        return {'price':float(d['lastPrice']),'rate':float(d.get('riseFallRate',0))*100}
    except Exception as e: raise HTTPException(502,str(e))

@app.get('/api/indicator/{kind}')
def indicator(kind:str,symbol:str='ZEC_USDT',interval:str='Min15',params:str='{}'):
    import json
    if interval not in core.INTERVAL_SECONDS: raise HTTPException(400,'Unsupported timeframe')
    try:
        df=core.get_candles(symbol,interval)
        p=json.loads(params)
        result=core.compute_overlay(kind,df,p) if kind in {x[0] for x in core.OVERLAY_MAP.values()} else core.compute_pane(kind,df,p)
        return [{'time':int(t.timestamp()),**{k:(None if not np.isfinite(float(v[i])) else float(v[i])) for k,v in result.items()}} for i,t in enumerate(df.time)]
    except Exception as e: raise HTTPException(502,str(e))
