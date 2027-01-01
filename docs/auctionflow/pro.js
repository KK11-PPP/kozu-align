/* Pro layer: TPO market profile, rule-based order-flow events, price alerts, backup, shortcuts, start-up. */
(() => {
const q = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), H30 = 1800000, esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- TPO sessions ----------
   Public sources: 15-minute official candles (exact highs/lows), UTC day; FX: day changes at 17:00 New York. Others: received trades, CME trade date (18:00 New York). */
let sesCache = { key: '', v: [] };
function sessions() {
  if (!state.stats) return []; const key = state.liveActive ? [LIVE.gen, LIVE.tpoCandles.length, Math.floor(Date.now() / 1000)].join() : [state.symbol, state.imported, state.trades.length, state.trades[0].t].join(); if (sesCache.key === key) return sesCache.v;
  const br = new Map(), add = (t, h, l, o, c) => { const k = Math.floor(t / H30); let b = br.get(k); if (!b) br.set(k, b = { k, t: k * H30, h, l, o, c }); if (h > b.h) b.h = h; if (l < b.l) b.l = l; b.c = c }; let from = 0; const btc = isCoin(state.symbol) && !state.imported; if (liveCoin() && LIVE.tpoCandles.length) { for (const x of LIVE.tpoCandles) add(x.t, x.h, x.l, x.o, x.c); from = lowerBound(state.trades, LIVE.tpoCandles.at(-1).t) } const t = state.trades; for (let i = from; i < t.length; i++) add(t[i].t, t[i].p, t[i].p, t[i].p, t[i].p);
  const days = new Map(); for (const b of [...br.values()].sort((x, y) => x.k - y.k)) { let id; if (btc && symbols[state.symbol].cat === 'fx') { const n = AF.nyMinute(b.t); id = n.minute >= 1020 ? new Date(Date.parse(n.date) + 86400000).toISOString().slice(0, 10) : n.date } else if (btc) id = new Date(b.t).toISOString().slice(0, 10); else { const n = AF.nyMinute(b.t); id = n.minute >= 1080 ? new Date(Date.parse(n.date) + 86400000).toISOString().slice(0, 10) : n.date } let s = days.get(id); if (!s) days.set(id, s = { id, br: [], h: -Infinity, l: Infinity, o: b.o }); s.br.push(b); s.h = Math.max(s.h, b.h); s.l = Math.min(s.l, b.l); s.c = b.c } sesCache = { key, v: [...days.values()] }; return sesCache.v;
}
function tpoProfile(s, step) { const m = new Map(), first = s.br[0].k; for (const b of s.br) for (let k = Math.floor(b.l / step + 1e-7); k <= Math.floor(b.h / step + 1e-7); k++) { let r = m.get(k); if (!r) m.set(k, r = { k, p: k * step, letters: [], v: 0 }); r.letters.push(b.k - first); r.v++ } const rows = [...m.values()].sort((a, b) => a.k - b.k), v = valueArea(rows, state.va / 100); rows.forEach((r, i) => r.single = r.v === 1 && i > 0 && i < rows.length - 1); return { rows, poc: rows[v.poc], val: rows[v.lo], vah: rows[v.hi] } }
window.AF_SESSIONS = sessions; window.AF_TPO = tpoProfile;
const letter = i => String.fromCharCode(i < 26 ? 65 + i : i < 52 ? 71 + i : 48 + i % 10);
window.drawTPO = id => {
  const o = canvas(id); if (!o) return; const { c, w, h } = o, max = w < 560 ? 1 : w < 900 ? 2 : 3, all = sessions().slice(-max); if (!all.length) return; let lo = Math.min(...all.map(s => s.l)), hi = Math.max(...all.map(s => s.h)); const pad = Math.max(tickSize() * 2, (hi - lo) * .02); lo -= pad; hi += pad; const d = { top: 34, bottom: h - 12, left: 8, right: w - 76 }, step = niceStep((hi - lo) / Math.max(8, (d.bottom - d.top) / 11)), Y = p => d.top + (hi - p) / (hi - lo) * (d.bottom - d.top), rh = step / (hi - lo) * (d.bottom - d.top), prof = all.map(s => tpoProfile(s, step)), sw = (d.right - d.left) / all.length, cell = clamp(Math.min(...prof.map(p => (sw - 26) / p.poc.v)), 2, 13);
  c.textAlign = 'left'; for (const v of priceTicks(lo, hi, d.bottom - d.top, 42)) { line(c, d.left, crisp(Y(v)), d.right, crisp(Y(v)), '#1e1e1e'); c.fillStyle = C.text; c.fillText(price(v), d.right + 6, Y(v) + 4) }
  prof.forEach((p, n) => {
    const s = all[n], x0 = d.left + sw * n + 12, today = n === all.length - 1; c.font = 'bold 12px sans-serif'; c.fillStyle = today ? '#f2f2f2' : '#a8a8a8'; c.textAlign = 'left'; c.fillText(s.id.slice(5).replace('-', '/') + (today ? ' 進行中' : ''), x0, 16); c.font = '10px ' + MONO; c.fillStyle = '#8c8c8c'; c.fillText(s.br.length + '本 · 幅 ' + price(s.h - s.l), x0, 29);
    const yh = Y(p.vah.p + step), yl = Y(p.val.p); c.fillStyle = '#ffffff0b'; c.fillRect(x0 - 5, yh, sw - 18, yl - yh); const text = cell >= 6.5 && rh >= 8, fs = Math.min(cell * 1.45, rh * .95, 12); c.font = fs + 'px ' + MONO; c.textAlign = 'center';
    for (const r of p.rows) { const y = Y(r.p + step), poc = r === p.poc, inside = r.k >= p.val.k && r.k <= p.vah.k; r.letters.forEach((L, i) => { const ib = L < 2; c.fillStyle = poc ? C.gold : r.single ? '#ffffff' : inside ? (ib ? '#d2d2d2' : '#9a9a9a') : (ib ? '#8a8a8a' : '#565656'); if (text) c.fillText(letter(L), x0 + (i + .5) * cell, y + rh / 2 + fs * .36); else c.fillRect(x0 + i * cell, y + .5, Math.max(1, cell - .8), Math.max(1, rh - .8)) }) }
    const ib = s.br.slice(0, 2), ih = Math.max(...ib.map(b => b.h)), il = Math.min(...ib.map(b => b.l)); c.fillStyle = '#e8e8e8'; c.fillRect(x0 - 8, Y(ih), 2, Math.max(2, Y(il) - Y(ih))); const lx = x0 + Math.min(sw - 100, p.poc.v * cell + 8); if (sw > 190) { c.font = '10px ' + MONO; c.textAlign = 'left'; let used = []; for (const [v, t, col] of [[p.poc.p, 'POC', C.gold], [p.vah.p + step, 'VAH', '#aaa'], [p.val.p, 'VAL', '#aaa']]) { const y = Y(v) + 3; if (used.some(u => Math.abs(u - y) < 11)) continue; used.push(y); c.fillStyle = col; c.fillText(t + ' ' + price(v), lx, y) } }
  });
  const yl = Y(state.stats.last); if (yl > d.top && yl < d.bottom) { line(c, d.left, crisp(yl), d.right, crisp(yl), '#ffffff66', [3, 4]); c.fillStyle = '#e2e2e2'; c.fillRect(d.right + 2, yl - 9, 74, 18); c.fillStyle = '#111'; c.font = 'bold 11px ' + MONO; c.textAlign = 'left'; c.fillText(price(state.stats.last), d.right + 6, yl + 4) }
  const cur = all.at(-1), p = prof.at(-1), singles = p.rows.filter(r => r.single).length, ib = cur.br.slice(0, 2), ibr = Math.max(...ib.map(b => b.h)) - Math.min(...ib.map(b => b.l)), prev = all.at(-2) && prof.at(-2), items = [['IB幅 / 日中幅', price(ibr) + ' / ' + price(cur.h - cur.l)], ['シングルプリント', singles + ' 段'], ['前日VAとの関係', prev ? (state.stats.last > prev.vah.p + step ? '前日VAの上' : state.stats.last < prev.val.p ? '前日VAの下' : '前日VAの中') : '前日データなし']]; q('overviewMetrics').innerHTML = items.map(([k, v]) => '<div>' + k + '<strong>' + v + '</strong></div>').join('');
};
/* Prior-session reference levels on the chart. */
let lvCache = { key: '', v: [] }; function priorLevels() { const s = sessions().at(-2); if (!s) return []; const key = s.id + state.symbol + state.va; if (lvCache.key === key) return lvCache.v; const step = niceStep((s.h - s.l) / 120), p = tpoProfile(s, step); lvCache = { key, v: [['前日高値', s.h, '#a8a8a8'], ['前日VAH', p.vah.p + step, '#d0d0d0'], ['前日POC', p.poc.p + step / 2, C.gold], ['前日VAL', p.val.p, '#d0d0d0'], ['前日安値', s.l, '#a8a8a8']] }; return lvCache.v }

/* ---------- order-flow events ----------
   Closed bars with received executions only. Definitions are shown in the panel. */
const kinds = { stack: '積層', absorb: '吸収', diverge: '乖離', spike: '急増' }, evCache = new WeakMap(); let evKey = '', evStep = 1, events = [], evSeen = 0, evRev = -1;
function detect() {
  if (evRev === state.rev && evKey) return events; evRev = state.rev; const bars = (state.rows || []).filter(b => !b.historical), key = [state.symbol, state.tf, state.liveActive, state.imported, LIVE.gen].join(); if (key !== evKey) { evKey = key; evSeen = 0; const r = bars.slice(-60).map(b => b.h - b.l).sort((a, b) => a - b); evStep = niceStep((r[r.length >> 1] || tickSize() * 8) / 8) }
  const out = [], set = [state.imbalance, state.imbalanceMode, evStep, state.va].join(); for (let i = Math.max(1, bars.length - 400); i < bars.length - 1; i++) {
    const b = bars[i], hit = evCache.get(b); if (hit && hit.set === set && hit.n === b.trades.length && hit.i === i) { out.push(...hit.v); continue } const v = [], prev = bars.slice(Math.max(0, i - 20), i), rel = b.tot ? b.delta / b.tot : 0, mean = prev.reduce((s, x) => s + x.tot, 0) / prev.length, sd = Math.sqrt(prev.reduce((s, x) => s + (x.tot - mean) ** 2, 0) / prev.length), pos = b.h > b.l ? (b.c - b.l) / (b.h - b.l) : .5, busy = b.tot >= mean * .7;
    for (const z of stackedZones(cachedFootprint(b.trades, evStep).rows)) v.push({ kind: 'stack', side: z.side, p: z.side === 'buy' ? z.lo : z.hi, lo: z.lo - evStep / 2, hi: z.hi + evStep / 2, text: (z.side === 'buy' ? '買い' : '売り') + '優勢が' + z.n + '段連続' });
    if (busy && rel <= -.12 && pos >= .6) v.push({ kind: 'absorb', side: 'buy', p: b.l, text: '売り成行を吸収して上寄りで引け' }); if (busy && rel >= .12 && pos <= .4) v.push({ kind: 'absorb', side: 'sell', p: b.h, text: '買い成行を吸収して下寄りで引け' });
    if (i >= 10) { const ten = bars.slice(i - 10, i); if (b.h > Math.max(...ten.map(x => x.h)) && rel < -.05) v.push({ kind: 'diverge', side: 'sell', p: b.h, text: '10本来の高値更新だがデルタはマイナス' }); if (b.l < Math.min(...ten.map(x => x.l)) && rel > .05) v.push({ kind: 'diverge', side: 'buy', p: b.l, text: '10本来の安値更新だがデルタはプラス' }) }
    if (prev.length >= 10 && b.tot > mean + 2.5 * sd && b.tot >= mean * 1.5) v.push({ kind: 'spike', side: b.delta >= 0 ? 'buy' : 'sell', p: b.delta >= 0 ? b.h : b.l, text: '出来高が直近20本平均の' + (b.tot / mean).toFixed(1) + '倍' });
    for (const e of v) e.t = b.t; evCache.set(b, { set, n: b.trades.length, i, v }); out.push(...v)
  }
  const newest = out.at(-1)?.t || 0; if (evSeen && newest > evSeen && q('evNotify').checked) for (const e of out.filter(e => e.t > evSeen)) notice(kinds[e.kind] + ' ' + price(e.p) + ' · ' + e.text, e.side); evSeen = Math.max(evSeen, newest); return events = out;
}
function renderEvents() {
  if (AF.side !== 'events') return; const f = q('evFilter').value, list = detect().filter(e => f === 'all' || e.kind === f), key = [evKey, f, list.length, list.at(-1)?.t].join(), box = q('evList'); put('evCount', list.length + ' 件'); if (box.dataset.key === key) return; box.dataset.key = key;
  box.innerHTML = list.slice(-80).reverse().map(e => '<button class="ev ' + e.side + '" data-t="' + e.t + '"><span class="ev-kind">' + kinds[e.kind] + '</span><span class="ev-body"><b>' + price(e.p) + '</b><small>' + e.text + '</small></span><time>' + chartTime(e.t) + '</time></button>').join('') || '<p class="ev-empty">' + (state.rows?.some(b => !b.historical) ? '条件に合う足はまだありません。約定を受信した確定足だけを判定します。' : '約定データを待っています。') + '</p>';
}
q('evFilter').onchange = renderEvents; q('evList').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; const rows = plotRows(), i = rows.findIndex(r => r.t === +b.dataset.t); if (i < 0) return; state.offset = clampOffset(rows.length - i - plotCount() / 2); state.flash = { t: +b.dataset.t, until: Date.now() + 1800 }; requestDraw(); setTimeout(requestDraw, 1850) };

