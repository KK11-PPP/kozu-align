'use strict';
/* Market data: read-only connections, incremental aggregation and depth recording.
   No keys and no authentication to exchange trading accounts. */
const TRADE_LIMIT = 150000, TRADE_TRIM = 30000, SNAPSHOT_LIMIT = 3600;
const LIVE = {
  socket: null, gen: 0, status: 'idle', note: '', lastEvent: 0, lastMessage: 0, bids: new Map(), asks: new Map(), history: [], readyBook: false, bookRev: 0,
  fast: [], candles: [], candleGran: 0, candleStore: new Map(), candleVersion: 0, candleLoading: false, candleEnd: new Set(), tpoCandles: [],
  trades: [], ids: new Set(), idMin: Infinity, idMax: -Infinity, unsorted: false, rebuild: true, cvdBase: 0, limited: false,
  url: '', token: '', contracts: { NQ: 'NQH7', ES: 'ESH7', GC: 'GCG7', CL: 'CLG7' }, quotes: {}, received: 0, painted: '', day: null, latency: NaN,
  retry: 0, retryTimer: 0, resume: false, fatal: false, gaps: 0
};
let AGG = null; const TK = {}; // latest ticker and 5-minute bars per Coinbase product
const emptyIds = ['last', 'change', 'sessionDelta', 'volume', 'vaRange', 'ratio', 'vah', 'poc', 'val', 'vwap', 'range', 'barDelta', 'cvdValue'];
const REST = () => 'https://api.exchange.coinbase.com/products/' + symbols[state.symbol].product, sleep = ms => new Promise(r => setTimeout(r, ms));
const currentContract = () => symbols[state.symbol].product || LIVE.contracts[state.symbol];

/* ---------- status ---------- */
function setLiveStatus(status, note) { LIVE.status = status; LIVE.note = note; updateFeedUI() }
/* Coinbase trade ids are consecutive, so a hole in the ids is a missed execution. */
function missingTrades() { return ['cb', 'kr'].includes(srcOf(state.symbol)) && LIVE.ids.size ? Math.max(0, LIVE.idMax - LIVE.idMin + 1 - LIVE.ids.size) : NaN }
function updateFeedUI() {
  const active = state.liveActive, imp = state.imported, live = LIVE.status === 'live', bad = ['error', 'stale'].includes(LIVE.status), provider = isCoin(state.symbol) ? SRC[srcOf(state.symbol)].full + ' ' + currentContract() : 'Databento ' + LIVE.contracts[state.symbol];
  $('feedDot').className = 'feed-indicator ' + (active && live ? 'connected' : active && bad ? 'error' : '');
  put('feedTitle', active ? ({ live: 'リアルタイム', connecting: '接続中', waiting: '未接続', stale: LIVE.retryTimer ? '再接続中' : '接続途絶', error: '接続エラー', idle: '未接続', closed: '取引時間外' }[LIVE.status] || '接続待ち') : imp ? 'CSVデータ' : 'デモ');
  put('feedDetail', active ? provider + ' · ' + LIVE.note : imp ? 'CSVの約定履歴を分析' : '架空のデモデータ · 実取引には使用しないでください'); $('feedDetail').title = $('feedDetail').textContent;
  const miss = missingTrades(); put('feedQuality', active && live && isCoin(state.symbol) && Number.isFinite(miss) ? '欠損 ' + fmt(miss) + (Number.isFinite(LIVE.latency) ? ' · 遅延 ' + fmt(Math.max(0, LIVE.latency)) + 'ms' : '') : '');
  const tag = $('sourceTag'), text = active ? (live ? '受信中' : LIVE.status === 'connecting' ? '接続中' : LIVE.status === 'closed' ? '時間外' : LIVE.retryTimer ? '再接続中' : '未接続') : imp ? 'CSV取込' : 'デモ'; if (tag.dataset.text !== text) { tag.dataset.text = text; tag.replaceChildren(document.createElement('i'), document.createTextNode(' ' + text)) } tag.style.color = active && live ? 'var(--green)' : active && bad ? 'var(--red)' : 'var(--gold)';
  $('feedMode').value = active ? 'live' : 'demo'; document.querySelector('.replay').classList.toggle('live', active);
  put('heatDescription', active ? quoteOnly() ? 'この銘柄は板が公開されていません' : '実際の板情報を接続時点から記録（現在値周辺）' : imp ? '板情報なし' : '指値流動性の時間・価格分布（デモ板データ）');
  if (active) put('dataNotice', '読み取り専用 · ' + provider + ' · ' + (live ? '受信期間だけを集計（全取引セッションではありません）' : '未接続の価格・板情報は表示しません'));
}

