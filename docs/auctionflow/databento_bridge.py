#!/usr/bin/env python3
"""AuctionFlow read-only personal Databento bridge.
Requires Python 3.10+, pip install databento aiohttp.
Run with DATABENTO_API_KEY and AUCTIONFLOW_BRIDGE_TOKEN (16+ chars) as environment variables.
On your own computer: open http://127.0.0.1:8765/ and connect to ws://127.0.0.1:8765/feed.
For remote access, put a TLS reverse proxy in front and use wss://your-host/feed.
Use only if your Databento/CME license authorizes this private personal application.
There is no order entry, account access or API-key exposure in this bridge.
"""
import asyncio
import hmac
import os
import re
import threading
import time
from datetime import datetime, timezone, timedelta
from pathlib import Path
from aiohttp import web, WSMsgType
import databento as db

KEY = os.environ.get("DATABENTO_API_KEY", "")
TOKEN = os.environ.get("AUCTIONFLOW_BRIDGE_TOKEN", "")
HOST = os.environ.get("AUCTIONFLOW_HOST", "127.0.0.1")
PORT = int(os.environ.get("AUCTIONFLOW_PORT", "8765"))
# Comma-separated list of exact page origins allowed to connect.
ORIGINS = {o.strip() for o in os.environ.get("AUCTIONFLOW_ORIGIN", f"http://127.0.0.1:{PORT},http://localhost:{PORT},http://127.0.0.1:8000,http://localhost:8000").split(",") if o.strip()}
SITE = Path(__file__).resolve().parent
SITE_FILES = {p.name for p in SITE.iterdir() if p.suffix in (".html", ".js", ".css", ".png", ".webmanifest")} | {Path(__file__).name}
SYMBOL = re.compile(r"^(NQ|ES|GC|CL)[FGHJKMNQUVXZ][0-9]{1,2}$")
SESSION = asyncio.Lock()

def code(value):
    raw = getattr(value, "value", value)
    if isinstance(raw, bytes):
        raw = raw.decode("ascii", errors="ignore")
    if isinstance(raw, int):
        raw = chr(raw)
    return str(raw).upper().split(".")[-1]

def normalized_price(raw):
    return int(raw) / 1_000_000_000 if 0 < int(raw) < 10**16 else None

async def site(request):
    name = request.match_info.get("name") or "index.html"
    if name not in SITE_FILES:
        return web.Response(status=404, text="Not found")
    return web.FileResponse(SITE / name, headers={"Cache-Control": "no-cache"})