/* ---------- price alerts ---------- */
const AK = 'auctionflow.alerts.v1'; let alerts = store.get(AK, []); if (!Array.isArray(alerts)) alerts = []; let lastPrice = null, lastKey = '', audio = null; const mode = () => state.imported ? 'csv' : state.liveActive ? 'live' : 'demo', mine = () => alerts.filter(a => a.symbol === state.symbol && a.mode === mode());
document.addEventListener('pointerdown', () => { if (!audio && alerts.length) try { audio = new AudioContext() } catch { } });
function beep() { if (!audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.frequency.setValueAtTime(880, t); o.frequency.setValueAtTime(1175, t + .12); g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .4) }
window.AF_ALERT = p => addAlert(p);
function saveAlerts() { store.set(AK, alerts); q('alertList').dataset.key = ''; renderAlerts(); requestDraw() }
function renderAlerts() { const list = mine(), key = JSON.stringify(list) + state.symbol + mode(), box = q('alertList'); if (box.dataset.key === key) return; box.dataset.key = key; box.innerHTML = list.map(a => '<div class="alert-row ' + (a.hit ? 'hit' : '') + '"><b>' + price(a.p) + '</b><small>' + (a.hit ? tim(a.hit, true) + ' に到達' : '待機中') + '</small><button class="textbtn" data-del="' + esc(a.id) + '" aria-label="アラートを削除">削除</button></div>').join('') }
function addAlert(p) { if (!(p > 0)) { notice('アラート価格を入力してください'); return } alerts.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), symbol: state.symbol, mode: mode(), p, hit: 0 }); if (!audio) try { audio = new AudioContext() } catch { } saveAlerts() }
q('alertForm').onsubmit = e => { e.preventDefault(); addAlert(+q('alertPrice').value); q('alertPrice').value = '' }; q('alertList').onclick = e => { const id = e.target.dataset.del; if (id) { alerts = alerts.filter(a => a.id !== id); saveAlerts() } };
function checkAlerts() { const key = state.symbol + mode() + LIVE.gen, p = state.stats?.last; if (!Number.isFinite(p)) return; if (key !== lastKey) { lastKey = key; lastPrice = p; return } const a = Math.min(p, lastPrice), b = Math.max(p, lastPrice); lastPrice = p; if (a === b) return; let hit = false; for (const x of mine()) if (!x.hit && x.p >= a && x.p <= b) { x.hit = Date.now(); hit = true; notice(state.symbol + ' が ' + price(x.p) + ' に到達', 'alert'); beep() } if (hit) saveAlerts() }