/* ---------- lifecycle ---------- */
function closeLive() { LIVE.gen++; clearTimeout(LIVE.retryTimer); LIVE.retryTimer = 0; if (LIVE.socket) { try { LIVE.socket.close() } catch { } LIVE.socket = null } LIVE.status = 'idle'; LIVE.note = ''; LIVE.lastEvent = 0 }
function resetLiveData() { Object.assign(LIVE, { bids: new Map(), asks: new Map(), history: [], fast: [], readyBook: false, candles: [], candleGran: 0, candleStore: new Map(), candleEnd: new Set(), candleLoading: false, tpoCandles: [], trades: [], ids: new Set(), idMin: Infinity, idMax: -Infinity, unsorted: false, rebuild: true, cvdBase: 0, limited: false, received: 0, lastEvent: 0, day: null, latency: NaN, retry: 0, resume: false, fatal: false, gaps: 0, wide: null, spread: NaN, closed: false }); AGG = null; Object.assign(state, { trades: [], rows: [], stats: null, book: [], px: new Map(), offset: 0, hover: null, bookCentered: false }); chartInfo = null }
function startLive(sym) {
  closeLive(); stop(); state.liveActive = true; state.imported = false; state.symbol = sym; $('symbol').value = sym; $('csvOption').hidden = true; state.cursor = 100; resetLiveData(); if (isCoin(sym)) store.set('auctionflow.lastCoin.v1', sym); updateFeedUI(); renderEmpty(); window.AF_FEED?.();
  if (!window.AF_CONFIG.network) { setLiveStatus('waiting', 'このプレビューは外部接続できません。公開サイトで接続してください'); return }
  if (isCoin(sym)) { setLiveStatus('connecting', SRC[srcOf(sym)].name + 'へ接続しています'); connectPublic(LIVE.gen) }
  else if (LIVE.url && LIVE.token) { setLiveStatus('connecting', 'Databentoブリッジへ接続しています'); connectBridge(LIVE.gen) }
  else setLiveStatus('waiting', '先物のデータ契約とブリッジ接続が必要です');
}
function startDemo(sym = state.symbol) { closeLive(); state.liveActive = false; state.imported = false; state.symbol = sym; state.cursor = 75; state.offset = 0; state.bookCentered = false; $('symbol').value = sym; recompute(); updateFeedUI() }
/* A dropped connection keeps everything received so far and reconnects with growing pauses. */
function lostConnection(gen, message) {
  if (gen !== LIVE.gen) return; LIVE.readyBook = false; LIVE.gaps++; LIVE.bookRev++;
  if (LIVE.fatal) { if (LIVE.status !== 'error') setLiveStatus('error', message) } else { const wait = Math.min(30, 1.6 ** LIVE.retry++); clearTimeout(LIVE.retryTimer); LIVE.retryTimer = setTimeout(() => reconnect(gen), wait * 1000); setLiveStatus('stale', message + ' · ' + Math.ceil(wait) + '秒後に自動再接続（受信済みデータは保持）') }
  if (LIVE.trades.length) liveRecompute(true); else renderEmpty();
}
function reconnect(gen) { if (gen !== LIVE.gen || !state.liveActive) return; clearTimeout(LIVE.retryTimer); LIVE.retryTimer = 0; LIVE.resume = LIVE.trades.length > 0; setLiveStatus('connecting', '再接続しています'); isCoin(state.symbol) ? connectPublic(gen) : connectBridge(gen) }
function connectPublic(gen) { const src = srcOf(state.symbol); src === 'cb' ? connectCoinbase(gen) : FEEDS.connect[src](gen) }
window.addEventListener('online', () => { if (state.liveActive && LIVE.retryTimer) reconnect(LIVE.gen) });

