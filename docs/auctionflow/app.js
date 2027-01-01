'use strict';
/* AuctionFlow core: state, aggregation, viewport and the main chart.
   Script order: config.js → app.js → live.js → terminal.js → desk.js → pro.js */
const $ = id => document.getElementById(id);
const C = { bg: '#090909', grid: '#303030', text: '#d2d2d2', green: '#00d492', red: '#ff4a5f', gold: '#ffc64d', blue: '#5b9dff', white: '#f1f1f1' };
const MONO = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace';
const symbols = {
  NQ: { name: 'NASDAQ100先物', base: 28125, tick: .25, vol: 2.3, seed: 10 },
  ES: { name: 'S&P500先物', base: 7405, tick: .25, vol: .65, seed: 20 },
  GC: { name: '金先物', base: 3646, tick: .1, vol: .5, seed: 30 },
  BTC: { name: 'ビットコイン / 米ドル', short: 'ビットコイン', base: 44730, tick: 1, vol: 8, seed: 40, product: 'BTC-USD', live: .01 },
  ETH: { name: 'イーサリアム / 米ドル', short: 'イーサリアム', base: 1573, tick: .1, vol: .45, seed: 60, product: 'ETH-USD', live: .01 },
  SOL: { name: 'ソラナ / 米ドル', short: 'ソラナ', base: 60.95, tick: .01, vol: .022, seed: 70, product: 'SOL-USD', live: .01 },
  XRP: { name: 'XRP / 米ドル', short: 'XRP', base: .8113, tick: .0001, vol: .0003, seed: 80, product: 'XRP-USD', live: .0001 },
  PAXG: { name: '金トークン PAXG / 米ドル', short: '金トークン', base: 3612, tick: .1, vol: .5, seed: 90, product: 'PAXG-USD', live: .01 },
  CL: { name: 'WTI原油先物', base: 82.45, tick: .01, vol: .035, seed: 50 },
  US100: { name: 'NASDAQ100 無期限先物', short: 'NASDAQ100', base: 27227, tick: 1, vol: 7, seed: 110, product: 'xyz:XYZ100', live: 1, src: 'hl', cat: 'fut' },
  US500: { name: 'S&P500 無期限先物', short: 'S&P500', base: 7253, tick: 0.1, vol: 1.2, seed: 111, product: 'xyz:SP500', live: 0.1, src: 'hl', cat: 'fut' },
  GOLD: { name: '金 無期限先物', short: '金', base: 3580.9, tick: 0.1, vol: 0.5, seed: 112, product: 'xyz:GOLD', live: 0.1, src: 'hl', cat: 'fut' },
  SILVER: { name: '銀 無期限先物', short: '銀', base: 42.29, tick: 0.001, vol: 0.012, seed: 113, product: 'xyz:SILVER', live: 0.001, src: 'hl', cat: 'fut' },
  WTI: { name: 'WTI原油 無期限先物', short: 'WTI原油', base: 80.687, tick: 0.001, vol: 0.018, seed: 114, product: 'xyz:CL', live: 0.001, src: 'hl', cat: 'fut' },
  BRENT: { name: 'ブレント原油 無期限先物', short: 'ブレント原油', base: 90.08, tick: 0.001, vol: 0.02, seed: 115, product: 'xyz:BRENTOIL', live: 0.001, src: 'hl', cat: 'fut' },
  NATGAS: { name: '天然ガス 無期限先物', short: '天然ガス', base: 2.6734, tick: 0.0001, vol: 0.0012, seed: 116, product: 'xyz:NATGAS', live: 0.0001, src: 'hl', cat: 'fut' },
  COPPER: { name: '銅 無期限先物', short: '銅', base: 6.0285, tick: 0.0001, vol: 0.0015, seed: 117, product: 'xyz:COPPER', live: 0.0001, src: 'hl', cat: 'fut' },
  BTCF: { name: 'ビットコイン 無期限先物', short: 'ビットコイン', base: 49345, tick: 1, vol: 9, seed: 118, product: 'BTC', live: 1, src: 'hl', cat: 'fut', label: 'BTC先物' },
  ETHF: { name: 'イーサリアム 無期限先物', short: 'イーサリアム', base: 1600.5, tick: 0.1, vol: 0.45, seed: 119, product: 'ETH', live: 0.1, src: 'hl', cat: 'fut', label: 'ETH先物' },
  JPYF: { name: 'ドル円 無期限先物', short: 'ドル円先物', base: 163.13, tick: 0.01, vol: 0.02, seed: 120, product: 'xyz:JPY', live: 0.01, src: 'hl', cat: 'fut', label: 'ドル円先物' },
  USDJPY: { name: '米ドル / 円', short: 'ドル円', base: 162.9, tick: 0.001, vol: 0.009, seed: 130, product: 'USD_JPY', live: 0.001, src: 'gmo', cat: 'fx', label: 'USD/JPY' },
  EURJPY: { name: 'ユーロ / 円', short: 'ユーロ円', base: 171.7, tick: 0.001, vol: 0.01, seed: 131, product: 'EUR_JPY', live: 0.001, src: 'gmo', cat: 'fx', label: 'EUR/JPY' },
  GBPJPY: { name: 'ポンド / 円', short: 'ポンド円', base: 206.3, tick: 0.001, vol: 0.014, seed: 132, product: 'GBP_JPY', live: 0.001, src: 'gmo', cat: 'fx', label: 'GBP/JPY' },
  AUDJPY: { name: '豪ドル / 円', short: '豪ドル円', base: 105.4, tick: 0.001, vol: 0.007, seed: 133, product: 'AUD_JPY', live: 0.001, src: 'gmo', cat: 'fx', label: 'AUD/JPY' },
  EURUSD: { name: 'ユーロ / 米ドル', short: 'ユーロドル', base: 1.05276, tick: 1e-05, vol: 6e-05, seed: 140, product: 'EUR/USD', live: 1e-05, src: 'kr', cat: 'fx', label: 'EUR/USD' },
  GBPUSD: { name: 'ポンド / 米ドル', short: 'ポンドドル', base: 1.26798, tick: 1e-05, vol: 7e-05, seed: 141, product: 'GBP/USD', live: 1e-05, src: 'kr', cat: 'fx', label: 'GBP/USD' },
  AUDUSD: { name: '豪ドル / 米ドル', short: '豪ドル米ドル', base: 0.64689, tick: 1e-05, vol: 4e-05, seed: 142, product: 'AUD/USD', live: 1e-05, src: 'kr', cat: 'fx', label: 'AUD/USD' },
  USDCAD: { name: '米ドル / カナダドル', short: 'ドルカナダ', base: 1.44593, tick: 1e-05, vol: 7e-05, seed: 143, product: 'USD/CAD', live: 1e-05, src: 'kr', cat: 'fx', label: 'USD/CAD' },
  USDCHF: { name: '米ドル / スイスフラン', short: 'ドルスイス', base: 0.87429, tick: 1e-05, vol: 5e-05, seed: 144, product: 'USD/CHF', live: 1e-05, src: 'kr', cat: 'fx', label: 'USD/CHF' },
  EURGBP: { name: 'ユーロ / ポンド', short: 'ユーロポンド', base: 0.83028, tick: 1e-05, vol: 4e-05, seed: 145, product: 'EUR/GBP', live: 1e-05, src: 'kr', cat: 'fx', label: 'EUR/GBP' }
};
const state = {
  symbol: 'NQ', tf: 1, mode: 'candle', profile: 'volume', heat: '2d', view: 'terminal', cursor: 75,
  zoom: 60, offset: 0, va: 70, imbalance: 3, imbalanceMode: 'diagonal', fpStyle: 'bidask',
  imported: false, playing: false, hover: null, rows: [], data: [], stats: null, book: [], px: new Map(),
  profileStep: 1, domStep: null, rev: 0, tapeMin: 0, tapeMerge: true
};
let tickTimer, chartInfo, drag, dataCache = {};