/* ---------- chart overlays ---------- */
const toggles = { showEvents: 'events', showPrior: 'prior' }, saved = store.get('auctionflow.overlays.v1', {}); for (const id in toggles) { q(id).checked = !!saved[toggles[id]]; q(id).onchange = () => { store.set('auctionflow.overlays.v1', Object.fromEntries(Object.entries(toggles).map(([i, k]) => [k, q(i).checked]))); drawAll() } }
{
  const base = drawChart; drawChart = function () {
    base(); if (!chartInfo || !state.stats) return; const { all, d, plotR, x, y, dx, w } = chartInfo, c = q('chart').getContext('2d'); c.save(); c.beginPath(); c.rect(d.left, d.top, plotR - d.left, d.height); c.clip(); c.font = '11px sans-serif'; c.textAlign = 'left';
    if (q('showPrior').checked) for (const [t, p, col] of priorLevels()) { const yy = y(p); if (yy < d.top || yy > d.bottom) continue; line(c, d.left, crisp(yy), plotR, crisp(yy), col + 'aa', [8, 4]); c.fillStyle = col; c.fillText(t, d.left + 6, yy - 5) }
    if (q('showEvents').checked && dx > 2) { const at = new Map(all.map((b, i) => [b.t, i])), used = new Map(); for (const e of detect()) { const i = at.get(e.t); if (i === undefined) continue; const col = e.side === 'buy' ? C.green : C.red, xx = x(i); if (e.kind === 'stack') { c.fillStyle = col + '30'; const yh = y(e.hi), hh = Math.max(2, y(e.lo) - yh); c.fillRect(xx, yh, Math.min(plotR - xx, dx * 12), hh); c.fillStyle = col; c.fillRect(xx - 1, yh, 2, hh); continue } const below = e.side === 'buy', slot = used.get(e.t + e.side) || 0; used.set(e.t + e.side, slot + 1); const yy = (below ? y(all[i].l) + 12 : y(all[i].h) - 12) + (below ? 1 : -1) * slot * 14; c.fillStyle = col; c.beginPath(); if (e.kind === 'diverge') { const k = below ? -1 : 1; c.moveTo(xx - 5, yy - 4 * k); c.lineTo(xx + 5, yy - 4 * k); c.lineTo(xx, yy + 5 * k) } else if (e.kind === 'absorb') c.arc(xx, yy, 4.5, 0, 7); else c.rect(xx - 4, yy - 4, 8, 8); c.fill() } }
    if (state.flash && Date.now() < state.flash.until) { const i = all.findIndex(b => b.t === state.flash.t); if (i >= 0) { c.fillStyle = '#ffffff1f'; c.fillRect(x(i) - dx / 2 - 2, d.top, dx + 4, d.height) } } c.restore();
    for (const a of mine()) { const yy = y(a.p); if (yy < d.top || yy > d.bottom) continue; line(c, d.left, crisp(yy), plotR, crisp(yy), a.hit ? '#777' : '#f0d28a', [2, 5]); c.fillStyle = a.hit ? '#555' : '#f0d28a'; c.fillRect(d.right, yy - 8, w - d.right, 16); c.fillStyle = a.hit ? '#ddd' : '#1a1405'; c.font = '10px ' + MONO; c.textAlign = 'left'; c.fillText('♪' + price(a.p), d.right + 3, yy + 3.5) }
  }
}
{ const base = render; render = function () { base(); checkAlerts(); if (AF.side === 'events') { renderEvents(); renderAlerts() } else if (q('evNotify').checked && state.view === 'terminal') detect() } }
document.querySelector('[data-side=events]').addEventListener('click', () => { if (state.stats) { renderEvents(); renderAlerts() } });
/* The time cursor continues through the lower panes. */
{ const el = q('subCross'), chart = q('chart'); chart.addEventListener('pointermove', () => { const i = chartInfo, h = state.hover; if (!i || !h || h.x < i.d.left || h.x > i.plotR) { el.style.display = 'none'; return } const p = q('chartPanel').getBoundingClientRect(), r = chart.getBoundingClientRect(), e = q('tvPanes').getBoundingClientRect().height > 1 ? q('tvPanes').getBoundingClientRect() : q('chartPanel').classList.contains('chart-only') ? null : (q('rsiWrap').classList.contains('hidden') ? q('cvdChart') : q('rsiChart')).getBoundingClientRect(); if (!e) { el.style.display = 'none'; return } Object.assign(el.style, { display: 'block', left: r.left - p.left + h.x + 'px', top: r.bottom - p.top + 'px', height: e.bottom - r.bottom + 'px' }) }); chart.addEventListener('pointerleave', () => el.style.display = 'none') }