/* ---------- trades ---------- */
function validTrade(t) { return Number.isFinite(t.t) && Number.isFinite(t.p) && t.p > 0 && Number.isFinite(t.q) && t.q > 0 && ['buy', 'sell', 'unknown'].includes(t.side) }
function pushTrade(t) {
  if (!validTrade(t)) return false; if (t.id != null) { if (LIVE.ids.has(t.id)) return false; LIVE.ids.add(t.id); if (t.id < LIVE.idMin) LIVE.idMin = t.id; if (t.id > LIVE.idMax) LIVE.idMax = t.id }
  const a = LIVE.trades; if (a.length && t.t < a.at(-1).t) LIVE.unsorted = true; a.push(t); LIVE.received++;
  if (t.t >= LIVE.lastEvent) { LIVE.lastEvent = t.t; LIVE.quotes[state.symbol] = { p: t.p, t: t.t, contract: currentContract() } }
  if (a.length > TRADE_LIMIT) trimTrades(); if (LIVE.status !== 'live' && Date.now() - LIVE.lastEvent < 30000 && LIVE.socket?.readyState === 1) { LIVE.retry = 0; setLiveStatus('live', 'リアルタイム受信中') } return true;
}
/* Oldest trades leave memory; official candles take over their bars and CVD keeps its level. */
function trimTrades() { if (LIVE.unsorted) { LIVE.trades.sort((a, b) => a.t - b.t || a.id - b.id); LIVE.unsorted = false } for (const r of LIVE.trades.splice(0, TRADE_TRIM)) { LIVE.cvdBase += r.side === 'buy' ? r.q : r.side === 'sell' ? -r.q : 0; if (r.id != null) LIVE.ids.delete(r.id) } LIVE.idMin = LIVE.trades[0].id ?? Infinity; LIVE.limited = true; LIVE.rebuild = true; if (isCoin(state.symbol)) { LIVE.candleStore.clear(); LIVE.candleEnd.clear(); loadCoinbaseCandles(LIVE.gen) } }
/* Coinbase reports the maker side; the aggressor is the opposite. */
function coinTrade(m) { if (!['buy', 'sell'].includes(m.side)) return; return pushTrade({ id: +m.trade_id, t: Date.parse(m.time), p: +m.price, q: +m.size, side: m.side === 'buy' ? 'sell' : 'buy' }) }
async function getJSON(url) { try { const r = await fetch(url, { cache: 'no-store' }); return r.ok ? await r.json() : null } catch { return null } }
/* Recent executions by page. On resume, continue only until the hole since the disconnect is closed. */
async function backfillTrades(gen, pages, stopId) {
  let after = ''; for (let i = 0; i < pages; i++) { const rows = await getJSON(REST() + '/trades?limit=1000' + after); if (gen !== LIVE.gen || !Array.isArray(rows) || !rows.length) return; let fresh = 0; for (const m of rows.reverse()) if (coinTrade(m)) fresh++; const oldest = Math.min(...rows.map(r => +r.trade_id)); if (!Number.isFinite(oldest) || (!fresh && i) || oldest <= stopId) return; after = '&after=' + oldest; await sleep(160) }
}