/* ---------- storage / dialogs ---------- */
const store = {
  get(key, fallback = null) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v) } catch { return fallback } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false } }
};
{ const s = store.get('auctionflow.settings.v1'); if (s) { if (s.va >= 50 && s.va <= 95) state.va = s.va; if (s.imbalance >= 1.5 && s.imbalance <= 10) state.imbalance = s.imbalance; if (['diagonal', 'horizontal'].includes(s.imbalanceMode)) state.imbalanceMode = s.imbalanceMode; if (['bidask', 'delta', 'volume'].includes(s.fpStyle)) state.fpStyle = s.fpStyle } }
function saveSettings() { store.set('auctionflow.settings.v1', { va: state.va, imbalance: state.imbalance, imbalanceMode: state.imbalanceMode, fpStyle: state.fpStyle }) }
/* In-page confirmation: works in embedded frames where window.confirm is blocked. */
function askConfirm(message, okLabel = '削除する') {
  return new Promise(resolve => {
    const d = $('confirmDialog'); $('confirmText').textContent = message; $('confirmOk').textContent = okLabel; $('confirmCancel').hidden = false;
    $('confirmOk').onclick = () => d.close('ok'); $('confirmCancel').onclick = () => d.close('');
    d.returnValue = ''; d.onclose = () => resolve(d.returnValue === 'ok'); d.showModal();
  });
}
function notice(text, kind = '') { const box = $('toasts'), n = document.createElement('div'); n.className = 'toast ' + kind; n.textContent = text; box.append(n); while (box.children.length > 4) box.firstChild.remove(); setTimeout(() => n.remove(), 6000) }

/* ---------- formatting ---------- */
const fmtCache = new Map();
function nf(min, max) { const k = min * 20 + max; let f = fmtCache.get(k); if (!f) fmtCache.set(k, f = new Intl.NumberFormat('en-US', { minimumFractionDigits: min, maximumFractionDigits: max })); return f }
const fmt = (n, p = 0) => Number.isFinite(n) ? nf(p, p).format(n) : '—';
/* isCoin = any public source that needs no contract (Coinbase, Hyperliquid, Kraken, GMO). See feeds.js. */
const isCoin = k => !!symbols[k]?.product;
const liveCoin = () => state.liveActive && isCoin(state.symbol);
const decimals = tick => tick >= 1 ? 0 : tick >= .1 ? 1 : tick >= .01 ? 2 : tick >= .001 ? 3 : tick >= .0001 ? 4 : 5;
const stepText = v => v < .000095 || (v < .001 && Math.abs(v * 1e4 - Math.round(v * 1e4)) > .01) ? v.toFixed(5) : String(+v.toFixed(4));
const symbolDigits = (k, live) => k === 'NQ' || k === 'ES' ? 2 : decimals(live && symbols[k].live || symbols[k].tick);
const digits = () => state.imported ? state.importDigits : symbolDigits(state.symbol, state.liveActive);
const qtyDigits = n => { const a = Math.abs(n); return a >= 1000 ? 0 : a >= 100 ? 1 : a >= 10 ? 2 : a >= .1 ? 3 : 5 };
const formatQty = n => { if (!Number.isFinite(n)) return '—'; if (liveCoin()) return nf(0, qtyDigits(n)).format(n); return nf(0, state.imported ? 4 : 0).format(n) };
const footprintQty = n => { if (!Number.isFinite(n)) return '—'; if (liveCoin()) { const a = Math.abs(n); if (a > 0 && a < .001) return '<.001'; if (a >= 1e4) return nf(0, 1).format(n / 1e3) + 'K'; return nf(0, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3).format(n) } const a = Math.abs(n); if (a >= 1e6) return nf(0, 1).format(n / 1e6) + 'M'; if (a >= 1e4) return nf(0, 1).format(n / 1e3) + 'K'; return nf(0, state.imported ? 3 : 0).format(n) };
const price = n => fmt(n, digits());
const signed = n => (n > 0 ? '+' : '') + formatQty(n);
const jstHM = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const jstHMS = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
const jstMD = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', month: '2-digit', day: '2-digit' });
const utcYM = new Intl.DateTimeFormat('ja-JP', { timeZone: 'UTC', year: 'numeric', month: '2-digit' });
const utcYMD = new Intl.DateTimeFormat('ja-JP', { timeZone: 'UTC', year: '2-digit', month: '2-digit', day: '2-digit' });
const tim = (n, sec = false) => (sec ? jstHMS : jstHM).format(n);
function chartTime(t) { if (state.tf === 43200) return utcYM.format(t); if (state.tf >= 1440) return utcYMD.format(t); if (state.tf >= 60) return jstMD.format(t) + ' ' + tim(t); return tim(t) }