async def feed(request):
    if request.headers.get("Origin") not in ORIGINS:
        return web.Response(status=403, text="Origin not allowed")
    ws = web.WebSocketResponse(heartbeat=15, max_msg_size=8192)
    await ws.prepare(request)
    try:
        message = await asyncio.wait_for(ws.receive_json(), timeout=10)
        if not isinstance(message, dict) or message.get("type") != "subscribe":
            raise ValueError()
        if not hmac.compare_digest(str(message.get("token", "")), TOKEN):
            await ws.send_json({"type":"error","message":"認証トークンが一致しません"})
            await ws.close()
            return ws
        symbol = str(message.get("symbol","")).upper()
        if not SYMBOL.fullmatch(symbol):
            raise ValueError()
    except (ValueError, asyncio.TimeoutError, TypeError):
        await ws.send_json({"type":"error","message":"有効な限月コードと認証が必要です"})
        await ws.close()
        return ws
    if SESSION.locked():
        await ws.send_json({"type":"error","message":"別の接続が動作中です。1つのタブで使用してください。"})
        await ws.close()
        return ws
    await SESSION.acquire()
    guard = threading.Lock()
    queue = []
    book = None
    failure = None
    closed = False
    client = None
    task = None

    def callback(record):
        nonlocal book, failure
        try:
            name = type(record).__name__
            if name == "ErrorMsg":
                with guard: failure = "データ配信側がエラーを返しました。契約・限月コード・ライセンスを確認してください。"
                return
            if hasattr(record, "levels"):
                bids, asks = [], []
                for level in record.levels:
                    bp, ap = normalized_price(level.bid_px), normalized_price(level.ask_px)
                    if bp and level.bid_sz > 0: bids.append((bp,int(level.bid_sz)))
                    if ap and level.ask_sz > 0: asks.append((ap,int(level.ask_sz)))
                with guard: book = {"type":"book","bids":bids,"asks":asks}
                return
            if not hasattr(record,"action") or code(record.action) not in ("T","TRADE"):
                return
            price = normalized_price(record.price)
            quantity = int(record.size)
            event = int(record.ts_event)//1_000_000
            side_code = code(record.side)
            side = "buy" if side_code in ("B","BID") else "sell" if side_code in ("A","ASK") else "unknown"
            if price and quantity > 0:
                trade = {"t":event,"p":price,"q":quantity,"side":side}
                with guard:
                    if len(queue) >= 100000:
                        failure = "受信バッファが上限に達しました。欠損を避けるため接続を停止します。"
                        return
                    queue.append(trade)
        except Exception:
            with guard: failure = "データ形式の解析に失敗しました。"

    def run():
        nonlocal client, failure, closed
        try:
            client = db.Live(key=KEY)
            # Separate trades avoid counting MBP-10 trade messages a second time.
            # Recent replay gives an exchange-time trade history before receiving live ticks.
            client.subscribe(dataset="GLBX.MDP3",schema="trades",stype_in="raw_symbol",
                             symbols=symbol,start=datetime.now(timezone.utc)-timedelta(minutes=60))
            client.subscribe(dataset="GLBX.MDP3",schema="mbp-10",stype_in="raw_symbol",symbols=symbol)
            client.add_callback(callback)
            client.start()
            client.block_for_close()
        except Exception:
            with guard: failure = "Databentoに接続できません。APIキー・配信契約・限月コードを確認してください。"
        finally:
            with guard: closed = True

    async def receive():
        async for item in ws:
            if item.type in (WSMsgType.CLOSE, WSMsgType.CLOSED, WSMsgType.ERROR):
                break
    try:
        await ws.send_json({"type":"status","message":"Databentoに接続し、直近60分の約定を受信します"})
        task = asyncio.create_task(asyncio.to_thread(run))
        receiver = asyncio.create_task(receive())
        last_hb = 0
        while not ws.closed and not receiver.done():
            with guard:
                err, done, latest = failure, closed, book
                batch = queue[:5000]
                del queue[:len(batch)]
                book = None
            if err:
                await ws.send_json({"type":"error","message":err})
                break
            if batch:
                await ws.send_json({"type":"trades","trades":batch})
            if latest:
                await ws.send_json(latest)
            now = time.monotonic()
            if now-last_hb >= 8:
                await ws.send_json({"type":"heartbeat"})
                last_hb = now
            if done and not batch:
                await ws.send_json({"type":"error","message":"配信セッションが終了しました。"})
                break
            await asyncio.sleep(0.05 if batch else 0.15)
        receiver.cancel()
    finally:
        if client:
            try: client.stop()
            except Exception: pass
        await ws.close()
        if task:
            try: await asyncio.wait_for(task, timeout=10)
            except (asyncio.TimeoutError, asyncio.CancelledError):
                if client:
                    try: client.terminate()
                    except Exception: pass
        SESSION.release()
    return ws

if __name__ == "__main__":
    if not KEY or len(TOKEN) < 16:
        raise SystemExit("Set DATABENTO_API_KEY and AUCTIONFLOW_BRIDGE_TOKEN in your server environment.")
    app = web.Application()
    app.router.add_get("/feed", feed)
    app.router.add_get("/", site)
    app.router.add_get("/{name}", site)
    print(f"AuctionFlow: http://{HOST}:{PORT}/  (feed: ws://{HOST}:{PORT}/feed)")
    web.run_app(app, host=HOST, port=PORT)