/* ---------- order book ---------- */
function updatePriceBook(map, p, q) { p = Number(p); q = Number(q); if (!Number.isFinite(p) || !Number.isFinite(q) || p <= 0) return; if (q > 0) map.set(p, q); else map.delete(p) }
function bookSnapshot(bids, asks) { LIVE.bids.clear(); LIVE.asks.clear(); for (const [p, q] of bids || []) updatePriceBook(LIVE.bids, p, q); for (const [p, q] of asks || []) updatePriceBook(LIVE.asks, p, q); LIVE.readyBook = true; LIVE.bookRev++ }
let bestCache = { rev: -1, bid: NaN, ask: NaN };
function bestQuotes() { if (bestCache.rev === LIVE.bookRev) return bestCache; let bid = -Infinity, ask = Infinity; for (const p of LIVE.bids.keys()) if (p > bid) bid = p; for (const p of LIVE.asks.keys()) if (p < ask) ask = p; return bestCache = { rev: LIVE.bookRev, bid, ask } }
const bookUsable = () => LIVE.readyBook && !['error', 'stale'].includes(LIVE.status);
/* Depth grouped to a price step. Bids round down and asks round up, so groups never cross the spread. */
function liveTopBook(n = 10, step = tickSize()) {
  if (!LIVE.readyBook) return []; const { bid, ask } = bestQuotes(), out = []; const side = (map, best, dir) => { const m = new Map(), native = step <= tickSize() * 1.0001, reach = native ? Math.max(best * .0015, step * n) : step * (n + 1); for (const [p, q] of map) { if ((best - p) * dir > reach) continue; const k = dir > 0 ? Math.floor(p / step + 1e-7) : Math.ceil(p / step - 1e-7); m.set(k, (m.get(k) || 0) + q) } return [...m].sort((a, b) => (b[0] - a[0]) * dir).slice(0, n) };
  if (Number.isFinite(ask)) for (const [k, q] of side(LIVE.asks, ask, -1).reverse()) out.push({ p: k * step, b: 0, a: q }); if (Number.isFinite(bid)) for (const [k, q] of side(LIVE.bids, bid, 1)) out.push({ p: k * step, b: q, a: 0 }); return out;
}
/* One compact snapshot per second (and every 250 ms for the last two minutes): signed size per price bin (+ bid, − ask). Runs on incoming messages, so background tabs keep recording. */
function recordSnapshot() {
  const now = Date.now(), wide = LIVE.wide; if (srcOf(state.symbol) === 'hl' && !wide) return; if (!bookUsable() || LIVE.status !== 'live' || !LIVE.trades.length || (LIVE.fast.length && now - LIVE.fast.at(-1).t < 245)) return; const { bid, ask } = bestQuotes(); if (!(bid < ask) || !Number.isFinite(ask)) return;
  const btc = isCoin(state.symbol), step = wide ? wide.step : btc ? niceStep((bid + ask) / 2 / 90000) : tickSize(), range = btc && !wide ? (bid + ask) / 2 * .005 : Infinity, m = new Map(); for (const [p, q] of wide?.bids || LIVE.bids) if (bid - p <= range) { const k = Math.floor(p / step + 1e-7); m.set(k, (m.get(k) || 0) + q) } for (const [p, q] of wide?.asks || LIVE.asks) if (p - ask <= range) { const k = Math.ceil(p / step - 1e-7); m.set(k, (m.get(k) || 0) - q) }
  const snap = { t: now, last: LIVE.quotes[state.symbol]?.p ?? NaN, bb: bid, ba: ask, step, k: Int32Array.from(m.keys()), q: Float32Array.from(m.values()) }; LIVE.fast.push(snap); if (LIVE.fast.length > 520) LIVE.fast.splice(0, 40); if (LIVE.history.length && now - LIVE.history.at(-1).t < 995) return; LIVE.history.push(snap); if (LIVE.history.length > SNAPSHOT_LIMIT) LIVE.history.splice(0, 60);
}