/* ---------- deterministic demo market ---------- */
function seed(n) { return () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296 } }
function hash(a, b) { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
function generate(sym) {
  if (dataCache[sym]) return dataCache[sym];
  const s = symbols[sym], r = seed(s.seed); let p = s.base, raw = p; const data = [], start = Date.parse(sym === 'ES' ? '2026-12-22T23:15:00+09:00' : '2026-12-22T20:30:00+09:00');
  for (let i = 0; i < 145; i++) { const drift = i < 28 ? .18 : i < 51 ? .9 : i < 77 ? -.12 : i < 92 ? -1.2 : i < 112 ? .48 : -.05; const trend = drift * s.vol; for (let j = 0; j < 90; j++) { const side = r() < .5 + drift * .105 ? 'buy' : 'sell', q = 1 + Math.floor(r() ** 2 * 19) + (r() > .99 ? 40 : 0); raw += ((r() - .5) * .30 + (side === 'buy' ? .055 : -.055)) * s.vol + trend / 90; p = Math.round(raw / s.tick) * s.tick; if (!s.product || sym === 'BTC') raw = p; data.push({ t: start + i * 60000 + j * 650, p, q, side }) } }
  return dataCache[sym] = data;
}
/* Simulated resting size at a price: persistent in time, so walls behave like walls. Demo only. */
function demoDepth(k, t) { const phase = hash(k, 7) * 45000, slot = Math.floor((t + phase) / 45000); return Math.round(4 + hash(k, slot) ** 3 * 120 + (hash(k, 91) > .86 ? 130 * (.55 + .45 * hash(k, slot + 5)) : 0)) }
function book(last, t) { const s = tickSize(), out = [], c = Math.round(last / s); for (let i = 15; i >= -15; i--) { if (!i) continue; const v = demoDepth(c + i, t); out.push({ p: (c + i) * s, b: i < 0 ? v : 0, a: i > 0 ? v : 0 }) } return out }

/* ---------- aggregation ---------- */
function data() { return state.imported ? state.data : generate(state.symbol) }
function tickSize() { return liveCoin() ? symbols[state.symbol].live : state.imported ? state.importTick : symbols[state.symbol].tick }
/* Round, tradeable price steps: 1-2-5 (or 1-2-4-10 for quarter ticks), never below one tick. */
function niceStep(raw, tick = tickSize()) { let m = Math.max(1, raw / tick), pow = 10 ** Math.floor(Math.log10(m) + 1e-9); const quarter = Math.abs(tick * 4 - Math.round(tick * 4)) < 1e-9 && tick % 1 !== 0; for (const s of quarter ? [1, 2, 4, 10] : [1, 2, 5, 10]) if (s * pow >= m - 1e-9) return s * pow * tick; return 10 * pow * tick }
/* First index with t >= time in a time-sorted array. */
function contrastText(hex){const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);return .299*r+.587*g+.114*b>157?'#182130':'#f4f7fc'}
function lowerBound(a, time) { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m].t < time) lo = m + 1; else hi = m } return lo }
function bucketTime(t, tf) { const d = new Date(t); if (tf === 43200) return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); if (tf === 10080) { const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); return day - ((d.getUTCDay() + 6) % 7) * 86400000 } return Math.floor(t / (60000 * tf)) * (60000 * tf) }
function newBar(time, p) { return { t: time, o: p, h: p, l: p, c: p, buy: 0, sell: 0, unknown: 0, tot: 0, delta: 0, cvd: 0, dHi: 0, dLo: 0, pv: 0, pv2: 0, trades: [] } }
function addToBar(b, t) { if (t.p > b.h) b.h = t.p; if (t.p < b.l) b.l = t.p; b.c = t.p; b[t.side] += t.q; b.tot += t.q; b.delta = b.buy - b.sell; if (b.delta > b.dHi) b.dHi = b.delta; if (b.delta < b.dLo) b.dLo = b.delta; b.pv += t.p * t.q; b.pv2 += t.p * t.p * t.q; b.trades.push(t) }
function group(trades, tf) { const out = []; let b; for (const t of trades) { const time = bucketTime(t.t, tf); if (!b || b.t !== time) out.push(b = newBar(time, t.p)); addToBar(b, t) } let cvd = 0; for (const a of out) { cvd += a.delta; a.cvd = cvd } return out }
function addToProfile(m, t, step) { const k = Math.round(t.p / step); let a = m.get(k); if (!a) m.set(k, a = { k, p: k * step, buy: 0, sell: 0, unknown: 0, tpo: new Set(), vol: 0 }); a[t.side] += t.q; a.tpo.add(Math.floor(t.t / 1800000)); a.vol += t.q }
/* Value area, standard two-row method: from the POC, add the heavier of the next two rows above or below until the share is reached. */
function valueArea(rows, share) { if (!rows.length) return { poc: -1, lo: -1, hi: -1 }; let total = 0, top = 0; for (const r of rows) { total += r.v; if (r.v > top) top = r.v } const mid = (rows.length - 1) / 2; let i = -1; for (let j = 0; j < rows.length; j++)if (rows[j].v === top && (i < 0 || Math.abs(j - mid) < Math.abs(i - mid))) i = j; let lo = i, hi = i, sum = rows[i].v; const at = j => rows[j]?.v || 0; while (sum < total * share && (lo > 0 || hi < rows.length - 1)) { const up = at(hi + 1) + at(hi + 2), down = at(lo - 1) + at(lo - 2); if (lo === 0 || (hi < rows.length - 1 && up >= down)) { sum += up; hi = Math.min(rows.length - 1, hi + 2) } else { sum += down; lo = Math.max(0, lo - 2) } } return { poc: i, lo, hi } }
function finishProfile(m, type) { const rows = [...m.values()].sort((a, b) => a.k - b.k); if (!rows.length) return { rows, poc: NaN, vah: NaN, val: NaN }; for (const r of rows) r.v = type === 'tpo' ? r.tpo.size : r.vol; const v = valueArea(rows, state.va / 100); return { rows, poc: rows[v.poc].p, vah: rows[v.hi].p, val: rows[v.lo].p, max: rows[v.poc].v } }
function profile(trades, step, type) { const m = new Map; for (const t of trades) addToProfile(m, t, step); return finishProfile(m, type) }
function addToPx(m, t, tick) { const k = Math.round(t.p / tick); let a = m.get(k); if (!a) m.set(k, a = { tot: 0, delta: 0 }); a.tot += t.q; a.delta += t.side === 'buy' ? t.q : t.side === 'sell' ? -t.q : 0 }
function statsFrom(p, sum) { const volume = sum.buy + sum.sell + sum.unknown, vwap = sum.pv / volume; return { ...p, ...sum, volume, delta: sum.buy - sum.sell, vwap, sigma: Math.sqrt(Math.max(0, sum.pv2 / volume - vwap * vwap)) } }
function recompute() {
  const all = data(), start = all[0].t, end = all.at(-1).t, cut = start + (end - start) * state.cursor / 100;
  const n = Math.max(1, lowerBound(all, cut + .001)), t = n === all.length ? all : all.slice(0, n), tick = tickSize();
  state.trades = t; state.rows = group(t, state.tf); state.rev++; state.px = new Map();
  const sum = { buy: 0, sell: 0, unknown: 0, pv: 0, pv2: 0, hi: -Infinity, lo: Infinity, last: t.at(-1).p, first: t[0].p, cut: t.at(-1).t };
  for (const x of t) { sum[x.side] += x.q; sum.pv += x.p * x.q; sum.pv2 += x.p * x.p * x.q; if (x.p > sum.hi) sum.hi = x.p; if (x.p < sum.lo) sum.lo = x.p; addToPx(state.px, x, tick) }
  const step = state.imported ? niceStep((sum.hi - sum.lo) / 160, tick) : tick; state.profileStep = step;
  state.stats = statsFrom(profile(t, step, state.profile), sum); state.book = state.imported ? [] : book(state.stats.last, state.stats.cut); render();
}
/* Session change: exchange 24h open when the feed supplies it, otherwise from the first received trade. */
function changeInfo() { const s = state.stats; if (!s) return null; const o = liveCoin() && LIVE.day?.open; return o ? { pct: (s.last / o - 1) * 100, label: '24h' } : { pct: (s.last / s.first - 1) * 100, label: '期間' } }

