'use strict';
/* Shared 3D helpers. World: x right, y up, z away from the viewer; all roughly within -1…1. */
window.AF_SPACE = (() => {
  const cam = (w, h, o) => { const cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), D = o.dist || 4.2; return (x, y, z) => { const X = x * cy + z * sy, Z = z * cy - x * sy, d = D / (D + Z * cp - y * sp); return { x: o.cx + X * d * o.scale, y: o.cy - (y * cp + Z * sp) * d * o.scale, d } } };
  /* Camera sized so that all given points stay inside the padded canvas (zoom enlarges from the middle). */
  const fit = (w, h, o, pts, pad) => { const u = cam(w, h, { ...o, scale: 1, cx: 0, cy: 0 }); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const p of pts) { const s = u(...p); x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y) } const [T, R, B, L] = pad, scale = Math.min((w - L - R) / (x1 - x0), (h - T - B) / (y1 - y0)) * (o.zoom || 1); return cam(w, h, { ...o, scale, cx: L + (w - L - R) / 2 - (x0 + x1) / 2 * scale, cy: T + (h - T - B) / 2 - (y0 + y1) / 2 * scale }) };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = (c, a = 1) => 'rgba(' + c.join() + ',' + a + ')';
  /* Smooth curve through equally spaced values, never above or below its neighbours. */
  const smooth = (v, k) => { const o = new Float64Array((v.length - 1) * k + 1); for (let i = 0; i < v.length - 1; i++) for (let j = 0; j < k; j++) { const t = j / k, u = t * t * (3 - 2 * t); o[i * k + j] = v[i] + (v[i + 1] - v[i]) * u } o[o.length - 1] = v.at(-1); return o };
  return { cam, fit, rgb, mix, css, smooth };
})();