/* ---------- Coinbase ---------- */
function connectCoinbase(gen) {
  let ws; try { ws = new WebSocket('wss://ws-feed.exchange.coinbase.com') } catch { LIVE.fatal = true; lostConnection(gen, 'WebSocketを開けませんでした'); return } LIVE.socket = ws; LIVE.openAt = Date.now(); const mine = () => gen === LIVE.gen && LIVE.socket === ws;
  ws.onopen = () => { if (!mine()) return; ws.send(JSON.stringify({ type: 'subscribe', product_ids: [currentContract()], channels: ['matches', 'level2_batch', 'heartbeat', 'ticker'] })); LIVE.lastMessage = Date.now(); setLiveStatus('connecting', '約定・板スナップショットを待機中'); const stopId = LIVE.resume ? LIVE.idMax : -1; if (LIVE.resume) { LIVE.candleStore.clear(); LIVE.candleEnd.clear() } loadCoinbaseCandles(gen); backfillTrades(gen, LIVE.resume ? 20 : 8, stopId); loadTpoCandles(gen) };
  ws.onmessage = ev => {
    if (!mine()) return; let m; try { m = JSON.parse(ev.data) } catch { return } LIVE.lastMessage = Date.now();
    if (m.type === 'match' || m.type === 'last_match') { if (coinTrade(m) && m.type === 'match') { const lag = Date.now() - Date.parse(m.time); LIVE.latency = Number.isFinite(LIVE.latency) ? LIVE.latency * .9 + lag * .1 : lag } }
    else if (m.type === 'l2update') { if (LIVE.readyBook) { for (const [side, p, q] of m.changes || []) updatePriceBook(side === 'buy' ? LIVE.bids : LIVE.asks, p, q); LIVE.bookRev++; if (LIVE.status === 'connecting' && LIVE.trades.length) { LIVE.retry = 0; setLiveStatus('live', 'リアルタイム受信中') } recordSnapshot() } }
    else if (m.type === 'snapshot') bookSnapshot(m.bids, m.asks); else if (m.type === 'ticker') { const d = { open: +m.open_24h, high: +m.high_24h, low: +m.low_24h, volume: +m.volume_24h }; if (d.open > 0) LIVE.day = d; if (+m.price > 0) window.AF_TICKERS?.(m) } else if (m.type === 'error') { setLiveStatus('error', String(m.message || '取引所接続エラー')); ws.close() }
  };
  ws.onclose = () => { if (mine()) lostConnection(gen, 'Coinbaseとの接続が切れました') };
}
function historyGranularity(tf) { if (srcOf(state.symbol) === 'kr' && (tf === 240 || tf === 720)) return 14400; if (tf >= 1440) return 86400; if (tf >= 360) return 21600; if (tf >= 60) return 3600; if (tf >= 15) return 900; if (tf >= 5) return 300; return 60 }
const parseCandles = rows => (Array.isArray(rows) ? rows : []).filter(r => Array.isArray(r) && r.slice(0, 5).every(Number.isFinite)).map(r => ({ t: r[0] * 1000, l: r[1], h: r[2], o: r[3], c: r[4], actualVolume: r[5] || 0 }));
/* Enough pages for ~300 bars of the selected timeframe; scrolling back loads older pages. */
async function loadCoinbaseCandles(gen, older = false) {
  const gran = historyGranularity(state.tf), size = gran * 1000 * 295; let m = LIVE.candleStore.get(gran); if (!m) LIVE.candleStore.set(gran, m = new Map());
  if (LIVE.candleGran !== gran) { LIVE.candleGran = gran; useCandles(gran, m) } if (srcOf(state.symbol) !== 'cb') return FEEDS.load(gen, older, gran, m); if (m.loading) return; const want = older ? 4 : Math.min(10, Math.ceil(state.tf * 60 / gran * 295 / 295)), pages = m.pages || 0; if ((!older && pages >= want) || (older && LIVE.candleEnd.has(gran))) return;
  m.loading = true; LIVE.candleLoading = true; const now = Math.ceil(Date.now() / (gran * 1000)) * gran * 1000, before = m.size, need = older ? want : want - pages, anchor = m.anchor || (m.anchor = now);
  for (let i = 0; i < need; i += 4) { const urls = []; for (let j = i; j < Math.min(need, i + 4); j++) { const n = pages + j, end = anchor - n * size; urls.push(REST() + '/candles?granularity=' + gran + (n ? '&start=' + encodeURIComponent(new Date(end - size).toISOString()) + '&end=' + encodeURIComponent(new Date(end).toISOString()) : '')) } const got = await Promise.all(urls.map(getJSON)); if (gen !== LIVE.gen) return; for (const rows of got) for (const r of parseCandles(rows)) m.set(r.t, r) }
  m.pages = pages + need; m.loading = false; LIVE.candleLoading = false; if (older && m.size === before) LIVE.candleEnd.add(gran); if (LIVE.candleStore.get(gran) === m && LIVE.candleGran === gran) useCandles(gran, m); else if (LIVE.candleGran !== gran) loadCoinbaseCandles(gen);
}
function useCandles(gran, m) { LIVE.candles = [...m.values()].sort((a, b) => a.t - b.t); LIVE.candleVersion++; LIVE.rebuild = true; if (LIVE.trades.length) liveRecompute(true) }
async function loadTpoCandles(gen) { const rows = srcOf(state.symbol) === 'cb' ? parseCandles(await getJSON(REST() + '/candles?granularity=900')) : await FEEDS.candles(state.symbol, 900, Date.now() - 300 * 900000) || []; if (gen === LIVE.gen && rows.length) LIVE.tpoCandles = rows.sort((a, b) => a.t - b.t) }
setInterval(() => { if (state.liveActive && isCoin(state.symbol) && LIVE.status === 'live') loadTpoCandles(LIVE.gen) }, 900000);

