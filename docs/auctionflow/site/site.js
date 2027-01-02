'use strict';
/* Set the price and checkout address here when sales open. Until then the button explains that it is not ready. */
const EN = document.documentElement.lang === 'en', T = (ja, en) => EN ? en : ja;
const SITE = { price: '', unit: T('/ 月', '/ month'), checkout: '',
  /* Address of the sign-up form and of the community. Both stay closed while empty. */
  register: '', community: '' };
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), SC = window.SCENE; document.documentElement.classList.add('js'); if (!SC) document.documentElement.classList.add('flat');
if (SITE.price) { $('amount').textContent = SITE.price + ' ' + SITE.unit; $('buyNote').textContent = '' } if (SITE.checkout) $('buy').textContent = T('購入する', 'Buy');
if (SITE.register) $('join').textContent = T('先行登録する', 'Join early access'); if (SITE.community) { $('club').href = SITE.community; $('club').hidden = false }
$('join').onclick = () => { if (SITE.register) window.open(SITE.register, '_blank', 'noopener'); else $('buyNote').textContent = T('先行登録の受付は準備中です。始まったら、このページから登録できます。', 'Early access is not open yet. You will be able to join from this page.') };
$('buy').onclick = () => { if (SITE.checkout) location.href = SITE.checkout; else $('buyNote').textContent = T('販売はまだ始まっていません。受付を始めるときに、このページでお知らせします。', 'Sales are not open yet. We will announce it on this page.') };

