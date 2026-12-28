'use strict';
/* Shared easing. Only positions are eased; every number shown on screen is the real one. Off when the system asks for reduced motion. */
window.AF_MOTION = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), M = { get on() { return !calm.matches && !document.hidden } }; let at = 0, key = '', shown = null, price = NaN, priceKey = '';
  const k = (dt, ms) => 1 - Math.exp(-dt / ms); let dt = 16; M.k = k;
  M.begin = () => { const n = performance.now(); dt = Math.min(50, n - at || 16); if (n - at > 400) shown = null; at = n };
  const id = () => [state.symbol, state.tf, state.scale, state.mode, state.liveActive, state.imported, !!state.replay].join();
  /* Automatic price range glides to its target instead of jumping while scrolling. */
  M.range = (min, max) => { const n = id(); if (!M.on || !shown || key !== n || (max - min) / (shown[1] - shown[0]) > 6 || (shown[1] - shown[0]) / (max - min) > 6) { key = n; return [min, max] } const f = k(dt, 75), a = shown[0] + (min - shown[0]) * f, b = shown[1] + (max - shown[1]) * f; if (Math.abs(a - min) + Math.abs(b - max) < (max - min) * .0008) return [min, max]; requestDraw(); return [a, b] };
  M.shown = (min, max) => { shown = [min, max] };
  M.last = p => { const n = id(); if (!M.on || priceKey !== n || !Number.isFinite(price) || !shown || Math.abs(p - price) > (shown[1] - shown[0]) * .5) { priceKey = n; return price = p } price += (p - price) * k(dt, 60); if (Math.abs(p - price) < (shown[1] - shown[0]) * .0004) price = p; else requestDraw(); return price };
  M.bars = (all, p) => { const b = all.at(-1); if (!M.on || state.replay || !b || b !== state.rows.at(-1) || p === b.c) return all; const c = Math.max(b.l, Math.min(b.h, p)), out = all.slice(); out[out.length - 1] = { ...b, c }; return out };
  /* One running glide at a time: step(dt) returns false when finished. */
  let run = 0; const stop = M.stop = () => { cancelAnimationFrame(run); run = 0; zoom = null; pan = 0 }; const glide = M.glide = step => { cancelAnimationFrame(run); let t = performance.now(); const go = n => { const d = Math.min(40, Math.max(1, n - t)); t = n; run = step(d) === false ? 0 : requestAnimationFrame(go) }; run = requestAnimationFrame(go) };
  let zoom = null, pan = 0;
  M.zoom = (m, f) => { const lim = z => Math.max(6, Math.min(ZOOM_MAX, z)); if (!M.on) { zoomTo(state.zoom * m, f); return } const to = lim((zoom?.to || state.zoom) * m); zoom = { to, f }; pan = 0; glide(d => { if (!zoom) return false; const z = state.zoom, n = z + (zoom.to - z) * k(d, 55); if (Math.abs(zoom.to - z) < z * .002) { zoomTo(zoom.to, zoom.f); zoom = null; return false } zoomTo(n, zoom.f) }) };
  M.pan = n => { if (!M.on) { state.offset = clampOffset(state.offset + n); requestDraw(); return } pan += n; zoom = null; glide(d => { const s = Math.abs(pan) < .01 ? pan : pan * k(d, 60); state.offset = clampOffset(state.offset + s); pan -= s; requestDraw(); return Math.abs(pan) > 1e-4 }) };
  /* Releasing a drag lets the chart coast. get/set work in the unit being dragged. */
  M.coast = (el, get, set, still) => { let s = [], down = false; el.addEventListener('pointerdown', () => { stop(); down = true; s = [] }, true); el.addEventListener('pointermove', () => { if (!down) return; const n = performance.now(); queueMicrotask(() => { s.push([n, get()]); while (s.length && n - s[0][0] > 90) s.shift() }) }, true); const up = () => { if (!down) return; down = false; const a = s[0], b = s.at(-1); if (!M.on || !a || s.length < 3 || performance.now() - b[0] > 45 || !Number.isFinite(a[1]) || !Number.isFinite(b[1])) return; let v = (b[1] - a[1]) / Math.max(1, b[0] - a[0]); if (Math.abs(v) < still()) return; glide(d => { const was = get(); if (!Number.isFinite(was)) return false; set(was + v * d); v *= Math.exp(-d / 230); if (Math.abs(v) < still() * .25 || get() === was) return false }) }; el.addEventListener('pointerup', up, true); el.addEventListener('pointercancel', () => down = false, true) };
  for (const e of ['keydown', 'wheel']) document.addEventListener(e, () => { if (!zoom && !pan) stop() }, { capture: true, passive: true });
  return M;
})();
AF_MOTION.coast(document.getElementById('chart'), () => state.offset, v => { state.offset = clampOffset(v); requestDraw() }, () => .02 / (chartInfo?.dx || 5));