/* ---------- futures bridge ---------- */
function connectBridge(gen) {
  let ws; try { ws = new WebSocket(LIVE.url) } catch { LIVE.fatal = true; lostConnection(gen, 'ブリッジURLが無効です'); return } LIVE.socket = ws; LIVE.openAt = Date.now(); const mine = () => gen === LIVE.gen && LIVE.socket === ws; let first = LIVE.resume;
  ws.onopen = () => { if (!mine()) return; ws.send(JSON.stringify({ type: 'subscribe', symbol: LIVE.contracts[state.symbol], token: LIVE.token })); LIVE.lastMessage = Date.now() };
  ws.onmessage = ev => {
    if (!mine()) return; let m; try { m = JSON.parse(ev.data) } catch { return } LIVE.lastMessage = Date.now();
    if (m.type === 'trades') { const rows = (m.trades || []).map(r => ({ t: +r.t, p: +r.p, q: +r.q, side: r.side })); if (first && rows.length) { first = false; LIVE.trades = LIVE.trades.filter(t => t.t < rows[0].t); LIVE.rebuild = true } for (const r of rows) pushTrade(r) } // the 60-minute replay replaces the overlap, so nothing is counted twice
    else if (m.type === 'book') { bookSnapshot(m.bids, m.asks); recordSnapshot() } else if (m.type === 'status') setLiveStatus('connecting', String(m.message || '約定を待っています')); else if (m.type === 'error') { LIVE.fatal = true; setLiveStatus('error', String(m.message || 'ブリッジエラー')) }
  };
  ws.onclose = () => { if (mine()) lostConnection(gen, 'ブリッジに接続できません') };
}

/* ---------- incremental aggregation ---------- */
/* Official candles fill time before the first received trade. They carry price and volume, never delta. */
function mergeCandleHistory(live) {
  const byTime = new Map; for (const a of LIVE.candles) { const t = bucketTime(a.t, state.tf); let b = byTime.get(t); if (!b) { b = newBar(t, a.o); b.historical = true; b.actualVolume = 0; b.firstSource = a.t; byTime.set(t, b) } b.h = Math.max(b.h, a.h); b.l = Math.min(b.l, a.l); b.c = a.c; b.actualVolume += a.actualVolume }
  for (const b of live) { const h = byTime.get(b.t); if (h) { if (h.firstSource <= b.trades[0]?.t) b.o = h.o; b.h = Math.max(h.h, b.h); b.l = Math.min(h.l, b.l); b.actualVolume = h.actualVolume } byTime.set(b.t, b) } return [...byTime.values()].sort((a, b) => a.t - b.t);
}
function aggregateLive() {
  const key = [LIVE.gen, state.symbol, state.tf].join(), a = LIVE.trades, tick = tickSize(), prev = AGG?.key === key ? AGG.rows.length : -1; let rebuilt = false;
  if (LIVE.unsorted) { a.sort((x, y) => x.t - y.t || (x.id ?? 0) - (y.id ?? 0)); LIVE.unsorted = false; LIVE.rebuild = true }
  if (!AGG || AGG.key !== key || LIVE.rebuild) { AGG = { key, rows: [], live: [], pos: 0, px: new Map(), prof: new Map(), step: 0, sum: { buy: 0, sell: 0, unknown: 0, pv: 0, pv2: 0, hi: -Infinity, lo: Infinity, first: a[0].p, last: 0, cut: 0 } }; LIVE.rebuild = false; rebuilt = true }
  const g = AGG, s = g.sum, target = rebuilt ? g.live : g.rows; let bar = g.bar, cvd = bar ? bar.cvd - bar.delta : LIVE.cvdBase;
  for (let i = g.pos; i < a.length; i++) { const t = a[i], time = bucketTime(t.t, state.tf); if (!bar || bar.t !== time) { if (bar) cvd = bar.cvd; bar = newBar(time, t.p); target.push(bar) } addToBar(bar, t); bar.cvd = cvd + bar.delta; s[t.side] += t.q; s.pv += t.p * t.q; s.pv2 += t.p * t.p * t.q; if (t.p > s.hi) s.hi = t.p; if (t.p < s.lo) s.lo = t.p; addToPx(g.px, t, tick); if (g.step) addToProfile(g.prof, t, g.step) }
  g.pos = a.length; g.bar = bar; s.last = a.at(-1).p; s.cut = a.at(-1).t; if (rebuilt) { g.rows = isCoin(state.symbol) && LIVE.candles.length ? mergeCandleHistory(g.live) : g.live; g.live = null }
  const step = niceStep((s.hi - s.lo) / 160, tick); if (!g.step || step > g.step * 1.01) { g.step = step; g.prof = new Map(); for (const t of a) addToProfile(g.prof, t, step) }
  if (prev >= 0 && !rebuilt && state.offset > .01 && !state.replay) state.offset += g.rows.length - prev; // keep the inspected bars still while new ones form
}
function liveRecompute(force = false) {
  if (!state.liveActive) return; if (!LIVE.trades.length) { renderEmpty(); return } const sig = [LIVE.gen, LIVE.received, LIVE.bookRev, LIVE.status, state.tf, state.profile, state.va, LIVE.candleVersion].join(':'); if (!force && sig === LIVE.painted && state.stats) return; LIVE.painted = sig;
  aggregateLive(); state.trades = LIVE.trades; state.rows = AGG.rows; state.px = AGG.px; state.profileStep = AGG.step; state.rev++; state.stats = statsFrom(finishProfile(AGG.prof, state.profile), AGG.sum); state.book = bookUsable() ? liveTopBook(isCoin(state.symbol) ? 15 : 10, domStep()) : []; render();
}
const domSteps = () => !liveCoin() ? [1, 2, 4, 10].map(k => k * tickSize()) : state.symbol === 'BTC' ? [.01, 1, 5, 10, 50, 100] : [1, 10, 50, 100, 500, 1000].map(k => k * tickSize());
function domStep() { const steps = domSteps(), v = store.get('auctionflow.domStep.v1', {})[state.symbol]; return steps.find(s => Math.abs(s - v) < 1e-9) || (!liveCoin() ? tickSize() : { BTC: 1, ETH: .1, PAXG: .1 }[state.symbol] || tickSize()) }