/* ---------- tape filter ---------- */
q('tapeMin').onchange = () => { state.tapeMin = Math.max(0, +q('tapeMin').value || 0); if (state.stats) renderTape() }; q('tapeMerge').onchange = () => { state.tapeMerge = q('tapeMerge').checked; if (state.stats) renderTape() };

/* ---------- backup ---------- */
const PREFIX = 'auctionflow.'; function dump() { const items = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PREFIX)) items[k] = localStorage.getItem(k) } } catch { } return { app: 'AuctionFlow', version: 1, savedAt: new Date().toISOString(), items } }
window.saveFile = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) };
q('backupBtn').onclick = () => { const d = dump(), n = k => { try { return JSON.parse(d.items[PREFIX + k] || '[]').length } catch { return 0 } }; put('backupInfo', '取引記録 ' + n('journal.v1') + ' 件 · 予定 ' + n('events.v1') + ' 件 · 設定と描画を含む ' + Object.keys(d.items).length + ' 項目'); put('backupError', ''); q('backupText').value = ''; q('settings').close(); q('backupDialog').showModal() };
q('backupSave').onclick = () => saveFile('AuctionFlow_backup_' + new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date()) + '.json', JSON.stringify(dump(), null, 1), 'application/json');
q('backupCopy').onclick = async () => { const t = JSON.stringify(dump()); try { await navigator.clipboard.writeText(t); put('backupError', 'コピーしました') } catch { q('backupText').value = t; q('backupText').select(); put('backupError', '下の欄の内容をコピーしてください') } };
q('backupFile').onchange = async () => { const f = q('backupFile').files[0]; if (f) q('backupText').value = await f.text(); q('backupFile').value = '' };
/* Accepts this app's backup or a plain { "auctionflow.…": value } object exported from the old site. */
q('backupRestore').onclick = async () => { try { const raw = JSON.parse(q('backupText').value), src = raw.items && typeof raw.items === 'object' ? raw.items : raw, items = Object.entries(src).filter(([k]) => k.startsWith(PREFIX)); if (!items.length) throw Error(); if (!await askConfirm(items.length + ' 項目を復元します。同じ項目の現在の内容は置き換わります。', '復元する')) return; for (const [k, v] of items) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); location.reload() } catch (e) { put('backupError', e.name === 'QuotaExceededError' ? 'ブラウザの保存容量が不足しています' : 'AuctionFlowのバックアップとして読み取れません') } };