/* ---------- header, tables ---------- */
function put(id, str, sign) { const e = $(id); if (e.textContent !== str) e.textContent = str; if (sign !== undefined) { e.classList.toggle('positive', sign > 0); e.classList.toggle('negative', sign < 0) } }
function setOHLC(a) { const ch = a.c - a.o; $('ohlc').innerHTML = [['始', a.o], ['高', a.h], ['安', a.l], ['終', a.c]].map(([k, v]) => '<span>' + k + ' <b>' + price(v) + '</b></span>').join('') + '<span class="' + (ch >= 0 ? 'positive' : 'negative') + '">' + (ch > 0 ? '+' : '') + price(ch) + '</span>' }
function render() {
  const s = state.stats, l = state.rows.at(-1), ch = changeInfo();
  $('csvOption').hidden = !state.imported; $('symbol').value = state.imported ? 'CSV' : state.symbol;
  put('marketname', state.imported ? 'CSV 約定履歴' : symbols[state.symbol].name); put('sessionLabel', state.imported ? '取込データ' : 'デモデータ');
  put('last', price(s.last)); put('change', (ch.pct >= 0 ? '+' : '') + ch.pct.toFixed(2) + '% ' + ch.label, ch.pct);
  put('sessionDelta', signed(s.delta), s.delta); put('volume', formatQty(s.volume)); put('vaRange', price(s.val) + ' – ' + price(s.vah));
  $('split').firstElementChild.style.width = s.buy / s.volume * 100 + '%';
  put('ratio', (s.buy / s.volume * 100).toFixed(1) + '% / ' + (s.sell / s.volume * 100).toFixed(1) + '%' + (s.unknown > 0 ? ' · 不明 ' + (s.unknown / s.volume * 100).toFixed(1) + '%' : ''));
  put('vah', price(s.vah)); put('poc', price(s.poc)); put('val', price(s.val)); put('vwap', price(s.vwap)); put('range', price(s.hi) + ' / ' + price(s.lo));
  const where = s.last > s.vah ? '上方' : s.last < s.val ? '下方' : '内'; put('auctionState', 'VA' + where); put('auctionDesc', '現在価格はバリューエリア' + where);
  if (!state.hover) { put('barDelta', signed(l.delta), l.delta); put('cvdValue', signed(l.cvd), l.cvd); setOHLC(l) }
  put('replayTime', tim(s.cut, true) + ' JST'); $('replaySlider').value = state.cursor;
  put('dataNotice', state.imported ? 'ブラウザ内のCSVデータ · 板データなし' : 'シミュレーション専用 · リアルタイムの取引所データではありません');
  renderBook(); renderTape(); drawAll();
}
let renderBook = () => { }; // terminal.js
/* Executions sharing one timestamp and side belong to one aggressive order that swept several resting orders. */
function tapeRows(limit) { const t = state.trades || [], out = []; let cur = null; for (let i = t.length - 1, n = 0; i >= 0 && n < 30000; i--, n++) { const x = t[i]; if (cur && state.tapeMerge && cur.t === x.t && cur.side === x.side) { cur.q += x.q; cur.pq += x.p * x.q; cur.from = x.p; cur.n++; continue } if (cur && cur.q >= state.tapeMin) { out.push(cur); if (out.length >= limit) return out } cur = { t: x.t, side: x.side, q: x.q, pq: x.p * x.q, p: x.p, from: x.p, n: 1 } } if (cur && cur.q >= state.tapeMin && out.length < limit) out.push(cur); return out }
let bigCache = { at: 0, key: '', v: Infinity };
function bigThreshold() { const manual = state.bigSize; if (manual > 0) return manual; const key = [state.symbol, state.liveActive, state.imported].join(), now = Date.now(); if (bigCache.key === key && now - bigCache.at < 5000) return bigCache.v; const keep = state.tapeMin; state.tapeMin = 0; const q = tapeRows(2000).map(x => x.q).sort((a, b) => a - b); state.tapeMin = keep; bigCache = { at: now, key, v: q.length > 100 ? q[Math.floor(q.length * .99)] : Infinity }; return bigCache.v }
const sideText = s => s === 'buy' ? '買い' : s === 'sell' ? '売り' : '不明', sideClass = s => s === 'buy' ? 'positive' : s === 'sell' ? 'negative' : '';
function tapeHTML(limit) { const big = bigThreshold(), rows = tapeRows(limit); return rows.map(t => '<tr class="' + (t.q >= big ? 'big ' : '') + sideClass(t.side) + '"><td>' + tim(t.t, true) + '</td><td>' + price(t.p) + '</td><td' + (t.n > 1 ? ' title="' + t.n + '件の約定を1注文として集約"' : '') + '>' + (t.q > 0 && t.q < 5e-6 ? '&lt;.00001' : formatQty(t.q)) + '</td><td class="' + sideClass(t.side) + '">' + sideText(t.side) + '</td></tr>').join('') || '<tr><td colspan="4" class="empty-cell">条件に合う約定なし</td></tr>' }
let renderTape = function () { put('tapeCount', fmt(state.trades.length) + ' 件'); $('tapeBody').innerHTML = tapeHTML(40) };

/* ---------- canvas helpers ---------- */
function canvas(id) { const el = $(id), w = el.clientWidth, h = el.clientHeight; if (w < 1 || h < 1) return null; const d = Math.min(2, window.devicePixelRatio || 1); if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) { el.width = Math.round(w * d); el.height = Math.round(h * d) } const c = el.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.globalAlpha = 1; c.setLineDash([]); c.clearRect(0, 0, w, h); c.font = '11px ' + MONO; return { c, w, h, el } }
function line(c, x1, y1, x2, y2, color, dash) { c.strokeStyle = color; c.lineWidth = 1; if (dash) c.setLineDash(dash); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); if (dash) c.setLineDash([]) }
const crisp = v => Math.round(v) + .5;
function priceTicks(min, max, height, gap = 46) { const step = niceStep((max - min) / Math.max(1, height / gap)), out = []; for (let k = Math.ceil(min / step - 1e-9); k * step <= max + 1e-9 && out.length < 60; k++) out.push(k * step); return out }
/* Time labels land on round clock times (JST), and the first bar of a new day shows its date. */
function timeTicks(all, geo, gap = 78) {
  const out = [], tf = state.tf;
  if (tf >= 1440) { const k = Math.max(1, Math.ceil(gap / geo.dx)); for (let i = 0; i < all.length; i++)if ((geo.start + i) % k === 0) out.push({ i, text: chartTime(all[i].t) }); return out }
  const need = gap / geo.dx * tf, iv = [1, 2, 5, 10, 15, 30, 60, 120, 180, 240, 360, 720, 1440, 2880, 4320, 7200, 10080, 20160, 43200].find(v => v >= need) || 86400, J = 32400000; let lastX = -1e9;
  for (let i = 0; i < all.length; i++) { const t = all[i].t + J, p = i ? all[i - 1].t + J : t - tf * 60000; if (Math.floor(t / (iv * 60000)) === Math.floor(p / (iv * 60000))) continue; const day = Math.floor(t / 86400000) !== Math.floor(p / 86400000), xx = geo.X(i); if (xx - lastX < gap * .6) { if (!day) continue; out.pop() } lastX = xx; out.push({ i, day, text: day || iv >= 1440 ? jstMD.format(all[i].t) : tim(all[i].t) }) }
  return out;
}

/* ---------- viewport (fractional, so panning and zooming are continuous) ---------- */
function plotRows() { const r = state.mode === 'footprint' ? state.rows.filter(b => !b.historical) : state.rows; return state.replay ? r.slice(0, Math.max(1, lowerBound(r, state.replay.t + 1))) : r }
/* Last price on the chart. During bar replay it is the close of the last revealed bar, never the live price. */
function chartLast() { return state.replay ? plotRows().at(-1)?.c ?? state.stats.last : state.stats.last }
const ZOOM_MAX = 1500;
function plotCount() { const z = Number.isFinite(state.zoom) ? state.zoom : 60; return state.mode === 'footprint' ? Math.max(1.5, Math.min($('chart').clientWidth / 58, z / 5)) : Math.max(4, z) }
function clampOffset(value, len = plotRows().length) { const n = plotCount(); return Math.max(-Math.max(0, n - 2), Math.min(Math.max(0, len - n), Number.isFinite(value) ? value : 0)) }
function plotDimensions(w, h) { const left = 6, right = w - Math.min(w * .36, Math.max(w < 500 ? 66 : 78, state.priceAxisWidth || 0)), top = 14, bottom = h - (state.timeAxisHeight || 25); return { left, right, top, bottom, width: right - left, height: bottom - top } }
function geometry(w, h) {
  const r = plotRows(), n = plotCount(), off = state.offset = clampOffset(state.offset, r.length), d = plotDimensions(w, h);
  const edge = Math.max(0, r.length - off - n), slots = Math.max(1, Math.min(n, r.length - off)), start = Math.floor(edge), all = r.slice(start, Math.min(r.length, Math.ceil(edge + slots)));
  const profW = $('showProfile').checked && !state.replay ? Math.min(110, d.width * .16) : 0, plotR = d.right - profW - (profW ? 4 : 0), dx = (plotR - d.left) / slots, shift = start - edge;
  return { all, d, profW, plotR, dx, slots, start, shift, X: i => d.left + dx * (i + shift + .5) };
}
function visible() { return geometry(100, 100).all }