/* ---------- rendering ---------- */
function renderEmpty() { state.stats = null; put('tvName', symLabel(state.symbol)); put('tvVol', ''); state.rows = []; for (const id of emptyIds) { put(id, '—'); $(id).classList.remove('positive', 'negative') } put('marketname', symbols[state.symbol].name); put('sessionLabel', isCoin(state.symbol) ? SRC[srcOf(state.symbol)].name : LIVE.contracts[state.symbol]); put('ohlc', '実際の約定を待っています'); put('auctionState', '未受信'); put('auctionDesc', isCoin(state.symbol) ? '取引所データ受信後に計算します' : '正式なデータ配信の接続が必要です'); $('split').firstElementChild.style.width = '0%'; put('bidDepth', '買い —'); put('askDepth', '売り —'); put('domSub', quoteOnly() ? '板は非公開' : '板情報を待機中'); $('domBody').innerHTML = '<tr><td colspan="5" class="empty-cell">未受信</td></tr>'; put('tapeCount', '—'); $('tapeBody').innerHTML = '<tr><td colspan="4" class="empty-cell">約定を待機中</td></tr>'; updateFeedUI(); drawAll() }
function blankChart(id, txt) { const o = canvas(id); if (!o) return; const { c, w, h } = o; c.fillStyle = C.text; c.textAlign = 'center'; c.font = '13px sans-serif'; c.fillText(txt, w / 2, h / 2) }
{ const base = recompute; recompute = function () { state.liveActive ? liveRecompute(true) : base() } }
{
  const base = render; render = function () {
    base(); if (!state.liveActive) { updateFeedUI(); return } const s = state.stats; put('marketname', symbols[state.symbol].name); put('sessionLabel', currentContract()); put('auctionDesc', $('auctionDesc').textContent + ' · 受信期間');
    if (LIVE.status === 'live' || LIVE.status === 'connecting') LIVE.note = tim(state.trades[0].t, true) + '〜' + tim(s.cut, true) + ' JST' + (LIVE.limited ? ' · 直近' + fmt(LIVE.trades.length) + '件' : '') + (LIVE.candleLoading ? ' · 履歴取得中' : LIVE.candles.length ? ' · 過去足は価格・出来高のみ' : '') + (state.tf >= 1440 ? ' · UTC基準' : ''); updateFeedUI();
  }
}
{ const base = drawAll; drawAll = function () { if (!state.stats) { if (!state.liveActive) return; if (state.view === 'terminal') { const t = LIVE.status === 'closed' ? '取引時間外です。再開すると自動で動き出します' : LIVE.status === 'waiting' ? '未接続です。右上の「接続」から設定するか、シミュレーションに切り替えてください' : '約定を受信するとチャートを表示します'; blankChart('chart', $('chart').clientWidth < 520 ? t.slice(0, 7) : t); blankChart('deltaChart', 'デルタ未受信'); blankChart('cvdChart', 'CVD未受信'); blankChart('profileChart', '出来高分布未受信') } else if (state.view === 'liquidity') drawHeat(); return } base() } }