/* ---------- shortcuts ---------- */
const views = ['markets', 'terminal', 'liquidity', 'flow', 'analysis', 'calendar', 'journal', 'research', 'cosmos'], click = id => q(id).click(), check = id => { q(id).checked = !q(id).checked; q(id).onchange() };
/* TradingView-style keys live in tv.js. Here: Alt+number switches screens, "?" opens this list. */
document.addEventListener('keydown', e => { if (e.target.matches('input,select,textarea') || document.querySelector('dialog[open]')) return; if (e.altKey && /^Digit[1-9]$/.test(e.code)) { e.preventDefault(); setView(views[+e.code.slice(5) - 1]); return } if (e.key === '?') { e.preventDefault(); q('helpDialog').showModal() } });
window.AF_CLICK = click; window.AF_CHECK = check;
q('helpBtn').onclick = () => { q('settings').close(); q('helpDialog').showModal() };

/* ---------- start ---------- */
window.AF_BOOT?.forEach(f => f());
if (!window.AF_CONFIG.network) document.body.classList.add('preview');
/* A quote-only pair with no bars saved yet would open on an empty chart, so start on BTC instead. */
const last = store.get('auctionflow.lastCoin.v1', 'BTC'), ready = last in symbols && isCoin(last) && (srcOf(last) !== 'gmo' || FEEDS.quoteBars(last).length >= 30);
window.AF_CONFIG.start === 'live' ? startLive(ready ? last : 'BTC') : startDemo(window.AF_CONFIG.symbol || 'NQ');
})();