/* ---------- footprint ---------- */
const footprintCache = new WeakMap();
function cachedFootprint(trades, step) { const a = footprintCache.get(trades), key = [step, trades.length, state.va, state.imbalance, state.imbalanceMode].join(); if (a && a.key === key) return a.value; const value = profile(trades, step, 'volume'); markImbalances(value.rows); footprintCache.set(trades, { key, value }); return value }
/* Diagonal: lifted offers at P against hit bids one step below (and the mirror). Horizontal: same price. */
function markImbalances(rows) {
  let sum = 0; for (const r of rows) sum += r.vol; const floor = sum / Math.max(1, rows.length) * .35, at = new Map(rows.map(r => [r.k, r])), diag = state.imbalanceMode === 'diagonal', k = state.imbalance;
  for (const r of rows) { const below = diag ? at.get(r.k - 1)?.sell || 0 : r.sell, above = diag ? at.get(r.k + 1)?.buy || 0 : r.buy; r.bi = r.buy > floor && r.buy >= k * below; r.si = r.sell > floor && r.sell >= k * above }
  if (diag && rows.length) { rows[0].bi = false; rows.at(-1).si = false }
}
function stackedZones(rows, min = 3) { const out = []; for (const key of ['bi', 'si']) { let run = []; for (let i = 0; i <= rows.length; i++) { const r = rows[i]; if (r && r[key] && (!run.length || r.k === run.at(-1).k + 1)) { run.push(r); continue } if (run.length >= min) out.push({ side: key === 'bi' ? 'buy' : 'sell', lo: run[0].p, hi: run.at(-1).p, n: run.length }); run = r && r[key] ? [r] : [] } } return out }

