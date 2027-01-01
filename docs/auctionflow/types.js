'use strict';
/* Chart types: how bars are painted, price-only charts (Renko, line break, Kagi, point & figure, range), icons and the picker lists.
   Everything here is a pure function of the bars it is given; nothing invents volume or delta. */
window.AF_KIT = (() => {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), vol = b => Math.max(b.actualVolume || 0, b.tot || 0);
  /* id: [name, group, icon path, needs executions/book of the connected symbol] */
  const T = {
    candle: ['ローソク足', 'bars', 'M7 4v3M7 15v5M5 7h4v8H5zM17 3v4M17 16v4M15 7h4v9h-4z'],
    hollow: ['中空ローソク足', 'bars', 'M7 4v3M7 15v5M5 7h4v8H5zM17 3v4M17 16v4M15 7h4v9h-4zM12 9v6'],
    volcandle: ['出来高ローソク足', 'bars', 'M5 6h2v9H5zM10 9h7v8h-7zM20 7h1v8h-1M6 3v3M13.5 5v4M13.5 17v3'],
    heikin: ['平均足', 'bars', 'M4 14h3v5H4zM10 10h3v6h-3zM16 5h3v7h-3zM17.5 3v2M11.5 8v2'],
    bar: ['バー', 'bars', 'M7 4v15M7 15H4M7 7h3M16 5v15M16 17h-3M16 8h3'],
    highlow: ['高値−安値', 'bars', 'M6 6v12M11 4v11M16 8v11M20 5v10'],
    line: ['ライン', 'bars', 'M3 16l5-6 4 4 8-9'],
    markers: ['点つきライン', 'bars', 'M4 16l5-6 4 4 7-8M4 16h.01M9 10h.01M13 14h.01M20 6h.01'],
    step: ['ステップライン', 'bars', 'M3 17h5v-5h5V8h7V4'],
    area: ['エリア', 'bars', 'M3 15l5-5 4 4 8-9v14H3z'],
    hlcarea: ['HLCエリア', 'bars', 'M3 12l5-5 4 3 8-7M3 19l5-5 4 3 8-7M3 15.5l5-5 4 3 8-7'],
    baseline: ['ベースライン', 'bars', 'M3 12h18M3 15l4-7 5 9 4-10 5 6'],
    columns: ['カラム', 'bars', 'M5 19v-6M9 19V9M13 19v-8M17 19V5M21 19v-9'],
    renko: ['レンコ', 'price', 'M3 15h5v4H3zM8 11h5v4H8zM13 7h5v4h-5zM18 11h3v4h-3z'],
    linebreak: ['新値足', 'price', 'M4 12h3v7H4zM9 8h3v6H9zM14 4h3v6h-3zM19 7h2v9h-2z'],
    kagi: ['カギ足', 'price', 'M5 19V8h5v8h5V4h5v9'],
    pnf: ['ポイント＆フィギュア', 'price', 'M4 5l4 4M8 5L4 9M4 13l4 4M8 13l-4 4M16 9a2 2 0 100-4 2 2 0 000 4zM16 17a2 2 0 100-4 2 2 0 000 4z'],
    range: ['レンジ足', 'price', 'M5 5v6M5 5h3M5 11h3M11 9v6M11 9h3M11 15h3M17 6v6M17 6h3M17 12h3'],
    tickbar: ['ティック足', 'price', 'M5 8h3v8H5zM6.5 5v3M6.5 16v3M11 6h3v8h-3zM17 9h3v8h-3zM18.5 6v3M12.5 14v4', 1],
    volbar: ['出来高足', 'price', 'M5 5h3v7H5zM11 8h3v7h-3zM17 4h3v7h-3zM5 19h3M11 19h3M17 19h3', 1],
    footprint: ['Footprint', 'flow', 'M4 5h7v4H4zM13 5h7v4h-7zM4 11h7v4H4zM13 11h7v4h-7zM4 17h7v3H4zM13 17h7v3h-7z', 1],
    tpo: ['TPO（滞在時間）', 'flow', 'M4 4h5M4 7h9M4 10h15M4 13h11M4 16h7M4 19h4', 1],
    svp: ['日別の出来高分布', 'flow', 'M4 4v16M4 6h5M4 10h9M4 14h6M14 4v16M14 8h4M14 12h6M14 16h3'],
    heat: ['Liquidityマップ', 'flow', 'M3 7h7M12 7h9M3 11h11M17 11h4M3 15h5M10 15h11M3 19h18', 1],
    dom: ['板（DOM）', 'flow', 'M12 4v16M4 6h6M7 10h3M5 14h5M8 18h2M14 6h4M14 10h6M14 14h3M14 18h5', 1],
    delta: ['出来高とデルタ', 'flow', 'M3 12h18M6 12V6M10 12v5M14 12V4M18 12v7', 1],
    brief: ['状況まとめ', 'flow', 'M5 5h14v14H5zM8 9h8M8 12h8M8 15h5', 1],
    cvd: ['CVD（累積デルタ）', 'flow', 'M5 18v-5M5 13h3v5H5M10 9h3v6h-3zM15 5h3v6h-3zM11.5 7v2M16.5 3v2', 1]
  };
  const groups = [['bars', 'チャート'], ['price', '値動きだけで作る足'], ['flow', 'Order Flow']], isBars = k => T[k]?.[1] === 'bars', icon = p => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + p + '"/></svg>';

  /* ---------- painting bars ---------- */
  function heikin(rows) { let o, c; return rows.map(r => { const cc = (r.o + r.h + r.l + r.c) / 4, oo = o === undefined ? (r.o + r.c) / 2 : (o + c) / 2; o = oo; c = cc; return { ...r, o: oo, c: cc, h: Math.max(r.h, oo, cc), l: Math.min(r.l, oo, cc) } }) }
  const path = (c, all, x, f) => { c.beginPath(); all.forEach((b, i) => i ? c.lineTo(x(i), f(b)) : c.moveTo(x(i), f(b))) };
  /* Returns false for the classic types, which the original painter draws. */
  function paint(type, c, all, x, y, dx, d, pal) {
    if (type === 'markers') { path(c, all, x, b => y(b.c)); c.strokeStyle = pal.up; c.lineWidth = 1.6; c.lineJoin = 'round'; c.stroke(); if (dx > 5) { c.fillStyle = pal.up; const r = clamp(dx * .22, 1.6, 3.6); for (let i = 0; i < all.length; i++) { c.beginPath(); c.arc(x(i), y(all[i].c), r, 0, 7); c.fill() } } return true }
    if (type === 'hlcarea') { path(c, all, x, b => y(b.h)); for (let i = all.length; i--;) c.lineTo(x(i), y(all[i].c)); c.closePath(); c.fillStyle = pal.up + '2b'; c.fill(); path(c, all, x, b => y(b.l)); for (let i = all.length; i--;) c.lineTo(x(i), y(all[i].c)); c.closePath(); c.fillStyle = pal.down + '2b'; c.fill(); for (const [k, col, w] of [['h', pal.up, 1], ['l', pal.down, 1], ['c', pal.text, 1.8]]) { path(c, all, x, b => y(b[k])); c.strokeStyle = col; c.lineWidth = w; c.stroke() } return true }
    if (type === 'baseline') { const mid = baseOf(all), ym = y(mid), n = all.length; for (const up of [true, false]) { c.save(); c.beginPath(); up ? c.rect(d.left, d.top, d.width, Math.max(0, ym - d.top)) : c.rect(d.left, ym, d.width, Math.max(0, d.bottom - ym)); c.clip(); path(c, all, x, b => y(b.c)); c.strokeStyle = up ? pal.up : pal.down; c.lineWidth = 1.8; c.lineJoin = 'round'; c.stroke(); c.lineTo(x(n - 1), ym); c.lineTo(x(0), ym); c.closePath(); c.fillStyle = (up ? pal.up : pal.down) + '2e'; c.fill(); c.restore() } line(c, d.left, crisp(ym), d.right, crisp(ym), pal.text + '99', [3, 4]); return true }
    if (type === 'columns') { const w = Math.max(1, dx * .72); for (let i = 0; i < all.length; i++) { const p = all[i - 1]?.c ?? all[i].o; c.fillStyle = all[i].c >= p ? pal.up : pal.down; const t = y(all[i].c); c.fillRect(x(i) - w / 2, t, w, d.bottom - t) } return true }
    if (type === 'highlow') { const w = Math.max(1, Math.min(22, dx * .62)), text = dx > 46; for (let i = 0; i < all.length; i++) { const b = all[i], t = y(b.h), h = Math.max(1, y(b.l) - t); c.fillStyle = b.c >= b.o ? pal.up : pal.down; c.fillRect(x(i) - w / 2, t, w, h); if (text) { c.fillStyle = pal.text; c.textAlign = 'center'; c.font = '10px ' + MONO; c.fillText(price(b.h), x(i), t - 4); c.fillText(price(b.l), x(i), t + h + 11) } } return true }
    if (type === 'volcandle') { let m = 0; for (const b of all) m = Math.max(m, vol(b)); const full = Math.max(1, Math.min(60, dx * .94)); for (let i = 0; i < all.length; i++) { const b = all[i], up = b.c >= b.o, X = x(i), w = Math.max(1, m ? full * (.12 + .88 * vol(b) / m) : full * .5), t = Math.min(y(b.o), y(b.c)); c.fillStyle = up ? pal.upWick : pal.downWick; c.fillRect(Math.round(X), y(b.h), 1, Math.max(1, y(b.l) - y(b.h))); c.fillStyle = up ? pal.up : pal.down; c.fillRect(X - w / 2, t, w, Math.max(1, Math.abs(y(b.o) - y(b.c)))) } return true }
    return false;
  }
  const baseOf = all => { let lo = Infinity, hi = -Infinity; for (const b of all) { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h) } return (lo + hi) / 2 };

  /* ---------- price-only charts ---------- */
  /* One box size for the whole chart, from the average true range of the closed bars, so bricks never move afterwards. */
  function boxOf(rows, tick, n = 14) { const r = rows.slice(0, -1); if (r.length < 3) return tick; let s = 0, k = 0; for (let i = Math.max(1, r.length - 200); i < r.length; i++) { s += Math.max(r[i].h - r[i].l, Math.abs(r[i].h - r[i - 1].c), Math.abs(r[i].l - r[i - 1].c)); k++ } return niceStep(Math.max(tick, s / k), tick) }
  /* Closing prices. A new brick needs one full box beyond the last one; a reversal needs two. */
  function renko(rows, box) { const out = []; if (!rows.length) return out; let base = Math.round(rows[0].c / box) * box, dir = 0; const e = box * 1e-7; for (const r of rows) for (let guard = 0; guard < 4000; guard++) { const up = dir >= 0 ? base + box : base + 2 * box, dn = dir <= 0 ? base - box : base - 2 * box; if (r.c >= up - e) { const o = up - box; out.push({ t: r.t, o, c: up, h: up, l: o }); base = up; dir = 1 } else if (r.c <= dn + e) { const o = dn + box; out.push({ t: r.t, o, c: dn, h: o, l: dn }); base = dn; dir = -1 } else break } return out }
  /* A reversal must close beyond the extreme of the last n lines. */
  function lineBreak(rows, n = 3) { const out = []; let first; for (const r of rows) { if (!out.length) { if (first === undefined) { first = r.c; continue } if (r.c === first) continue; out.push({ t: r.t, o: first, c: r.c, h: Math.max(first, r.c), l: Math.min(first, r.c) }); continue } const a = out.at(-1), back = out.slice(-n), hi = Math.max(...back.map(b => b.h)), lo = Math.min(...back.map(b => b.l)), up = a.c > a.o; let o; if (r.c > a.h && (up || r.c > hi)) o = a.h; else if (r.c < a.l && (!up || r.c < lo)) o = a.l; else if (r.c > hi) o = a.o; else if (r.c < lo) o = a.o; else continue; out.push({ t: r.t, o, c: r.c, h: Math.max(o, r.c), l: Math.min(o, r.c) }) } return out }
  /* Turns after a move of `rev` against the line. Thick above the previous shoulder, thin below the previous waist. */
  function kagi(rows, rev) { if (rows.length < 2) return []; const pts = []; let dir = 0, a = rows[0].c, ext = a, t = rows[0].t; for (const r of rows) { const p = r.c; if (!dir) { if (Math.abs(p - a) >= rev) { dir = Math.sign(p - a); ext = p; t = r.t } continue } if ((p - ext) * dir > 0) { ext = p; t = r.t } else if ((ext - p) * dir >= rev) { pts.push({ t, from: a, to: ext, dir }); a = ext; dir = -dir; ext = p; t = r.t } } if (dir) pts.push({ t, from: a, to: ext, dir }); let thick = pts[0]?.dir > 0; pts.forEach((s, i) => { const p = pts[i - 1]; s.start = thick; s.turn = NaN; if (p) { const key = s.dir > 0 ? Math.max(p.from, p.to) : Math.min(p.from, p.to); if (s.dir > 0 && !thick && s.to > key) { s.turn = key; thick = true } else if (s.dir < 0 && thick && s.to < key) { s.turn = key; thick = false } } s.end = thick; s.o = s.from; s.c = s.to; s.h = Math.max(s.from, s.to); s.l = Math.min(s.from, s.to) }); return pts }
  /* High/low method with a reversal of `rev` boxes. */
  function pnf(rows, box, rev = 3) { const F = v => Math.floor(v / box + 1e-7), L = v => Math.ceil(v / box - 1e-7), out = []; let col = null; for (const r of rows) { const hi = F(r.h), lo = L(r.l); if (!col) { if (hi <= lo && hi < lo) continue; const up = r.c >= r.o; col = { up, a: up ? hi : lo, top: hi, bot: Math.min(lo, hi), t: r.t }; out.push(col); continue } if (col.up) { if (hi > col.top) col.top = hi; else if (lo <= col.top - rev) { col = { up: false, top: col.top - 1, bot: lo, t: r.t }; out.push(col) } } else { if (lo < col.bot) col.bot = lo; else if (hi >= col.bot + rev) { col = { up: true, bot: col.bot + 1, top: hi, t: r.t }; out.push(col) } } } return out.map(k => ({ ...k, o: (k.up ? k.bot : k.top) * box, c: (k.up ? k.top : k.bot) * box, h: (k.top + .5) * box, l: (k.bot - .5) * box, n: k.top - k.bot + 1 })) }
  /* Every finished bar spans exactly `size`. Uses each execution when given; otherwise the path open → nearer extreme → other extreme → close. */
  function range(src, size, exact) { const out = []; let b = null; const e = size * 1e-7; const push = (p, t, q = 0, side) => { if (!b) out.push(b = { t, o: p, h: p, l: p, c: p, tot: 0, delta: 0 }); for (let g = 0; g < 4000; g++) { if (p > b.l + size + e) { b.h = b.c = b.l + size; const o = b.c; out.push(b = { t, o, h: o, l: o, c: o, tot: 0, delta: 0 }) } else if (p < b.h - size - e) { b.l = b.c = b.h - size; const o = b.c; out.push(b = { t, o, h: o, l: o, c: o, tot: 0, delta: 0 }) } else break } if (p > b.h) b.h = p; if (p < b.l) b.l = p; b.c = p; b.tot += q; b.delta += side === 'buy' ? q : side === 'sell' ? -q : 0 }; if (exact) for (const x of src) push(x.p, x.t, x.q, x.side); else for (const r of src) for (const p of r.h - r.o < r.o - r.l ? [r.o, r.h, r.l, r.c] : [r.o, r.l, r.h, r.c]) push(p, r.t); return out }

  /* ---------- volume at price from bars ---------- */
  /* Executions where the bar has them; otherwise the bar's volume is spread evenly over its range (an estimate). */
  function volumeAt(bars, step) { const m = new Map(); let est = false; const add = (k, v, d) => { const r = m.get(k); if (r) { r.v += v; r.d += d } else m.set(k, { k, p: k * step, v, d }) }; for (const b of bars) { if (b.trades?.length && !b.historical) { for (const t of b.trades) add(Math.round(t.p / step), t.q, t.side === 'buy' ? t.q : t.side === 'sell' ? -t.q : 0); continue } const v = vol(b); if (!v) continue; est = true; const a = Math.round(b.l / step), z = Math.round(b.h / step), q = v / (z - a + 1); for (let k = a; k <= z; k++) add(k, q, 0) } const rows = [...m.values()].sort((x, y) => x.k - y.k); if (!rows.length) return null; const va = valueArea(rows, state.va / 100); let max = 0; for (const r of rows) max = Math.max(max, r.v); return { rows, max, est, poc: rows[va.poc].p, val: rows[va.lo].p, vah: rows[va.hi].p } }

  return { T, groups, isBars, icon, vol, heikin, paint, boxOf, renko, lineBreak, kagi, pnf, range, volumeAt, baseOf };
})();
{ const base = drawBars; drawBars = function (c, all, x, y, dx, d, pal) { if (!AF_KIT.paint(state.chartType, c, all, x, y, dx, d, pal)) base(c, all, x, y, dx, d, pal) } }