/* Small labels that stay on the 3D picture: [scene, text, point] */
const TAGS = [[2, 'Selling Pressure', [-.95, .5, 0]], [2, 'Buying Pressure', [.95, .62, 0]], [3, T('大きな注文', 'Large orders'), [.95, .42, -.3]], [3, T('価格が通った道', 'Path of price'), [.02, -.5, 1.3]], [4, T('最も取引された価格', 'Most traded price'), [0, .24, 0]], [5, T('いまの価格', 'Current price'), [0, .36, 0]]].map(([s, t, p]) => { const e = document.createElement('span'); e.textContent = t; $('tags').append(e); return { s, p, e } });
const secs = [...document.querySelectorAll('[data-scene]')], track = $('track'), figs = [...track.children], lit = [...$('lit').children], band = document.querySelector('.band'), screens = $('screens'), copies = [...document.querySelectorAll('.scene:not(.last) .copy')], bar = document.querySelector('.bar'); let marks = [], shown = 0, run = 0, last = '', before = 0;
function measure() {
  const wide = innerWidth > 820 && innerHeight > 520, vh = innerHeight; track.style.transform = ''; run = wide ? Math.max(0, track.scrollWidth - innerWidth) : 0; screens.style.setProperty('--run', run + 'px');
  marks = secs.map(s => { const r = s.getBoundingClientRect(), y = r.top + scrollY, k = +s.dataset.scene; return { k, a: k ? y - vh * .1 : 0, b: k === 7 ? 1e9 : y + Math.max(0, r.height - vh * .96) } });
}
/* A picture holds while its text is pinned and re-forms while the page moves to the next one. */
function progress(y) { for (let i = 0; i < marks.length; i++) { const m = marks[i], q = marks[i - 1]; if (y < m.a) return q ? q.k + (m.k - q.k) * clamp((y - q.b) / Math.max(1, m.a - q.b), 0, 1) : m.k; if (y <= m.b) return m.k } return 7 }
/* One chart divides into three, six and twelve as the page moves. Each chart keeps its place in the list; only its frame changes. */
const box = $('wall'), cells = [...box.children], split = $('layouts'); let wallKey = ''; const grid = (cols, rows, ids) => Object.fromEntries(ids.map((id, i) => [id, [i % cols / cols, Math.floor(i / cols) / rows, 1 / cols, 1 / rows]]));
const WIDE = [{ 0: [0, 0, 1, 1] }, { 0: [0, 0, .62, 1], 1: [.62, 0, .38, .5], 2: [.62, .5, .38, .5] }, grid(3, 2, [0, 1, 3, 4, 2, 5]), grid(4, 3, [0, 1, 3, 6, 4, 2, 5, 7, 8, 9, 10, 11])], TALL = [{ 0: [0, 0, 1, 1] }, { 0: [0, 0, 1, .56], 1: [0, .56, .5, .44], 2: [.5, .56, .5, .44] }, grid(2, 3, [0, 3, 1, 2, 4, 5])];
function wall(still) {
  const r = split.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return; const S = innerWidth > 820 || innerWidth > innerHeight ? WIDE : TALL, n = S.length - 1, u = clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1) * (n + .45), k = Math.min(n, Math.floor(u)), f = k === n ? 0 : clamp((u - k - .38) / .62, 0, 1), e = still ? Math.round(f) : f * f * (3 - 2 * f), key = S.length + '|' + k + '|' + e.toFixed(4); if (key === wallKey) return; wallKey = key;
  cells.forEach((c, i) => { const at = s => { if (s[i]) return s[i]; const z = (S[k + 1] || S[k])[i]; return z ? z[1] + z[3] > .99 && !(z[0] + z[2] > .99) ? [z[0], 1, z[2], 0] : [1, z[1], 0, z[3]] : null }, a = at(S[k]), b = k < n ? at(S[k + 1]) : a; c.hidden = !a || !b; if (c.hidden) return; const v = a.map((x, j) => x + (b[j] - x) * e); ['left', 'top', 'width', 'height'].forEach((p, j) => c.style[p] = (v[j] * 100).toFixed(3) + '%'); c.classList.toggle('thin', v[2] < .12 || v[3] < .12) })
}
new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); for (const i of box.querySelectorAll('img')) i.src = i.dataset.src } }, { rootMargin: '150% 0px' }).observe(split);
function paint(t) {
  const target = progress(scrollY), still = !SC || SC.still; shown = still ? target : shown + (target - shown) * (1 - Math.exp(-Math.min(200, t - before) / 130)); if (Math.abs(target - shown) < .0005) shown = target; before = t;
  const rr = screens.getBoundingClientRect(); if (rr.top < innerHeight && rr.bottom > 0) { if (run) track.style.transform = 'translateX(' + -clamp(-rr.top, 0, run) + 'px)'; for (const f of figs) { const r = f.getBoundingClientRect(), d = clamp((r.left + r.width / 2 - innerWidth / 2) / innerWidth, -1, 1); if (run && !still) f.style.setProperty('--r', d * -24 + 'deg'); f.style.setProperty('--l', (1 - clamp(Math.abs(d) * .75, 0, .6)).toFixed(3)) } }
  for (const c of copies) { const b = c.getBoundingClientRect().bottom / innerHeight; if (b > -.5) c.style.opacity = clamp((b - .68) / .26, 0, 1).toFixed(3) }
  bar.classList.toggle('solid', target > 5.9 && target < 6.9);
  for (const e of lit) { const r = e.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) e.style.setProperty('--o', (.12 + .88 * (1 - clamp(Math.abs((r.top + r.height / 2) / innerHeight - .5) * 3.4 - .35, 0, 1))).toFixed(3)) }
  { const r = band.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight && !still) band.firstElementChild.style.transform = 'translateX(' + (-clamp(1 - r.bottom / (innerHeight + r.height), 0, 1) * Math.max(0, band.firstElementChild.scrollWidth - innerWidth)).toFixed(1) + 'px)' }
  wall(still); const key = shown + '|' + innerWidth + innerHeight; if (SC && !(still && key === last) && !document.hidden) { const v = SC.draw(shown, t); if (!still || document.fonts.status === 'loaded') last = key; for (const g of TAGS) { const on = Math.abs(shown - g.s) < .02; g.e.classList.toggle('show', on); if (on) { const [x, y] = SC.spot(g.p, v.i === g.s ? v.ya : v.yb); g.e.style.transform = `translate(${clamp(x, 8, innerWidth - g.e.offsetWidth - 8).toFixed(1)}px,${(y - 62).toFixed(1)}px)` } } } requestAnimationFrame(paint)
}
{ const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('on')), { threshold: .6 }); document.querySelectorAll('.copy').forEach(c => io.observe(c)) }
measure(); addEventListener('resize', measure); addEventListener('load', measure); document.fonts?.ready.then(measure); new ResizeObserver(measure).observe($('faq')); shown = progress(scrollY); requestAnimationFrame(paint);
/* opened with a link to one part: the sideways gallery makes the page longer after the browser has jumped, so jump again */
{ const go = () => { const e = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (e && !moved) { e.scrollIntoView({ behavior: 'instant' }); shown = progress(scrollY) } }; let moved = false; for (const k of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(k, () => moved = true, { once: true, passive: true }); go(); addEventListener('load', go); document.fonts?.ready.then(() => { measure(); go() }) }
track.addEventListener('keydown', e => { if (!run || !['ArrowRight', 'ArrowLeft'].includes(e.key)) return; e.preventDefault(); scrollBy({ top: (e.key === 'ArrowRight' ? 1 : -1) * innerWidth * .6 }) });