/* ---------- main chart ---------- */
const palette = () => state.chartColors || { bg: '#090909', grid: '#242424', text: '#bcbcbc', up: '#f1f1f1', down: '#727272', upWick: '#e0e0e0', downWick: '#a0a0a0', priceLine: '#dddddd' };
let drawChart = function () {
  const o = canvas('chart'); if (!o) return; const M = window.AF_MOTION; M?.begin(); const { c, w, h } = o, s = state.stats, pal = palette(), g = geometry(w, h), { all, d, dx, plotR, profW, X: x } = g; if (!all.length) { chartInfo = null; c.fillStyle = pal.text; c.textAlign = 'center'; c.fillText('この時間足の約定データを待っています', w / 2, h / 2); return }
  const axisY = d.bottom + 16, strip = window.AF_FLOW?.strip(d.height, dx) || 0; d.bottom -= strip; d.height -= strip;
  let min = Infinity, max = -Infinity; for (const b of all) { if (b.l < min) min = b.l; if (b.h > max) max = b.h } const margin = Math.max(tickSize() * 2, (max - min) * .08); min -= margin; max += margin; const extra = window.AF_TV?.extraRange?.(all, g); if (extra) { min = Math.min(min, extra[0]); max = Math.max(max, extra[1]) } const autoMin = min, autoMax = max; if (M) [min, max] = M.range(min, max);
  if (state.priceBounds && state.priceBounds.max > state.priceBounds.min) ({ min, max } = state.priceBounds); M?.shown(min, max);
  const log = state.scale === 'log' && min > 0, lm = log ? Math.log(max) : 0, lr = log ? lm - Math.log(min) : 0, y = log ? p => d.top + (lm - Math.log(Math.max(p, 1e-12))) / lr * d.height : p => d.top + (max - p) / (max - min) * d.height, P = log ? v => Math.exp(lm - (v - d.top) / d.height * lr) : v => max - (v - d.top) / d.height * (max - min), base = all[0].c, label = axisLabel(base);
  for (const v of scaleTicks(min, max, d.height, base, log)) { const yy = crisp(y(v)); if (yy < d.top || yy > d.bottom) continue; gridLine(c, d.left, yy, d.right, yy, pal, 'h'); c.fillStyle = pal.text; c.textAlign = 'left'; c.fillText(label(v), d.right + 7, yy + 3.5) }
  for (const k of timeTicks(all, g)) { const xx = crisp(x(k.i)); if (xx < d.left || xx > plotR) continue; gridLine(c, xx, d.top, xx, d.bottom, pal, 'v'); const tw = c.measureText(k.text).width / 2; c.fillStyle = k.day ? pal.up : pal.text; c.textAlign = 'center'; c.fillText(k.text, Math.max(d.left + tw, Math.min(d.right - tw, xx)), axisY) }
  c.save(); c.beginPath(); c.rect(d.left, d.top, d.width, d.height); c.clip();
  if ($('showVA').checked && !state.replay) { const a = y(s.vah), b = y(s.val); c.fillStyle = pal.text + '12'; c.fillRect(d.left, a, plotR - d.left, b - a) }
  if (profW) {
    const maxV = s.max || 1; for (const a of s.rows) { const yy = y(a.p); if (yy < d.top - 9 || yy > d.bottom + 9) continue; const rh = Math.max(1, Math.abs(y(a.p + state.profileStep) - yy) - .6), ww = profW * a.v / maxV, inside = a.p >= s.val && a.p <= s.vah, buy = a.vol ? a.buy / a.vol : 0; c.globalAlpha = a.p === s.poc ? 1 : inside ? .72 : .34; c.fillStyle = C.red; c.fillRect(d.right - ww, yy - rh / 2, ww, rh); c.fillStyle = C.green; c.fillRect(d.right - ww * buy, yy - rh / 2, ww * buy, rh); if (a.p === s.poc) { c.fillStyle = C.gold; c.fillRect(d.right - ww - 5, yy - Math.max(1, rh / 2), 4, Math.max(2, rh)) } } c.globalAlpha = 1; line(c, plotR + .5, d.top, plotR + .5, d.bottom, pal.grid)
  }
  const last = chartLast(), glide = M ? M.last(last) : last, lastY = y(glide); if (state.mode === 'footprint') line(c, d.left, crisp(lastY), plotR, crisp(lastY), pal.priceLine + '66', [3, 5]);
  if (state.mode === 'candle') {
    drawBars(c, M ? M.bars(all, glide) : all, x, y, dx, d, pal);
  } else drawFootprint(c, g, y, min, max);
  if ($('showVA').checked && !state.replay) { let used = d.left + 5; for (const [p, label, col] of [[s.vah, 'VAH', pal.text], [s.poc, 'POC', C.gold], [s.val, 'VAL', pal.text]]) { const yy = crisp(y(p)); line(c, d.left, yy, plotR, yy, col, [5, 5]); c.fillStyle = col; c.textAlign = 'left'; c.fillText(label, used, yy - 5); used += 34 } }
  c.restore();
  if (lastY >= d.top && lastY <= d.bottom) {
    if (state.mode === 'candle') line(c, d.left, crisp(lastY), plotR, crisp(lastY), pal.priceLine, [3, 3]); const left = state.liveActive && LIVE.status === 'live' && state.tf <= 1440 && !state.replay ? barRemaining() : ''; c.fillStyle = pal.priceLine; c.fillRect(d.right, lastY - 9, w - d.right, left ? 30 : 18); c.fillStyle = state.chartPriceText || '#111'; c.textAlign = 'left'; c.font = 'bold 11px ' + MONO; c.fillText(label(last), d.right + 4, lastY + 4); if (left) { c.font = '10px ' + MONO; c.fillText(left, d.right + 4, lastY + 17) }
  }
  chartInfo = { ...g, strip, x, y, P, base, label, w, h, min, max, autoMin, autoMax };
};
const axisLabel = base => state.scale === 'percent' ? v => { const r = (v / base - 1) * 100; return (r > 0 ? '+' : '') + r.toFixed(2) + '%' } : price;
/* Axis steps: round prices, round percentages, or 1-2-5 per decade when a log axis spans a wide range. */
function scaleTicks(min, max, height, base, log) {
  if (state.scale === 'percent') { const lo = (min / base - 1) * 100, hi = (max / base - 1) * 100, step = niceStep((hi - lo) / Math.max(1, height / 46), .01), out = []; for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi && out.length < 60; k++) out.push(base * (1 + k * step / 100)); return out }
  if (log && max / min > 2.5) { const out = []; for (let e = Math.floor(Math.log10(min)); e <= Math.ceil(Math.log10(max)); e++) for (const m of max / min > 30 ? [1, 2, 5] : [1, 1.5, 2, 3, 4, 5, 7]) { const v = m * 10 ** e; if (v >= min && v <= max) out.push(v) } return out } return priceTicks(min, max, height);
}
/* Heikin Ashi is display-only: indicators, footprints and records keep the real prices. */
let haCache = { key: '', rows: null, map: null }; function heikin(b) { const rows = state.rows, key = [state.rev, rows.length, state.symbol, state.tf].join(); if (haCache.key !== key || haCache.rows !== rows) { const map = new Map(); let o, c; for (const r of rows) { const cc = (r.o + r.h + r.l + r.c) / 4, oo = o === undefined ? (r.o + r.c) / 2 : (o + c) / 2; map.set(r.t, { o: oo, c: cc, h: Math.max(r.h, oo, cc), l: Math.min(r.l, oo, cc) }); o = oo; c = cc } haCache = { key, rows, map } } return haCache.map.get(b.t) || b }
/* look.js replaces this to honour the chosen grid style. */
let gridLine = (c, x1, y1, x2, y2, pal) => line(c, x1, y1, x2, y2, pal.grid);
function drawBars(c, all, x, y, dx, d, pal) {
  const type = state.chartType || 'candle'; if (type === 'line' || type === 'area' || type === 'step') { c.beginPath(); all.forEach((b, i) => { const X = x(i), Y = y(b.c); if (!i) c.moveTo(X, Y); else { if (type === 'step') c.lineTo(X, y(all[i - 1].c)); c.lineTo(X, Y) } }); c.strokeStyle = pal.up; c.lineWidth = 1.8; c.lineJoin = 'round'; c.stroke(); if (type === 'area') { c.lineTo(x(all.length - 1), d.bottom); c.lineTo(x(0), d.bottom); c.closePath(); const g = c.createLinearGradient(0, d.top, 0, d.bottom); g.addColorStop(0, pal.up + '44'); g.addColorStop(1, pal.up + '00'); c.fillStyle = g; c.fill() } return }
  const bars = type === 'heikin' ? all.map(heikin) : all, bw = Math.max(1, Math.min(26, dx * .7)), w = Math.max(1, Math.round(bw));
  if (type === 'bar') { const t = Math.max(1, Math.min(3, dx * .14)); for (let i = 0; i < bars.length; i++) { const a = bars[i], X = Math.round(x(i)); c.fillStyle = a.c >= a.o ? pal.upWick : pal.downWick; c.fillRect(X - t / 2, y(a.h), t, Math.max(1, y(a.l) - y(a.h))); if (dx > 3) { c.fillRect(X - bw / 2, y(a.o) - t / 2, bw / 2, t); c.fillRect(X, y(a.c) - t / 2, bw / 2, t) } } return }
  for (const up of [true, false]) { const hollow = type === 'hollow' && up && w > 3; c.fillStyle = up ? pal.upWick : pal.downWick; for (let i = 0; i < bars.length; i++) { const a = bars[i]; if ((a.c >= a.o) !== up) continue; const X = Math.round(x(i)), yh = y(a.h), yl = y(a.l); if (hollow) { const t = y(a.c), b = y(a.o); c.fillRect(X, yh, 1, t - yh); c.fillRect(X, b, 1, yl - b) } else c.fillRect(X, yh, 1, Math.max(1, yl - yh)) } if (dx <= 2.2) continue; c.fillStyle = c.strokeStyle = up ? pal.up : pal.down; c.lineWidth = 1; for (let i = 0; i < bars.length; i++) { const a = bars[i]; if ((a.c >= a.o) !== up) continue; const yo = y(a.o), yc = y(a.c), X = Math.round(x(i) - bw / 2 + .5), top = Math.min(yo, yc), hh = Math.max(1, Math.abs(yo - yc)); if (hollow) c.strokeRect(X + .5, Math.round(top) + .5, w - 1, Math.max(1, Math.round(hh) - 1)); else { c.fillRect(X, top, w, hh); const edge = up ? pal.upEdge : pal.downEdge; if (edge && w > 3) { c.strokeStyle = edge; c.strokeRect(X + .5, Math.round(top) + .5, w - 1, Math.max(1, Math.round(hh) - 1)) } } } }
}
function barRemaining() { const ms = state.tf * 60000, s = Math.max(0, Math.ceil((ms - Date.now() % ms) / 1000)), p = n => String(n).padStart(2, '0'); return s >= 3600 ? Math.floor(s / 3600) + ':' + p(Math.floor(s / 60) % 60) + ':' + p(s % 60) : p(Math.floor(s / 60)) + ':' + p(s % 60) }
function footprintStep(min, max, height) { return niceStep((max - min) / Math.max(4, height / 15)) }
const rgb = h => 'rgba(' + [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join() + ',';
function drawFootprint(c, g, y, min, max) {
  const { all, d, dx, X: x } = g, step = footprintStep(min, max, d.height), rh = Math.max(3, Math.abs(y(min + step) - y(min))), style = state.fpStyle, half = Math.max(5, dx * .43), pal = palette(), fs = Math.max(8, Math.min(12, rh * .72, dx * .15)), showText = dx > 46 && rh > 8;
  for (let i = 0; i < all.length; i++) {
    const a = all[i], xx = x(i), p = cachedFootprint(a.trades, step), maxV = p.max || 1; let peak = 1e-12, dp = 1e-12; for (const r of p.rows) { peak = Math.max(peak, r.buy, r.sell); dp = Math.max(dp, Math.abs(r.buy - r.sell)) } c.font = fs + 'px ' + MONO; let bottom = -Infinity;
    for (const r of p.rows) {
      const yy = y(r.p), top = yy - rh / 2 + .5, hh = rh - 1, dl = r.buy - r.sell; bottom = Math.max(bottom, yy); if (yy < d.top - rh || yy > d.bottom + rh) continue; const mid = yy + fs * .36;
      if (style === 'bidask') { c.fillStyle = rgb(C.red) + (.07 + .6 * r.sell / peak) + ')'; c.fillRect(xx - half, top, half - 2, hh); c.fillStyle = rgb(C.green) + (.07 + .6 * r.buy / peak) + ')'; c.fillRect(xx + 2, top, half - 2, hh); if (showText) { c.textAlign = 'center'; c.fillStyle = r.si ? '#fff' : '#c9c9c9'; c.fillText(footprintQty(r.sell), xx - half / 2 - 1, mid); c.fillStyle = r.bi ? '#fff' : '#c9c9c9'; c.fillText(footprintQty(r.buy), xx + half / 2 + 1, mid) } if (r.si) { c.fillStyle = C.red; c.fillRect(xx - half - 2, top, 3, hh) } if (r.bi) { c.fillStyle = C.green; c.fillRect(xx + half - 1, top, 3, hh) } }
      else { const v = style === 'delta' ? dl / dp : r.vol / maxV; c.fillStyle = style === 'delta' ? rgb(v >= 0 ? C.green : C.red) + (.08 + .62 * Math.abs(v)) + ')' : 'rgba(210,210,210,' + (.06 + .42 * v) + ')'; c.fillRect(xx - half + 3, top, style === 'delta' ? half * 2 - 3 : (half * 2 - 3) * v, hh); if (showText) { c.textAlign = 'center'; c.fillStyle = '#f0f0f0'; c.fillText(style === 'delta' ? (dl > 0 ? '+' : '') + footprintQty(dl) : footprintQty(r.vol), xx, mid) } }
      if (r.p === p.poc) { c.strokeStyle = C.gold; c.lineWidth = 1; c.strokeRect(xx - half + .5, top, half * 2 - 1, hh) }
    }
    c.fillStyle = a.c >= a.o ? pal.up : pal.down; const bx = style === 'bidask' ? xx - 1 : xx - half; c.fillRect(bx, Math.min(y(a.o), y(a.c)), 2, Math.max(2, Math.abs(y(a.o) - y(a.c))));
    if (dx > 34) { const by = Math.min(d.bottom - 16, bottom + rh / 2 + 12); c.font = 'bold 11px ' + MONO; c.textAlign = 'center'; c.fillStyle = a.delta >= 0 ? C.green : C.red; c.fillText((a.delta > 0 ? '+' : '') + footprintQty(a.delta), xx, by); c.font = '10px ' + MONO; c.fillStyle = '#bebebe'; c.fillText(footprintQty(a.tot), xx, by + 12) }
  }
}
function paintCursor() {
  const o = canvas('cursorOverlay'); if (!o || !chartInfo || !state.stats || !state.hover) return; const { c, w, h } = o, { d, plotR, min, max, all, dx, shift, X } = chartInfo, { x, y } = state.hover; if (x < d.left || x > plotR || y < d.top || y > d.bottom) return; const pal = palette();
  line(c, crisp(x), d.top, crisp(x), d.bottom, pal.text + '88', [3, 4]); line(c, d.left, crisp(y), d.right, crisp(y), pal.text + '88', [3, 4]);
  c.fillStyle = '#4a4a4a'; c.fillRect(d.right, y - 9, w - d.right, 18); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(chartInfo.label(chartInfo.P(y)), d.right + 4, y + 4);
  const i = Math.floor((x - d.left) / dx - shift), a = all[i]; if (a) { const text = state.tf < 60 ? jstMD.format(a.t) + ' ' + tim(a.t) : chartTime(a.t), tw = c.measureText(text).width + 12, tx = Math.max(d.left, Math.min(d.right - tw, x - tw / 2)); c.fillStyle = '#4a4a4a'; c.fillRect(tx, d.bottom + 3, tw, 18); c.fillStyle = '#fff'; c.fillText(text, tx + 6, d.bottom + 16) }
}
/* Volume/delta and CVD share the main chart's viewport. Past candles carry volume only, never an invented delta. */
function drawSub(id, kind) {
  const o = canvas(id); if (!o) return; const { c, w, h } = o, g = geometry(w, h), a = g.all, d = { ...g.d, top: 7, bottom: h - 6 }; d.height = d.bottom - d.top; const { dx, X } = g, pal = palette(); let min = 0, max = 0;
  if (kind === 'cvd') { min = Infinity; max = -Infinity; for (const v of a) if (!v.historical) { min = Math.min(min, v.cvd, v.cvd - v.delta); max = Math.max(max, v.cvd, v.cvd - v.delta) } if (!Number.isFinite(min)) { c.fillStyle = pal.text; c.textAlign = 'center'; c.fillText('表示範囲に約定データなし（過去足は価格・出来高のみ）', w / 2, h / 2 + 4); return } const m = (max - min || 1) * .08; min -= m; max += m }
  else { for (const v of a) { max = Math.max(max, v.actualVolume || 0, v.tot); min = Math.min(min, v.delta) } max = max || 1; min = Math.min(min, -max * .12) }
  const y = n => d.top + (max - n) / (max - min) * d.height, zero = y(Math.max(min, Math.min(max, 0))); for (const n of kind === 'cvd' ? [max, (max + min) / 2, min] : [max, 0, min]) { const yy = Math.max(9, Math.min(h - 3, y(n) + 4)); line(c, d.left, crisp(y(n)), d.right, crisp(y(n)), pal.grid); c.fillStyle = pal.text; c.textAlign = 'left'; c.fillText(footprintQty(n), d.right + 7, yy) }
  c.save(); c.beginPath(); c.rect(d.left, 0, g.plotR - d.left, h); c.clip(); const bw = Math.max(1, dx * .66);
  if (kind === 'delta') for (let i = 0; i < a.length; i++) { const b = a[i], x = X(i), vol = Math.max(b.actualVolume || 0, b.tot); c.fillStyle = b.historical ? '#5a5a5a88' : '#8a8a8a66'; c.fillRect(x - bw / 2, y(vol), bw, zero - y(vol)); if (b.historical) continue; c.fillStyle = b.delta >= 0 ? C.green : C.red; const v = y(b.delta); c.fillRect(x - bw / 2, Math.min(v, zero), bw, Math.max(1, Math.abs(v - zero))) }
  else for (let i = 0; i < a.length; i++) { const b = a[i]; if (b.historical) continue; const open = b.cvd - b.delta, x = X(i), up = b.delta >= 0; c.fillStyle = up ? C.green : C.red; c.fillRect(Math.round(x), y(open + b.dHi), 1, Math.max(1, y(open + b.dLo) - y(open + b.dHi))); c.fillRect(x - bw / 2, Math.min(y(open), y(b.cvd)), bw, Math.max(1.5, Math.abs(y(open) - y(b.cvd)))) }
  c.restore();
}
function drawVolumeProfile(id) {
  const o = canvas(id); if (!o) return; const { c, w, h } = o, s = state.stats, a = s.rows; if (!a.length) return; const lo = a[0].p, hi = a.at(-1).p, right = w - 74, left = 10, Y = p => h - 10 - (h - 20) * (hi === lo ? .5 : (p - lo) / (hi - lo)), rh = Math.max(1, (h - 20) / Math.max(1, (hi - lo) / state.profileStep) - .5);
  for (const r of a) { const ww = (right - left) * r.v / s.max, inside = r.p >= s.val && r.p <= s.vah, buy = r.vol ? r.buy / r.vol : 0; c.globalAlpha = inside ? .85 : .35; c.fillStyle = C.red; c.fillRect(right - ww, Y(r.p) - rh / 2, ww, rh); c.fillStyle = C.green; c.fillRect(right - ww * buy, Y(r.p) - rh / 2, ww * buy, rh) } c.globalAlpha = 1; c.textAlign = 'left'; let used = [];
  for (const [p, t, col] of [[s.poc, 'POC', C.gold], [s.last, '', '#fff'], [s.vah, 'VAH', C.text], [s.val, 'VAL', C.text], [hi, '', '#777'], [lo, '', '#777']]) { const yy = Y(p); if (t) { line(c, left, crisp(yy), right, crisp(yy), col + '99', [4, 4]); if (h > 90) { c.fillStyle = col; c.fillText(t, left, yy < 16 ? yy + 12 : yy - 4) } } if (used.some(u => Math.abs(u - yy) < 13)) continue; used.push(yy); c.fillStyle = col; c.fillText(price(p), right + 6, Math.max(10, Math.min(h - 3, yy + 4))) }
}
function drawProfile() { drawVolumeProfile('profileChart') }
let drawHeat = () => { }, renderMarkets = () => { }; // terminal.js / desk.js
let drawAll = function () { if (state.view === 'terminal') { drawChart(); if (!$('chartPanel').classList.contains('chart-only')) { drawSub('deltaChart', 'delta'); drawSub('cvdChart', 'cvd') } drawProfile() } else if (state.view === 'liquidity') drawHeat() };
/* One paint per animation frame, however many events ask for it. */
let frame = 0; function requestDraw() { if (!frame) frame = requestAnimationFrame(() => { frame = 0; drawAll() }) }
let setView = function (v) { state.view = v; $('chartPanel').classList.toggle('hidden', v !== 'terminal'); $('liquidity').classList.toggle('hidden', v !== 'liquidity') };

/* ---------- controls ---------- */
function seg(id, prop, fn) { $(id).querySelectorAll('button').forEach(b => b.onclick = () => { $(id).querySelectorAll('button').forEach(e => e.classList.toggle('active', e === b)); state[prop] = b.dataset[prop]; fn() }) }
seg('chartModes', 'mode', () => { state.offset = 0; state.priceBounds = null; $('autoPrice').classList.add('active'); $('fpStyle').classList.toggle('hidden', state.mode !== 'footprint'); drawAll() });
seg('profileModes', 'profile', () => recompute()); seg('heatModes', 'heat', () => drawAll());
$('fpStyle').value = state.fpStyle; $('fpStyle').onchange = () => { state.fpStyle = $('fpStyle').value; saveSettings(); drawAll() };
$('showProfile').onchange = $('showVA').onchange = () => drawAll();
$('resetZoom').onclick = () => { state.zoom = 60; state.offset = 0; drawAll() };
$('replaySlider').oninput = e => { state.cursor = +e.target.value; state.offset = 0; recompute() }; $('endReplay').onclick = () => { state.cursor = 100; state.offset = 0; stop(); recompute() };
function stop() { state.playing = false; clearInterval(tickTimer); $('play').textContent = '▶'; $('play').setAttribute('aria-label', '再生') }
function start() { if (state.cursor >= 100) state.cursor = 10; state.playing = true; $('play').textContent = 'Ⅱ'; $('play').setAttribute('aria-label', '一時停止'); clearInterval(tickTimer); tickTimer = setInterval(() => { state.cursor = Math.min(100, state.cursor + Number($('speed').value) * .15); recompute(); if (state.cursor >= 100) stop() }, 105) }
$('play').onclick = () => state.playing ? stop() : start();
const chart = $('chart');
/* Zoom around a fraction of the plot width so the bar under the cursor stays put. */
function zoomTo(value, f = 1) { const before = plotCount(), len = plotRows().length, end = len - state.offset; state.zoom = Math.max(6, Math.min(ZOOM_MAX, value)); const after = plotCount(); state.offset = clampOffset(len - (end - (before - after) * (1 - f)), len); requestDraw() }
chart.addEventListener('wheel', e => { e.preventDefault(); if (!chartInfo) return; const r = chart.getBoundingClientRect(); if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) { state.offset = clampOffset(state.offset - (e.deltaX || e.deltaY) / chartInfo.dx); requestDraw(); return } const f = Math.max(0, Math.min(1, (e.clientX - r.left - chartInfo.d.left) / (chartInfo.plotR - chartInfo.d.left))); AF_MOTION.zoom(Math.exp(Math.max(-150, Math.min(150, e.deltaY)) * .0022), f) }, { passive: false });
chart.addEventListener('pointermove', e => {
  if (!chartInfo || !state.stats) return; const r = chart.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; state.hover = { x, y }; paintCursor();
  const a = chartInfo.all[Math.floor((x - chartInfo.d.left) / chartInfo.dx - chartInfo.shift)], tip = $('chartTooltip'); if (!a || x > chartInfo.plotR || y > chartInfo.d.bottom || y < chartInfo.d.top) { tip.style.display = 'none'; return }
  setOHLC(a); put('barDelta', a.historical ? '—' : signed(a.delta), a.historical ? 0 : a.delta); put('cvdValue', a.historical ? '—' : signed(a.cvd), a.historical ? 0 : a.cvd);
  if (e.pointerType !== 'mouse') return; tip.style.display = 'block'; tip.textContent = chartTime(a.t) + '\n高 ' + price(a.h) + '  安 ' + price(a.l) + '\nデルタ ' + (a.historical ? '—（過去足）' : signed(a.delta)) + '\n出来高 ' + formatQty(Math.max(a.actualVolume || 0, a.tot)); const tw = tip.offsetWidth; tip.style.left = (x + 16 + tw > chartInfo.plotR ? x - tw - 16 : x + 16) + 'px'; tip.style.top = Math.max(4, y - 84) + 'px';
});
chart.addEventListener('pointerleave', () => { state.hover = null; $('chartTooltip').style.display = 'none'; paintCursor(); const l = state.rows?.at(-1); if (l && state.stats) { setOHLC(l); put('barDelta', signed(l.delta), l.delta); put('cvdValue', signed(l.cvd), l.cvd) } });
function stepZoom(k) { AF_MOTION.zoom(k, 1) } function stepPan(amount) { AF_MOTION.pan(amount) }
$('zoomOut').onclick = () => stepZoom(1.2); $('zoomIn').onclick = () => stepZoom(1 / 1.2); $('panBack').onclick = () => stepPan(plotCount() / 5); $('panForward').onclick = () => stepPan(-plotCount() / 5);