/* ---------- connection dialog ---------- */
$('feedBtn').onclick = () => $('feedDialog').showModal(); $('connectBTC').onclick = () => { $('feedDialog').close(); startLive('BTC') }; $('connectPerp').onclick = () => { $('feedDialog').close(); startLive('US100') }; $('connectFx').onclick = () => { $('feedDialog').close(); startLive('USDJPY') };
/* TLS is required for remote bridges. A bridge on this same computer may use plain ws://. */
$('connectFutures').onclick = () => { try { const url = new URL($('bridgeUrl').value.trim()), local = url.protocol === 'ws:' && ['127.0.0.1', 'localhost'].includes(url.hostname); if ((url.protocol !== 'wss:' && !local) || url.username || url.password || url.search || url.hash) throw Error('wss:// のURL、または同じPCなら ws://127.0.0.1:8765/feed を入力してください。'); const token = $('bridgeToken').value.trim(); if (token.length < 16) throw Error('16文字以上のブリッジ認証トークンを入力してください。'); const contracts = {}; for (const k of ['NQ', 'ES', 'GC', 'CL']) { const v = $('contract' + k).value.trim().toUpperCase(); if (!new RegExp('^' + k + '[FGHJKMNQUVXZ][0-9]{1,2}$').test(v)) throw Error(k + ' の限月コードを確認してください。'); contracts[k] = v } LIVE.url = url.href; LIVE.token = token; LIVE.contracts = contracts; $('feedError').textContent = ''; $('feedDialog').close(); startLive(isCoin(state.symbol) ? 'NQ' : state.symbol) } catch (e) { $('feedError').textContent = e instanceof TypeError ? 'ブリッジURLを確認してください。' : e.message } };
$('feedMode').onchange = () => $('feedMode').value === 'live' ? startLive(state.symbol) : startDemo();
$('symbol').onchange = () => { const s = $('symbol').value; if (s !== 'CSV') state.liveActive ? startLive(s) : startDemo(s) };
$('demoBtn').onclick = () => { $('importDialog').close(); startDemo() };
{ const base = $('file').onchange; $('file').onchange = async () => { if (!$('file').files[0]) return; const was = state.liveActive; state.liveActive = false; await base(); if (state.imported) { closeLive(); updateFeedUI() } else if (was) { state.liveActive = true; updateFeedUI() } } }

/* Prices, tape and DOM refresh up to 5× a second; the heavier analysis screens once a second. */
let slow = 0; setInterval(() => {
  if (!state.liveActive) return; slow = (slow + 1) % 5;
  if (!slow) { const now = Date.now(); if (LIVE.socket?.readyState === 0 && now - LIVE.openAt > 8000) { const ws = LIVE.socket, gen = LIVE.gen; LIVE.socket = null; try { ws.close() } catch { } lostConnection(gen, '接続の応答がありません') } else if (LIVE.socket?.readyState === 1 && LIVE.lastMessage && now - LIVE.lastMessage > 20000) { const ws = LIVE.socket, gen = LIVE.gen; LIVE.socket = null; try { ws.close() } catch { } lostConnection(gen, '20秒間データを受信していません') } else if (LIVE.status === 'live' && state.view === 'terminal' && state.stats && !document.hidden) drawAll() }
  if (document.hidden || !LIVE.trades.length) return; if (state.view === 'terminal' || (state.view === 'liquidity' && +$('heatWindow').value <= 60) || !slow) liveRecompute();
}, 200);
