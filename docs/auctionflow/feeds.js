/* Public read-only sources besides Coinbase. No keys, no login, no orders.
   hl  = Hyperliquid perpetual futures: trades, book, candles, open interest and funding.
   kr  = Kraken spot FX: trades, full book, last 720 candles of each size.
   gmo = GMO Coin FX quotes (bid/ask only). It publishes no trades, sizes or browser-readable history,
         so bars are built from received quotes, kept on this device, and volume means number of quote changes. */
const SRC = { cb: { name: 'Coinbase', full: 'Coinbase' }, hl: { name: 'Hyperliquid', full: 'Hyperliquid 無期限先物' }, kr: { name: 'Kraken', full: 'Kraken 現物為替' }, gmo: { name: 'GMOコイン', full: 'GMOコイン 為替レート（BID）' } };
const srcOf = k => symbols[k]?.product ? symbols[k].src || 'cb' : 'cme';
const symLabel = k => srcOf(k) === 'cb' ? k + '/USD' : symbols[k]?.label || k;
const CATS = [['all', 'すべて'], ['crypto', '暗号資産'], ['fut', '先物'], ['fx', '為替'], ...(Object.values(symbols).some(s => s.cat === 'stk') ? [['stk', '株']] : [])];
const catOf = k => symbols[k].cat || (symbols[k].product ? 'crypto' : 'fut');
/* One category choice filters the watchlist, the market list and the price strip. */
let catNow = store.get('auctionflow.category.v1', 'all'); if (!CATS.some(c => c[0] === catNow)) catNow = 'all';
const inCat = k => catNow === 'all' || catOf(k) === catNow;
function setCat(v) { catNow = v; store.set('auctionflow.category.v1', v); drawCats(); dispatchEvent(new Event('af-cat')) }
function drawCats() { document.querySelectorAll('[data-cats]').forEach(box => { if (!box.children.length) { box.innerHTML = CATS.map(c => '<button type="button" data-c="' + c[0] + '">' + c[1] + '</button>').join(''); box.onclick = e => { const b = e.target.closest('[data-c]'); if (b) setCat(b.dataset.c) } } for (const b of box.children) { b.classList.toggle('active', b.dataset.c === catNow); b.setAttribute('aria-pressed', String(b.dataset.c === catNow)) } }); document.querySelectorAll('#watchRows [data-watch]').forEach(r => r.hidden = !inCat(r.dataset.watch)); if (state.view === 'markets') renderMarkets() }
(window.AF_BOOT || (window.AF_BOOT = [])).push(drawCats);
const quoteOnly = (k = state.symbol) => state.liveActive && srcOf(k) === 'gmo';
const FEEDS = (() => {
  const KR = 'https://api.kraken.com/0/public/', HL = 'https://api.hyperliquid.xyz/info', by = (src, product) => Object.keys(symbols).find(k => symbols[k].src === src && symbols[k].product === product);
  const post = async body => { try { const r = await fetch(HL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); return r.ok ? await r.json() : null } catch { return null } };
  /* Kraken allows about one public call a second, so calls wait in line; the open chart goes first. */
  const line = []; let busy = false;
  const kraken = (path, later = false) => new Promise(done => { const job = { path, done, tries: 0 }; later ? line.push(job) : line.splice(line.findIndex(j => j.later) < 0 ? line.length : line.findIndex(j => j.later), 0, job); job.later = later; pump() });
  async function pump() { if (busy) return; busy = true; while (line.length) { const j = line.shift(), r = await getJSON(KR + j.path); if (r && !r.error?.length) j.done(Object.entries(r.result).find(([k]) => k !== 'last')?.[1] ?? null); else if (++j.tries < 3) { line.unshift(j); await sleep(1500) } else j.done(null); await sleep(450) } busy = false }
  const join = (rows, gran) => { const m = new Map(); for (const r of rows) { const t = Math.floor(r.t / (gran * 1000)) * gran * 1000, b = m.get(t); if (!b) m.set(t, { ...r, t }); else { b.h = Math.max(b.h, r.h); b.l = Math.min(b.l, r.l); b.c = r.c; b.actualVolume += r.actualVolume } } return [...m.values()] };

  /* ---------- quote bars kept on this device (GMO) ---------- */
  const KEEP = 3000, bars = {}, dirty = new Set(), keyOf = k => 'auctionflow.quotes.v1.' + k;
  const saved = k => bars[k] || (bars[k] = (store.get(keyOf(k), []) || []).filter(r => Array.isArray(r) && r.length === 6 && r.every(Number.isFinite)));
  function quote(k, p, t) { const a = saved(k), m = Math.floor(t / 60000), b = a.at(-1); if (b?.[0] === m) { if (b[4] === p) return false; b[2] = Math.max(b[2], p); b[3] = Math.min(b[3], p); b[4] = p; b[5]++ } else if (b && b[0] > m) return false; else { a.push([m, p, p, p, p, 1]); if (a.length > KEEP) a.splice(0, a.length - KEEP) } dirty.add(k); return true }
  const flush = () => { for (const k of dirty) store.set(keyOf(k), bars[k]); dirty.clear() }; setInterval(flush, 15000); addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => document.hidden && flush());
  const quoteBars = k => saved(k).map(r => ({ t: r[0] * 60000, o: r[1], h: r[2], l: r[3], c: r[4], actualVolume: r[5] }));

  /* ---------- candles ---------- */
  const HLI = { 60: '1m', 300: '5m', 900: '15m', 3600: '1h', 14400: '4h', 21600: '2h', 86400: '1d' }, KRI = { 60: 1, 300: 5, 900: 15, 3600: 60, 14400: 240, 21600: 60, 86400: 1440 }, memo = new Map();
  /* Oldest to newest, or null when the request failed. Kraken and GMO return what they have, whatever the start. */
  async function candles(k, gran, start = 0, end = Date.now(), later = false) {
    const src = srcOf(k), cut = a => a.filter(r => r.t >= start && r.t <= end);
    if (src === 'gmo') return cut(join(quoteBars(k), gran));
    const id = [k, gran].join(), hit = memo.get(id); if (hit && Date.now() - hit.at < 20000 && start >= hit.start) return cut(hit.rows); let rows;
    if (src === 'hl') { const r = await post({ type: 'candleSnapshot', req: { coin: symbols[k].product, interval: HLI[gran], startTime: Math.max(0, Math.floor(start)), endTime: Date.now() } }); if (!Array.isArray(r)) return null; rows = r.map(x => ({ t: +x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, actualVolume: +x.v || 0 })) }
    else { const r = await kraken('OHLC?pair=' + symbols[k].product.replace('/', '') + '&interval=' + KRI[gran], later); if (!Array.isArray(r)) return null; rows = r.map(x => ({ t: x[0] * 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], actualVolume: +x[6] || 0 })) }
    rows = rows.filter(r => [r.t, r.o, r.h, r.l, r.c].every(Number.isFinite) && r.l > 0); if (gran === 21600) rows = join(rows, gran); memo.set(id, { at: Date.now(), start: src === 'kr' ? 0 : start, rows }); return cut(rows);
  }
  /* Same contract as the Coinbase loader: fills LIVE.candleStore and marks the end of history. */
  async function load(gen, older, gran, m) {
    if (m.loading || (older ? LIVE.candleEnd.has(gran) : m.size)) return; m.loading = true; LIVE.candleLoading = true; const k = state.symbol, full = older || srcOf(k) !== 'hl', rows = await candles(k, gran, Date.now() - gran * 1000 * (full ? 5000 : 1200)); m.loading = false; if (gen !== LIVE.gen) return;
    LIVE.candleLoading = false; if (rows) { for (const r of rows) m.set(r.t, r); if (full) LIVE.candleEnd.add(gran) } if (LIVE.candleGran === gran && LIVE.candleStore.get(gran) === m) { useCandles(gran, m); seed(gen) } else loadCoinbaseCandles(gen);
  }
  /* A closed market still shows its last real price: the close of the last received bar. */
  function seed(gen) { if (gen !== LIVE.gen || LIVE.trades.length || !LIVE.candles.length || srcOf(state.symbol) !== 'gmo') return; const b = quoteBars(state.symbol).at(-1); if (b) { pushTrade({ t: b.t + 1000, p: b.c, q: 1, side: 'unknown' }); liveRecompute(true) } }
  const daily = k => { const t = TK[k]; if (t?.open > 0 && t.high > 0) LIVE.day = { open: t.open, high: t.high, low: t.low, volume: t.vol || 0 } };
  const running = () => { if (LIVE.status === 'connecting' && LIVE.trades.length && LIVE.readyBook) { LIVE.retry = 0; setLiveStatus('live', 'リアルタイム受信中') } };
  const lag = t => { const d = Date.now() - t; if (d < 60000) LIVE.latency = Number.isFinite(LIVE.latency) ? LIVE.latency * .9 + d * .1 : d };
  function open(gen, url, hello, onmessage) {
    let ws; try { ws = new WebSocket(url) } catch { LIVE.fatal = true; lostConnection(gen, 'WebSocketを開けませんでした'); return } LIVE.socket = ws; LIVE.openAt = Date.now(); const mine = () => gen === LIVE.gen && LIVE.socket === ws, send = m => { if (mine() && ws.readyState === 1) ws.send(JSON.stringify(m)) }, name = SRC[srcOf(state.symbol)].name;
    ws.onopen = () => { if (!mine()) return; LIVE.lastMessage = Date.now(); setLiveStatus('connecting', '最初のデータを待機中'); if (LIVE.resume) { LIVE.candleStore.clear(); LIVE.candleEnd.clear() } daily(state.symbol); loadCoinbaseCandles(gen); loadTpoCandles(gen); hello(send, mine) };
    ws.onmessage = e => { if (!mine()) return; let m; try { m = JSON.parse(e.data) } catch { return } LIVE.lastMessage = Date.now(); onmessage(m, mine) }; ws.onclose = () => { if (mine()) lostConnection(gen, name + 'との接続が切れました') };
  }
  const connect = {
    hl(gen) {
      const coin = symbols[state.symbol].product, skip = LIVE.resume ? LIVE.lastEvent : 0; let first = true, turn = 0;
      /* Quick updates carry five levels; they replace the near part of the twenty-level picture. */
      const side = (map, rows, dir) => { const a = rows.map(r => [+r.px, +r.sz]); if (a.length !== 5) map.clear(); else for (const p of map.keys()) if ((p - a[4][0]) * dir >= 0) map.delete(p); for (const [p, q] of a) updatePriceBook(map, p, q) };
      const bookIn = d => { if (d?.coin !== coin || !d.levels) return; side(LIVE.bids, d.levels[0], 1); side(LIVE.asks, d.levels[1], -1); LIVE.readyBook = true; LIVE.bookRev++; running(); recordSnapshot() };
      open(gen, 'wss://api.hyperliquid.xyz/ws', (send, mine) => {
        for (const s of [{ type: 'trades' }, { type: 'l2Book', fast: true }, { type: 'activeAssetCtx' }]) send({ method: 'subscribe', subscription: { ...s, coin } });
        const poll = async () => { if (!mine()) return; if (turn % 30 === 29) send({ method: 'ping' }); const wide = turn++ % 2 === 0; if (!document.hidden || turn % 10 < 2) { const d = await post({ type: 'l2Book', coin, ...(wide ? { nSigFigs: 4 } : {}) }); if (!mine()) return; if (wide && d?.levels) { const mid = +d.levels[0][0]?.px || +d.levels[1][0]?.px; if (mid > 0) LIVE.wide = { step: 10 ** (Math.floor(Math.log10(mid)) - 3), bids: d.levels[0].map(r => [+r.px, +r.sz]), asks: d.levels[1].map(r => [+r.px, +r.sz]) } } else if (d) bookIn(d) } setTimeout(poll, 1000) }; poll();
      }, m => {
        if (m.channel === 'trades') { let a = m.data.filter(t => t.coin === coin).map(t => ({ id: +t.tid, t: +t.time, p: +t.px, q: +t.sz, side: t.side === 'B' ? 'buy' : 'sell' })).sort((x, y) => x.t - y.t); if (first) { first = false; a = skip ? a.filter(t => t.t > skip) : a.slice(-1) } else if (a.length) lag(a.at(-1).t); a.forEach(pushTrade); running() }
        else if (m.channel === 'l2Book') bookIn(m.data); else if (m.channel === 'activeAssetCtx' && m.data?.coin === coin) { ctx(m.data); daily(state.symbol) } else if (m.channel === 'error') setLiveStatus('connecting', String(m.data || '取引所からエラーが返りました'));
      });
    },
    kr(gen) {
      const sym = symbols[state.symbol].product, pair = sym.replace('/', ''), stop = LIVE.resume ? LIVE.idMax : -1, row = r => pushTrade({ id: +r[6], t: r[2] * 1000, p: +r[0], q: +r[1], side: r[3] === 'b' ? 'buy' : 'sell' });
      /* Latest thousand trades, then earlier pages joined without holes. */
      const back = async () => { let a = await kraken('Trades?pair=' + pair + '&count=1000'); if (gen !== LIVE.gen || !a?.length) return; a.forEach(row); for (let n = 0; n < 4 && LIVE.idMin > stop + 1; n++) { const span = a.at(-1)[2] - a[0][2], top = a[0][6]; let since = a[0][2] - Math.max(60, span * .8), got = [], tries = 0; if (a[0][2] < Date.now() / 1000 - 21600) return; do { const b = await kraken('Trades?pair=' + pair + '&count=1000&since=' + since.toFixed(6)); if (gen !== LIVE.gen || !b?.length) return; got = got.concat(b); since = b.at(-1)[2] } while (got.at(-1)[6] < top - 1 && ++tries < 3); if (got.at(-1)[6] < top - 1) return; a = got.filter(r => r[6] < top); if (!a.length) return; a.forEach(row) } };
      open(gen, 'wss://ws.kraken.com/v2', send => { for (const params of [{ channel: 'trade', symbol: [sym], snapshot: true }, { channel: 'book', symbol: [sym], depth: 1000 }]) send({ method: 'subscribe', params }); back() }, m => {
        if (m.channel === 'trade') { for (const t of m.data) pushTrade({ id: +t.trade_id, t: Date.parse(t.timestamp), p: +t.price, q: +t.qty, side: t.side }); if (m.type === 'update') lag(Date.parse(m.data.at(-1).timestamp)); running() }
        else if (m.channel === 'book') { const d = m.data[0]; if (m.type === 'snapshot') bookSnapshot(d.bids.map(r => [r.price, r.qty]), d.asks.map(r => [r.price, r.qty])); else { for (const r of d.bids) updatePriceBook(LIVE.bids, r.price, r.qty); for (const r of d.asks) updatePriceBook(LIVE.asks, r.price, r.qty); if (LIVE.bids.size > 1400 || LIVE.asks.size > 1400) crop(); LIVE.bookRev++ } daily(state.symbol); running(); recordSnapshot() }
        else if (m.success === false) setLiveStatus('connecting', String(m.error || '取引所からエラーが返りました'));
      });
    },
    gmo(gen) {
      const sym = symbols[state.symbol].product, k = state.symbol; open(gen, 'wss://forex-api.coin.z.com/ws/public/v1', send => { send({ command: 'subscribe', channel: 'ticker', symbol: sym }); seed(gen) }, m => {
        if (m.error) { setLiveStatus('connecting', '配信元が混み合っています'); return } if (m.symbol !== sym) return; const bid = +m.bid, ask = +m.ask, t = Date.parse(m.timestamp), closed = m.status !== 'OPEN'; if (!(bid > 0)) return; LIVE.spread = ask - bid; LIVE.closed = closed;
        if (closed) { LIVE.quotes[k] = { p: bid, t, contract: sym }; seed(gen); if (LIVE.status !== 'closed') setLiveStatus('closed', '取引時間外です。再開すると自動で動き出します（最後のレート ' + bid + '）'); if (!LIVE.trades.length) renderEmpty(); return }
        lag(t); if (LIVE.trades.at(-1)?.p !== bid) pushTrade({ t, p: bid, q: 1, side: 'unknown' }); if (LIVE.status !== 'live') { LIVE.retry = 0; setLiveStatus('live', 'リアルタイム受信中') }
      });
    }
  };
  /* Kraken sends changes only for the nearest 1000 levels, so farther rows would go stale. */
  function crop() { for (const [map, dir] of [[LIVE.bids, -1], [LIVE.asks, 1]]) for (const p of [...map.keys()].sort((a, b) => (a - b) * dir).slice(1000)) map.delete(p) }

  /* ---------- prices of every listed symbol ---------- */
  const tick = (k, p, o) => { if (!k || !(p > 0)) return; const t = TK[k] = Object.assign(TK[k] || {}, { p, t: Date.now() }, o), cur = LIVE.quotes[k]; if (k !== state.symbol || !cur) LIVE.quotes[k] = { p, t: t.t, contract: symbols[k].product } };
  function ctx(d) { const k = by('hl', d.coin), c = d.ctx, t = TK[k], day = (t?.bars || []).filter(b => b.t > Date.now() - 864e5), p = +c.midPx || +c.markPx; tick(k, p, { open: +c.prevDayPx || undefined, vol: +c.dayBaseVlm || 0, oi: +c.openInterest, funding: +c.funding, oracle: +c.oraclePx, ...(day.length ? { high: Math.max(p, ...day.map(b => b.h)), low: Math.min(p, ...day.map(b => b.l)) } : {}) }) }
  const wires = {
    hl: ['wss://api.hyperliquid.xyz/ws', ks => ks.map(k => ({ method: 'subscribe', subscription: { type: 'activeAssetCtx', coin: symbols[k].product } })), 60, m => m.channel === 'activeAssetCtx' && ctx(m.data), { method: 'ping' }],
    kr: ['wss://ws.kraken.com/v2', ks => [{ method: 'subscribe', params: { channel: 'ticker', symbol: ks.map(k => symbols[k].product) } }], 0, m => { if (m.channel === 'ticker') for (const d of m.data) tick(by('kr', d.symbol), d.last, { open: d.last - d.change, high: d.high, low: d.low, vol: d.volume }) }],
    gmo: ['wss://forex-api.coin.z.com/ws/public/v1', ks => ks.map(k => ({ command: 'subscribe', channel: 'ticker', symbol: symbols[k].product })), 1200, m => { const k = by('gmo', m.symbol), p = +m.bid; if (!k || !(p > 0)) return; const t = TK[k]; tick(k, p, { open: t?.open, closed: m.status !== 'OPEN' }); if (m.status === 'OPEN') quote(k, p, Date.parse(m.timestamp)) }]
  }, socks = {};
  /* Only sources whose prices are on screen stay connected. GMO also stays on while its market is open, to keep saving bars. */
  const listed = () => state.view === 'markets' || (state.view === 'terminal' && ['watch', 'all'].includes(document.querySelector('.side')?.dataset.sideView)) || !!document.querySelector('#symbolDialog[open]');
  const wanted = src => state.liveActive && AF_CONFIG.network && (src === 'gmo' ? listed() || !Object.keys(symbols).some(k => symbols[k].src === 'gmo' && TK[k]?.closed) || catOf(state.symbol) === 'fx' : Object.keys(symbols).some(k => symbols[k].src === src && (catOf(k) === catOf(state.symbol) || (listed() && inCat(k)))));
  function tune() { for (const src in wires) { const s = socks[src]; if (wanted(src)) { if (s) s.idle = 0; wire(src) } else if (s?.ws && ++s.idle > 20) { const ws = s.ws; s.ws = null; s.idle = 0; clearTimeout(s.timer); try { ws.close() } catch { } } } if (listed()) lists() }
  function wire(src) {
    const s = socks[src] || (socks[src] = { retry: 0, idle: 0 }); if (!wanted(src) || s.waiting > Date.now() || !state.liveActive || !AF_CONFIG.network || (s.ws && s.ws.readyState < 2)) return; clearTimeout(s.timer); const [url, hello, gap, take, ping] = wires[src], ks = Object.keys(symbols).filter(k => symbols[k].src === src); let ws; try { ws = new WebSocket(url) } catch { return } s.ws = ws; s.seen = Date.now();
    ws.onopen = () => hello(ks).forEach((m, i) => setTimeout(() => ws.readyState === 1 && ws.send(JSON.stringify(m)), i * gap)); ws.onmessage = e => { s.seen = Date.now(); s.retry = 0; try { take(JSON.parse(e.data)) } catch { } }; ws.onclose = () => { if (s.ws !== ws) return; s.ws = null; const wait = Math.min(60, 2 ** s.retry++) * 1000; s.waiting = Date.now() + wait - 50; if (state.liveActive) s.timer = setTimeout(wire, wait, src) }; s.ping = ping;
  }
  setInterval(() => { for (const src in socks) { const s = socks[src]; if (!s.ws) continue; if (Date.now() - s.seen > 40000) { const ws = s.ws; s.ws = null; try { ws.close() } catch { } wire(src) } else if (s.ping && s.ws.readyState === 1) s.ws.send(JSON.stringify(s.ping)) } }, 25000);
  /* A day of five-minute bars for the small list charts, fetched only while a list is on screen. */
  let listing = false; const listAt = {};
  async function lists() { if (listing) return; listing = true; try { await bars5m() } finally { listing = false } }
  async function bars5m() { for (const k of Object.keys(symbols)) { const src = srcOf(k); if (!FEEDS.connect[src] || !inCat(k) || Date.now() - (listAt[k] || 0) < 300000) continue; if (!listed() || LIVE.candleLoading) return; listAt[k] = Date.now(); const r = await candles(k, 300, Date.now() - 90000000, Date.now(), true); if (!state.liveActive) return; if (r?.length) { const t = TK[k] || (TK[k] = {}); t.bars = r; if (src === 'gmo') { const a = r.filter(b => b.t > Date.now() - 864e5); t.high = Math.max(...a.map(b => b.h)); t.low = Math.min(...a.map(b => b.l)); if (r[0].t <= Date.now() - 82800000 && a.length) t.open = a[0].o } } if (src === 'hl') await sleep(200) } }
  setInterval(() => { if (state.liveActive && !document.hidden) tune() }, 1000);
  return { connect, candles, load, lists, wire: tune, quoteBars, _quote: quote };
})();