$('settingsBtn').onclick = () => { $('vaPercent').value = state.va; $('imbalance').value = state.imbalance; $('imbalanceMode').value = state.imbalanceMode; $('settings').showModal() };
$('importBtn').onclick = () => { $('settings').close(); $('importDialog').showModal() }; document.querySelectorAll('dialog .close').forEach(b => b.onclick = () => b.closest('dialog').close());
$('applySettings').onclick = () => { state.va = Math.min(95, Math.max(50, +$('vaPercent').value || 70)); state.imbalance = Math.min(10, Math.max(1.5, +$('imbalance').value || 3)); state.imbalanceMode = $('imbalanceMode').value; saveSettings(); $('settings').close(); recompute() };
$('chooseFile').onclick = () => $('file').click();
function parseCSV(raw) {
  const lines = raw.replace(/^\uFEFF/, '').trim().split(/\r?\n/), clean = x => x.trim().replace(/^"|"$/g, ''), heads = lines.shift().split(',').map(x => clean(x).toLowerCase());
  const idx = [['timestamp', 'time', 'datetime', 'date'], ['price'], ['qty', 'quantity', 'size', 'volume', 'amount'], ['side', 'aggressor']].map(names => heads.findIndex(h => names.includes(h))); if (idx.some(i => i < 0)) throw Error('timestamp,price,qty,side の4列が必要です。');
  const sides = { buy: 'buy', b: 'buy', sell: 'sell', s: 'sell', unknown: 'unknown', '': 'unknown' }, rows = [];
  for (let i = 0; i < lines.length; i++) { if (!lines[i].trim()) continue; const cols = lines[i].split(',').map(clean), time = cols[idx[0]], t = /^\d+(\.\d+)?$/.test(time) ? Number(time) * (time.split('.')[0].length <= 10 ? 1000 : 1) : Date.parse(time), p = Number(cols[idx[1]]), q = Number(cols[idx[2]]), side = sides[(cols[idx[3]] ?? '').toLowerCase()]; if (!Number.isFinite(t) || !Number.isFinite(p) || !cols[idx[1]] || !Number.isFinite(q) || q <= 0 || !side) throw Error((i + 2) + '行目の値を確認してください。'); rows.push({ t, p, q, side }) }
  if (rows.length < 2) throw Error('2約定以上が必要です。'); return rows.sort((a, b) => a.t - b.t);
}
$('file').onchange = async () => {
  const f = $('file').files[0]; if (!f) return;
  try {
    if (f.size > 60e6) throw Error('60MB以下のCSVを選択してください。'); const rows = parseCSV(await f.text()), prices = [...new Set(rows.map(a => a.p))].sort((a, b) => a - b); let infer = Infinity; for (let i = 1; i < prices.length; i++) { const v = prices[i] - prices[i - 1]; if (v > 1e-9 && v < infer) infer = v }
    state.importTick = Number.isFinite(infer) ? +infer.toFixed(8) || .01 : .01; state.importDigits = Math.min(8, Math.max(0, ...prices.slice(0, 1000).map(p => (String(p).split('.')[1] || '').length))); state.data = rows; state.imported = true; state.cursor = 100; state.offset = 0; state.priceBounds = null; stop(); $('importDialog').close(); put('error', ''); setView('terminal'); recompute();
  } catch (err) { put('error', err.message) } finally { $('file').value = '' }
};
new ResizeObserver(() => { if (state.stats) requestDraw() }).observe(document.querySelector('.workspace'));
setInterval(() => put('clock', tim(Date.now(), true)), 1000); put('clock', tim(Date.now(), true));
document.addEventListener('visibilitychange', () => { if (!document.hidden) requestDraw() });
$('bookCenter').onclick = () => { const sc = $('domBody').closest('.dom-scroll'); sc.scrollTop = Math.max(0, sc.scrollHeight / 2 - sc.clientHeight / 2) };