/* What a source cannot supply is shown as missing, never as zero. */
{
  /* Quote-only pairs start with few bars: say so, and point to the contract that has history. */
  const note = () => { const n = $('quoteNote'), few = quoteOnly() && state.rows.length < 60; n.hidden = !few; if (few) { put2(n.firstElementChild, '過去の足は配信されていません。このサイトを開いている間の足が端末に貯まります（今 ' + state.rows.length + '本）'); n.lastElementChild.hidden = state.symbol !== 'USDJPY' } }, put2 = (e, t) => { if (e.textContent !== t) e.textContent = t };
  $('quoteNote').lastElementChild.onclick = () => startLive('JPYF'); const empty = renderEmpty; renderEmpty = function () { empty(); note(); $('perpMetric').hidden = true };
  const base = render; render = function () {
    base(); note(); const p = state.liveActive && srcOf(state.symbol) === 'hl' ? TK[state.symbol] : null, box = $('perpMetric'); box.hidden = !p?.oi;
    if (p?.oi) { const usd = p.oi * p.p; put('perpInfo', (p.funding * 100).toFixed(4) + '% / $' + (usd >= 1e9 ? fmt(usd / 1e9, 2) + 'B' : fmt(usd / 1e6, 1) + 'M')); box.title = '資金調達率（1時間ごと）と建玉の総額' }
    if (!quoteOnly() || !state.stats) return; for (const id of ['sessionDelta', 'barDelta', 'cvdValue', 'ratio']) { put(id, '—'); $(id).classList.remove('positive', 'negative') } put('volume', fmt(state.stats.volume ?? state.stats.vol ?? state.trades.length) + ' 回'); put('auctionDesc', 'レートのみの銘柄です。出来高＝レートが動いた回数、買い・売りの内訳と板は公開されていません');
  };
}
