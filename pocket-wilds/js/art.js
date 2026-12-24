// =====================================================================
// Pixel-art toolkit: draw on small canvases, then hard-edge and outline.
// =====================================================================
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function e(x, cx, cy, rx, ry, col, rot = 0) { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, Math.max(.5, rx), Math.max(.5, ry), rot, 0, TAU); x.fill(); }
function shade(x, cx, cy, rx, ry, main, dark, rot = 0) { e(x, cx, cy, rx, ry, dark, rot); e(x, cx - .8, cy - 1, rx - 1, ry - 1, main, rot); }
function poly(x, col, ...p) { x.fillStyle = col; x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); x.fill(); }
function r(x, X, Y, w, h, col) { x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), w, h); }
function outline(a, w, h, rgb) {
  const add = [];
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
    const i = (y * w + X) * 4;
    if (a[i + 3]) continue;
    if ((X > 0 && a[i - 1]) || (X < w - 1 && a[i + 7]) || (y > 0 && a[i - w * 4 + 3]) || (y < h - 1 && a[i + w * 4 + 3])) add.push(i);
  }
  for (const i of add) { a[i] = rgb[0]; a[i + 1] = rgb[1]; a[i + 2] = rgb[2]; a[i + 3] = 255; }
}
function finish(c, { dark = true, white = false, edge = [38, 26, 34] } = {}) {
  const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 3; i < a.length; i += 4) a[i] = a[i] < 110 ? 0 : 255;
  if (dark) outline(a, c.width, c.height, edge);
  if (white) outline(a, c.width, c.height, [255, 255, 255]);
  x.putImageData(d, 0, 0);
  return c;
}
function draw(w, h, fn, opts) { const c = canvas(w, h); fn(c.getContext('2d'), w, h); return finish(c, opts); }

// ---------- starters (front + back views) ----------
const PAL = {
  fire: { main: '#f07a2a', dark: '#bf4a1c', belly: '#f6d9a8', acc: '#ffd23a', acc2: '#e2321e' },
  water: { main: '#4a8fe0', dark: '#2c5aa8', belly: '#dcefff', acc: '#8fe6f4', acc2: '#2a3f8a' },
  grass: { main: '#5cae4a', dark: '#357a2e', belly: '#ece6ac', acc: '#a6e05a', acc2: '#ef6f94' },
};
const TAILS = {
  fire(x, C, tx, ty, k, st) {
    shade(x, tx, ty, 4 * k, 7 * k, C.main, C.dark, .25);
    e(x, tx - 1, ty + 1, 2 * k, 3.5 * k, C.belly, .25);
    poly(x, C.acc2, tx - 4 * k, ty - 4 * k, tx - 1, ty - 11 * k - st * 2, tx + 1, ty - 7 * k, tx + 4 * k, ty - 10 * k - st, tx + 4 * k, ty - 3 * k);
    poly(x, C.acc, tx - 2 * k, ty - 5 * k, tx, ty - 9 * k - st, tx + 2.5 * k, ty - 5 * k);
  },
  water(x, C, tx, ty, k, st) {
    shade(x, tx, ty + 2, 2.6 * k, 6.5 * k, C.main, C.dark, .5);
    poly(x, C.acc, tx + 1, ty - 4 * k, tx + 6 * k, ty - 1, tx + 2, ty + 3);
    if (st) e(x, tx + 3, ty + 7 * k, 3 * k, 1.8 * k, C.acc, -.3);
  },
  grass(x, C, tx, ty, k, st) {
    e(x, tx + 1, ty, 3.2 * k, 7.5 * k, C.acc, .45);
    x.strokeStyle = C.dark; x.lineWidth = 1; x.beginPath(); x.moveTo(tx - 2 * k, ty + 6 * k); x.lineTo(tx + 3 * k, ty - 6 * k); x.stroke();
    if (st > 1) e(x, tx + 4 * k, ty + 3 * k, 2.2 * k, 5 * k, C.main, 1);
  },
};
const HEADS = {
  fire(x, C, cx, hY, hR, st, back, layer) {
    if (layer === 'behind') {
      for (const s of [-1, 1]) {
        poly(x, C.dark, cx + s * hR * .35, hY - hR * .55, cx + s * hR * 1.05, hY - hR * (1.55 + st * .1), cx + s * hR * .95, hY - hR * .1);
        if (!back) poly(x, '#3a1f1a', cx + s * hR * .5, hY - hR * .5, cx + s * hR * .95, hY - hR * 1.25, cx + s * hR * .85, hY - hR * .25);
      }
    } else {
      const t = hY - hR + 1;
      poly(x, C.acc2, cx - 4, t + 2, cx - 2, t - 5 - st * 2, cx, t - 1, cx + 2, t - 7 - st * 2, cx + 4, t + 2);
      poly(x, C.acc, cx - 2, t + 1, cx + 1, t - 4 - st, cx + 3, t + 1);
    }
  },
  water(x, C, cx, hY, hR, st, back, layer) {
    if (layer === 'behind') { for (const s of [-1, 1]) shade(x, cx + s * hR * .78, hY - hR * .72, 2.4, 2.4, C.main, C.dark); }
    else {
      e(x, cx, hY - hR - .5, 2.6 + st * .5, 2.6 + st * .5, C.acc);
      poly(x, C.acc, cx - 2.2 - st * .5, hY - hR - 1, cx, hY - hR - 6 - st * 2, cx + 2.2 + st * .5, hY - hR - 1);
      if (st) for (const s of [-1, 1]) poly(x, C.acc, cx + s * hR * .9, hY, cx + s * (hR + 4 + st), hY - 2, cx + s * hR * .9, hY + 3);
    }
  },
  grass(x, C, cx, hY, hR, st, back, layer) {
    if (layer === 'behind') { for (const s of [-1, 1]) e(x, cx + s * hR * .95, hY - 1, 2.2, 3.6 + st, C.acc, s * .5); }
    else {
      r(x, cx, hY - hR - 3, 1, 4, C.dark);
      e(x, cx - 3, hY - hR - 3, 3.6 + st * .4, 1.7, C.acc, -.55);
      e(x, cx + 3.5, hY - hR - 3.5, 3.6 + st * .4, 1.7, C.acc, .55);
      if (st > 1) { e(x, cx, hY - hR - 6, 2.8, 2.8, C.acc2); r(x, cx - 1, hY - hR - 7, 2, 2, '#ffe36e'); }
    }
  },
};
function face(x, cx, hY, hR, st, C) {
  const ex = hR * .42, ey = hY + hR * .02;
  e(x, cx, ey + 3.2, hR * .42, hR * .27, C.belly);
  for (const s of [-1, 1]) {
    const X = Math.round(cx + s * ex - 1), Y = Math.round(ey - 2);
    if (st === 0) { r(x, X, Y, 2, 4, '#1b1220'); r(x, X, Y, 1, 1, '#ffffff'); }
    else { r(x, X - (s < 0 ? 1 : 0), Y + 1, 3, 3, '#1b1220'); r(x, X, Y + 1, 1, 1, '#ffffff'); r(x, X - (s < 0 ? 1 : 0), Y - (st > 1 ? 1 : 0), 3, 1, C.dark); }
    r(x, cx + s * (ex + 2) - 1, ey + 2, 2, 1, '#f29a9a');
  }
  r(x, cx - 1, ey + 3, 3, 1, '#1b1220');
  if (st === 0) r(x, cx, ey + 4, 1, 1, '#c2404a'); else r(x, cx + 1, ey + 4, 1, 1, '#ffffff');
}
function drawStarter(type, st, back) {
  const c = canvas(48), x = c.getContext('2d'), C = PAL[type], k = [1, 1.16, 1.32][st];
  const cx = 24, gy = 44;
  const legH = st ? 4 * k : 2.5, bRx = 5.4 * k, bRy = st ? 6.4 * k : 5 * k;
  const bY = gy - legH - bRy + 1, hR = st ? 6.6 * k * .92 : 8, hY = bY - bRy - hR * .5;
  const tail = () => TAILS[type](x, C, back ? cx + 2 : cx + bRx + 3 * k, bY - (back ? 0 : 1), k, st);
  if (!back) tail();
  for (const s of [-1, 1]) shade(x, cx + s * bRx * .55, gy - legH / 2 - 1, 2.3 * k, legH / 2 + 1.3, C.main, C.dark);
  shade(x, cx, bY, bRx, bRy, C.main, C.dark);
  if (!back) e(x, cx - .5, bY + 1, bRx * .62, bRy * .72, C.belly);
  if (st) for (const s of [-1, 1]) shade(x, cx + s * (bRx + .5), bY - bRy * .15, 1.9 * k, 3.1 * k, C.main, C.dark, s * .3);
  HEADS[type](x, C, cx, hY, hR, st, back, 'behind');
  shade(x, cx, hY, hR * 1.1, hR, C.main, C.dark);
  HEADS[type](x, C, cx, hY, hR, st, back, 'front');
  if (!back) face(x, cx, hY, hR, st, C);
  if (back) tail();
  return finish(c, { white: true });
}

// ---------- wild monsters from the Mons 24 sheet ----------
function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hsl2rgb(h, s, l) {
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t % 1 + 1) % 1; return 255 * (t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p); };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}
// The sheet is mostly warm oranges, so a hue swing around orange gives believable water/grass/rock variants.
const TINT = { water: [.57, .95, 1], grass: [.28, .95, 1.02], rock: [.09, .2, .98] };
function recolor(c, tint) {
  const [hue, sm, lm] = TINT[tint], x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3]) continue;
    const [h, s, l] = rgb2hsl(a[i], a[i + 1], a[i + 2]);
    const dh = ((h - .08 + .5) % 1 + 1) % 1 - .5;
    const [R, G, B] = hsl2rgb(hue + dh * .5, s * sm, Math.min(1, l * lm));
    a[i] = R; a[i + 1] = G; a[i + 2] = B;
  }
  x.putImageData(d, 0, 0);
}
let SHEET;
const cellOf = id => [id < 16 ? id % 8 : id - 12, id < 8 ? 0 : id < 16 ? 1 : 2];
function monFrames(id, tint) {
  const [col, row] = cellOf(id);
  return [0, 1, 2, 3].map(f => {
    const c = canvas(28), x = c.getContext('2d');
    x.drawImage(SHEET, col * 24, f * 72 + row * 24, 24, 24, 2, 2, 24, 24);
    if (tint) recolor(c, tint);
    return finish(c, { edge: [30, 22, 30] });
  });
}

// ---------- per-partner art styles ----------
// A style swings the art's base hue (base) to a new hue (h), keeps part of the original hue spread (k) and scales
// saturation (s, plus sa) and lightness (l, plus la). Outlines and white glints stay as drawn.
function restylePx(R, G, B, T) {
  const [h, s, l] = rgb2hsl(R, G, B);
  if (l < .2 || (s < .12 && l > .9)) return null;
  const dh = ((h - T.base + .5) % 1 + 1) % 1 - .5;
  return hsl2rgb(T.h + dh * (T.k ?? .5), clamp(s * (T.s ?? 1) + (T.sa || 0), 0, 1), clamp(l * (T.l ?? 1) + (T.la || 0), 0, 1));
}
function restyle(src, T) {
  const c = canvas(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3]) continue;
    const p = restylePx(a[i], a[i + 1], a[i + 2], T);
    if (p) { a[i] = p[0]; a[i + 1] = p[1]; a[i + 2] = p[2]; }
  }
  x.putImageData(d, 0, 0);
  return c;
}
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgbHex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const styleHex = (hex, T) => T ? rgbHex(restylePx(...hexRgb(hex), T) || hexRgb(hex)) : hex;
function flipV(src) { const c = canvas(src.width, src.height), x = c.getContext('2d'); x.translate(0, src.height); x.scale(1, -1); x.drawImage(src, 0, 0); return c; }

// ---------- recruit evolutions ----------
// The sheet sprite gains type features (crest, fins, leaves, spikes) placed on its own silhouette, deeper colours,
// and at the last stage a glowing rim. Sheet creatures face right, so the head is the high point on the right.
function deepen(c, st) {
  const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3]) continue;
    const [h, s, l] = rgb2hsl(a[i], a[i + 1], a[i + 2]);
    const [R, G, B] = hsl2rgb(h, Math.min(1, s * (1 + .14 * st)), l * (1 - .05 * st));
    a[i] = R; a[i + 1] = G; a[i + 2] = B;
  }
  x.putImageData(d, 0, 0);
}
function silhouette(c) {
  const w = c.width, h = c.height, a = c.getContext('2d').getImageData(0, 0, w, h).data, top = [], bot = [];
  let x0 = w, x1 = -1;
  for (let X = 0; X < w; X++) {
    top[X] = bot[X] = -1;
    for (let Y = 0; Y < h; Y++) if (a[(Y * w + X) * 4 + 3] > 110) { if (top[X] < 0) top[X] = Y; bot[X] = Y; }
    if (top[X] >= 0) { x0 = Math.min(x0, X); x1 = Math.max(x1, X); }
  }
  const W = x1 - x0;
  const peak = (f0, f1) => { let b = -1; for (let X = Math.round(x0 + W * f0); X <= Math.round(x0 + W * f1); X++) if (top[X] >= 0 && (b < 0 || top[X] < top[b])) b = X; return [b, b < 0 ? -1 : top[b]]; };
  return { back: peak(.12, .4), mid: peak(.4, .62), head: peak(.62, 1), tail: [x0 + 1, Math.round((top[x0] + bot[x0]) / 2)] };
}
// Feature shapes, drawn with their base at (X, Y) on the silhouette. C = [dark, main, light].
const SHAPES = {
  flame(x, X, Y, s, C) {
    poly(x, C[0], X - s * .7, Y + 1, X - s, Y - s * .8, X - s * .3, Y - s * .5, X - s * .2, Y - s * 1.5, X + s * .3, Y - s * .6, X + s * .7, Y + 1);
    poly(x, C[1], X - s * .45, Y + 1, X - s * .55, Y - s * .55, X - s * .1, Y - s * .3, X, Y - s * 1.05, X + s * .35, Y + 1);
    poly(x, C[2], X - s * .2, Y + 1, X - s * .05, Y - s * .55, X + s * .15, Y + 1);
  },
  fin(x, X, Y, s, C) { poly(x, C[0], X - s * .9, Y + 1.5, X - s * 1.1, Y - s * 1.2, X - s * .1, Y - s * .5, X + s * .6, Y + 1.5); poly(x, C[1], X - s * .6, Y + 1, X - s * .75, Y - s * .75, X + s * .3, Y + 1); },
  leaf(x, X, Y, s, C) { e(x, X - s * .45, Y - s * .5, s * .75, s * .3, C[1], -.9); e(x, X + s * .35, Y - s * .55, s * .65, s * .28, C[2], .85); r(x, X, Y - 1, 1, 2, C[0]); },
  bloom(x, X, Y, s, C) { for (let k = 0; k < 5; k++) { const a = k / 5 * TAU - Math.PI / 2; e(x, X + Math.cos(a) * s * .42, Y - s * .55 + Math.sin(a) * s * .42, s * .3, s * .3, '#ef6f94'); } e(x, X, Y - s * .55, s * .24, s * .24, '#ffe36e'); },
  spike(x, X, Y, s, C) { poly(x, C[1], X - s * .55, Y + 1.5, X - s * .25, Y - s, X + s * .55, Y + 1.5); poly(x, C[2], X - s * .3, Y + 1, X - s * .2, Y - s * .55, X + s * .05, Y + 1); },
  horn(x, X, Y, s, C) { poly(x, C[1], X - s * .4, Y + 1.5, X + s * .7, Y - s * .9, X + s * .4, Y + 1.5); poly(x, C[2], X - s * .1, Y + 1, X + s * .55, Y - s * .6, X + s * .25, Y + 1); },
  crystal(x, X, Y, s, C) { poly(x, C[1], X - s * .35, Y + 1, X - s * .1, Y - s * 1.3, X + s * .35, Y + 1); poly(x, C[2], X - s * .12, Y, X - s * .08, Y - s, X + s * .1, Y); },
  thorn(x, X, Y, s, C) { poly(x, C[0], X - s * .5, Y + 1.5, X - s * .9, Y - s * 1.1, X + .2, Y - s * .3, X + s * .5, Y + 1.5); poly(x, C[1], X - s * .3, Y + 1, X - s * .6, Y - s * .7, X + .1, Y + 1); },
};
// What grows where at each evolution: [anchor, shape, size]. Index 0 = first evolution, 1 = second.
const EVO_PLAN = {
  flame: [[['head', 'flame', 4], ['tail', 'flame', 3]], [['head', 'flame', 6], ['back', 'flame', 4], ['tail', 'flame', 4.5]]],
  fin: [[['back', 'fin', 5]], [['back', 'fin', 7], ['mid', 'fin', 4.5], ['head', 'crystal', 3.5]]],
  leaf: [[['back', 'leaf', 5]], [['back', 'bloom', 6], ['mid', 'leaf', 5], ['head', 'leaf', 4]]],
  spike: [[['back', 'spike', 3.5], ['mid', 'spike', 4]], [['back', 'spike', 4.5], ['mid', 'spike', 5.5], ['head', 'horn', 4.5]]],
  crystal: [[['back', 'crystal', 4.5], ['mid', 'crystal', 5]], [['back', 'crystal', 6], ['mid', 'crystal', 7], ['head', 'crystal', 4.5]]],
  thorn: [[['back', 'thorn', 4.5], ['mid', 'thorn', 4.5]], [['back', 'thorn', 6], ['mid', 'thorn', 6], ['head', 'horn', 4.5], ['tail', 'thorn', 4]]],
};
const FEAT = { fire: ['#c2321e', '#ff8a2a', '#ffe36e'], water: ['#2c5aa8', '#4a8fe0', '#bfe6ff'], grass: ['#357a2e', '#6cbf4a', '#c6f07a'], ground: ['#5a5560', '#c9bfae', '#f2ece0'] };
// 36 px frames with the 24 px creature low in the frame, leaving headroom for crests.
function evoFrames(k, st) {
  const w = WILD[k], p = PARTNERS[k], T = STYLES[p.style], C = FEAT[p.type].map(h => styleHex(h, T)), [col, row] = cellOf(w.id);
  return [0, 1, 2, 3].map(f => {
    const c = canvas(36), x = c.getContext('2d');
    x.drawImage(SHEET, col * 24, f * 72 + row * 24, 24, 24, 6, 10, 24, 24);
    if (w.tint) recolor(c, w.tint);
    deepen(c, st);
    const A = silhouette(c);
    for (const [at, shape, s] of EVO_PLAN[p.feat][st - 1]) { const [X, Y] = A[at]; if (X >= 0) SHAPES[shape](x, X, Y, s, C); }
    finish(c, { edge: [30, 22, 30] });
    if (st > 1) { const d = x.getImageData(0, 0, 36, 36); outline(d.data, 36, 36, hexRgb(C[2])); x.putImageData(d, 0, 0); }
    return c;
  });
}

// ---------- battle effects (frame-animated) ----------
const VFXDRAW = {
  flame: [6, 24, 32, (x, i) => {
    const h = [10, 20, 26, 22, 25, 14][i], w = [5, 8, 9, 9, 9, 6][i], cx = 12, by = 30;
    poly(x, '#e2321e', cx - w, by, cx - w * .7, by - h * .55, cx - w * .3, by - h * .8, cx, by - h, cx + w * .35, by - h * .7, cx + w * .8, by - h * .5, cx + w, by);
    poly(x, '#ff8a2a', cx - w * .7, by, cx - w * .4, by - h * .5, cx + (i % 2 ? 1 : -1), by - h * .75, cx + w * .5, by - h * .4, cx + w * .7, by);
    poly(x, '#ffe36e', cx - w * .35, by, cx, by - h * .4, cx + w * .35, by);
  }],
  splash: [5, 28, 28, (x, i) => {
    const p = i / 4, R = 3 + p * 10;
    for (let k = 0; k < 7; k++) { const a = Math.PI + k / 6 * Math.PI, s = 3 - p * 1.8; e(x, 14 + Math.cos(a) * R, 18 + Math.sin(a) * R * .9, s, s * 1.3, k % 2 ? '#bfe6ff' : '#4a8fe0'); }
    if (i < 3) e(x, 14, 22, 6 - i, 2, '#8fd0ff');
  }],
  spark: [4, 24, 24, (x, i) => {
    const L = [4, 9, 11, 7][i], t = i < 3 ? 2 : 1;
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, l = k % 2 ? L * .55 : L; x.save(); x.translate(12, 12); x.rotate(a); r(x, 0, -t / 2, l, t, k % 2 ? '#ffe36e' : '#ffffff'); x.restore(); }
    e(x, 12, 12, 3 - i * .5, 3 - i * .5, '#ffffff');
  }],
  leafburst: [5, 28, 28, (x, i) => {
    const R = 2 + i * 2.6;
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i * .3; e(x, 14 + Math.cos(a) * R, 14 + Math.sin(a) * R, 3 - i * .35, 1.5, k % 2 ? '#a6e05a' : '#5cae4a', a); }
  }],
  dust: [5, 32, 32, (x, i) => {
    const R = 3 + i * 2.6, s = 6 - i;
    for (let k = 0; k < 6; k++) { const a = Math.PI + k / 5 * Math.PI; e(x, 16 + Math.cos(a) * R, 26 + Math.sin(a) * R * .6, s, s * .8, k % 2 ? '#c9a46a' : '#a5824e'); }
  }, { dark: false }],
  wave: [4, 32, 32, (x, i) => {
    const sw = i % 2;
    poly(x, '#2c5aa8', 0, 32, 0, 14 + sw, 6, 9, 14, 6 - sw, 22, 8, 28, 4 + sw, 32, 10, 32, 32);
    poly(x, '#4a8fe0', 0, 32, 0, 18 + sw, 8, 13, 16, 11 - sw, 24, 13, 32, 14, 32, 32);
    for (let k = 0; k < 6; k++) r(x, 2 + k * 5 + (i * 2) % 5, 6 + ((k + i) % 3) * 2, 2, 2, '#ffffff');
    r(x, 4, 22, 24, 2, '#8fe6f4');
  }],
  thorn: [5, 24, 28, (x, i) => {
    const h = [6, 16, 22, 20, 9][i];
    for (const [ox, hh] of [[-6, .7], [0, 1], [6, .8]]) poly(x, ox ? '#357a2e' : '#5cae4a', 12 + ox - 3, 27, 12 + ox, 27 - h * hh, 12 + ox + 3, 27);
    if (i > 0 && i < 4) r(x, 11, 27 - h + 2, 2, 2, '#ef6f94');
  }],
  stonespike: [5, 24, 28, (x, i) => {
    const h = [5, 15, 22, 20, 8][i];
    for (const [ox, hh] of [[-6, .6], [0, 1], [6, .75]]) { poly(x, '#6f6a72', 12 + ox - 3.5, 27, 12 + ox, 27 - h * hh, 12 + ox + 3.5, 27); poly(x, '#b3aeb8', 12 + ox - 1, 26, 12 + ox, 27 - h * hh + 3, 12 + ox + 2, 26); }
  }],
  petalburst: [4, 16, 16, (x, i) => { for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + i * .6, R = 2 + i * 1.5; e(x, 8 + Math.cos(a) * R, 8 + Math.sin(a) * R, 2.2, 1.3, k % 2 ? '#ef6f94' : '#ffb3c8', a); } }],
  sparkle: [4, 16, 16, (x, i) => { const L = [3, 6, 4, 2][i]; r(x, 8 - L, 7, L * 2, 2, '#ffffff'); r(x, 7, 8 - L, 2, L * 2, '#ffffff'); r(x, 7, 7, 2, 2, '#ffe36e'); }, { dark: false }],
  // Status and ability effects.
  spore: [5, 28, 28, (x, i) => { const R = 3 + i * 2.4; for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + i * .2; e(x, 14 + Math.cos(a) * R, 15 + Math.sin(a) * R * .75, 3 - i * .4, 3 - i * .4, k % 3 ? '#b070e0' : '#a6e05a'); } }, { dark: false }],
  iceshatter: [5, 28, 28, (x, i) => { const R = 2 + i * 2.8; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + .3, cx = 14 + Math.cos(a) * R, cy = 14 + Math.sin(a) * R; poly(x, k % 2 ? '#e0f6ff' : '#8fd0f0', cx - 2.2, cy + 1.5, cx, cy - 3.5 + i * .4, cx + 2.2, cy + 1.5); } }],
  poisonbub: [4, 12, 16, (x, i) => { e(x, 4, 13 - i * 3, 2.6 - i * .3, 2.6 - i * .3, '#9a4ad0'); e(x, 8.5, 10 - i * 2.5, 1.9, 1.9, '#c88aff'); if (i < 3) r(x, 3, 12 - i * 3, 1, 1, '#f0d8ff'); }],
  dazed: [4, 20, 10, (x, i) => { for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + i * TAU / 12, cx = 10 + Math.cos(a) * 7, cy = 5 + Math.sin(a) * 2.5; r(x, cx - 1.5, cy - .5, 3, 1, '#ffe36e'); r(x, cx - .5, cy - 1.5, 1, 3, '#ffe36e'); r(x, cx - .5, cy - .5, 1, 1, '#ffffff'); } }, { dark: false }],
  steam: [5, 20, 24, (x, i) => { for (let k = 0; k < 3; k++) e(x, 6 + k * 4 + (i % 2), 20 - i * 3.5 - k * 2, 3 + i * .5, 2.6 + i * .4, k % 2 ? '#e8ecf0' : '#c8d0d8'); }, { dark: false }],
};
const SMALL = {
  ember0: [16, 16, x => { e(x, 8, 8, 5, 5, '#e2321e'); e(x, 8, 8, 3.5, 3.5, '#ff9a2a'); e(x, 7, 7, 2, 2, '#ffe36e'); }],
  ember1: [16, 16, x => { e(x, 8, 8, 5.5, 4.5, '#e2321e'); e(x, 9, 8, 3.5, 3, '#ff9a2a'); e(x, 9, 7, 2, 1.5, '#ffe36e'); r(x, 2, 6, 2, 2, '#ff9a2a'); }],
  droplet: [12, 12, x => { e(x, 6, 7, 3.5, 3.5, '#3f7fd8'); poly(x, '#3f7fd8', 3, 6, 6, 1, 9, 6); e(x, 5, 6, 1.5, 1.5, '#d6f0ff'); }],
  bubble: [16, 16, x => { e(x, 8, 8, 5.5, 5.5, '#4a8fe0'); e(x, 8, 8, 4.3, 4.3, '#bfe6ff'); r(x, 5, 5, 2, 2, '#ffffff'); }],
  leaf: [16, 16, x => { e(x, 8, 8, 6, 2.6, '#7cc05a', .7); x.strokeStyle = '#357a2e'; x.beginPath(); x.moveTo(4, 12); x.lineTo(12, 4); x.stroke(); }],
  // Tendril Lash: two leaf shapes and a thorn (flipped copies hang under the vine), plus a curled tendril for the tip.
  vineA: [14, 14, x => { e(x, 7.5, 6.5, 5.5, 2.6, '#5cae4a', -.8); e(x, 8, 6, 3.4, 1.3, '#a6e05a', -.8); r(x, 2, 11, 2, 2, '#357a2e'); }],
  vineB: [14, 14, x => { e(x, 7, 6.5, 4.6, 3.8, '#3f8a34', .5); e(x, 6.5, 6, 2.8, 2.1, '#6cbf4a', .5); r(x, 3, 11, 2, 2, '#357a2e'); r(x, 7, 5, 1, 3, '#2f6e28'); }],
  thornA: [14, 14, x => { poly(x, '#4a2a5a', 2, 13, 6, 12, 11, 2, 7, 8); poly(x, '#9a6ab8', 4, 12, 6, 11, 10, 4); }],
  vinetip: [16, 16, x => { x.strokeStyle = '#3f8a34'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(1, 11); x.quadraticCurveTo(9, 11, 11, 6); x.arc(9, 6, 2.2, 0, Math.PI * 1.6, true); x.stroke(); e(x, 5, 8, 3.2, 1.7, '#6cbf4a', -.5); r(x, 12, 2, 2, 2, '#a6e05a'); }],
  fireball0: [20, 20, x => fireball(x, 0)],
  fireball1: [20, 20, x => fireball(x, TAU / 16)],
  wisp: [14, 16, x => { poly(x, '#e2321e', 2, 12, 3, 6, 7, 1, 8, 5, 12, 7, 12, 12, 7, 15); poly(x, '#ff8a2a', 4, 12, 5, 8, 7, 4, 9, 8, 10, 12, 7, 14); e(x, 7, 11.5, 2, 2.2, '#ffe36e'); }],
  snowflake: [12, 12, x => { for (let k = 0; k < 3; k++) { x.save(); x.translate(6, 6); x.rotate(k * Math.PI / 3); r(x, -5, -.8, 10, 1.6, '#e8f6ff'); r(x, -3.6, -2.2, 1.4, 1.4, '#bfe6ff'); r(x, 2.4, -2.2, 1.4, 1.4, '#bfe6ff'); x.restore(); } e(x, 6, 6, 1.7, 1.7, '#ffffff'); }],
  snowball: [16, 16, x => { e(x, 8, 8, 5.5, 5.5, '#bfdcef'); e(x, 7, 7, 4.2, 4.2, '#f4fbff'); r(x, 5, 5, 2, 2, '#ffffff'); r(x, 10, 10, 1, 1, '#9fc4dc'); }],
  petal: [16, 16, x => { e(x, 8, 8, 5.5, 3, '#ef6f94', .7); e(x, 7.5, 7.5, 3.4, 1.7, '#ffb3c8', .7); r(x, 5, 11, 1, 1, '#c2405a'); }],
  thornshard: [16, 16, x => { poly(x, '#4a2a5a', 3, 13, 13, 2, 9, 9, 13, 14); poly(x, '#9a6ab8', 5, 12, 12, 4, 9, 8); }],
  iceblock: [28, 28, x => {
    for (const [bx, h, w, ln] of [[4, 17, 3.6, -1], [24, 17, 3.6, 1], [8, 11, 3, 1], [20, 11, 3, -1], [14, 7, 3.4, 0], [2, 9, 2.4, -1], [26, 9, 2.4, 1]]) {
      poly(x, '#7cc4ea', bx - w, 27, bx + ln, 27 - h, bx + w, 27);
      poly(x, '#d8f2ff', bx - w * .35, 26, bx + ln * .8, 29 - h, bx + w * .1, 26);
    }
    r(x, 1, 24, 26, 3, '#a8dcf6'); r(x, 3, 24, 9, 1, '#ffffff');
  }],
  xp0: [12, 12, x => { e(x, 6, 6, 3.5, 3.5, '#5ab4f0'); r(x, 4, 4, 2, 2, '#e6f6ff'); }],
  xp1: [12, 12, x => { e(x, 6, 6, 4, 4, '#6ad85a'); r(x, 4, 4, 2, 2, '#efffe0'); }],
  xp2: [12, 12, x => { e(x, 6, 6, 4.5, 4.5, '#f2557a'); r(x, 4, 3, 2, 2, '#ffe6ee'); }],
  berry: [16, 16, x => { e(x, 8, 9, 5, 5, '#e2504a'); e(x, 7, 8, 3, 3, '#ff7a6a'); e(x, 9, 3.5, 3, 1.5, '#5cae4a', -.4); r(x, 5, 6, 1, 1, '#ffffff'); }],
  rock: [14, 14, x => { poly(x, '#6f6a72', 2, 11, 3, 5, 7, 2, 11, 4, 12, 10, 8, 12); poly(x, '#a39888', 4, 9, 5, 5, 8, 4, 10, 6, 9, 9); }],
  boulder: [24, 24, x => { e(x, 12, 13, 10, 9, '#6f6a72'); e(x, 10, 11, 7, 6, '#9a96a0'); r(x, 7, 8, 4, 2, '#c4c0c8'); r(x, 14, 15, 5, 1, '#5a5560'); }],
  stone: [16, 16, x => { poly(x, '#b39a5a', 3, 12, 4, 4, 9, 2, 13, 6, 12, 12); poly(x, '#e8d48a', 5, 10, 6, 5, 9, 4, 11, 7, 10, 10); r(x, 7, 6, 2, 2, '#fff7c8'); }],
  star: [16, 16, x => { poly(x, '#3f7fd8', 8, 1, 10, 6, 15, 8, 10, 10, 8, 15, 6, 10, 1, 8, 6, 6); poly(x, '#bfe6ff', 8, 4, 9, 7, 12, 8, 9, 9, 8, 12, 7, 9, 4, 8, 7, 7); }],
  mleaf: [16, 16, x => { e(x, 8, 8, 6, 2.8, '#d6ff7a', .7); e(x, 8, 8, 4, 1.6, '#a6e05a', .7); r(x, 3, 3, 1, 1, '#ffffff'); r(x, 12, 12, 1, 1, '#ffffff'); }],
  it_magnet: [16, 16, x => { x.strokeStyle = '#d8452a'; x.lineWidth = 4; x.beginPath(); x.arc(8, 7, 4.5, Math.PI, 0); x.stroke(); r(x, 2, 7, 4, 5, '#d8452a'); r(x, 10, 7, 4, 5, '#d8452a'); r(x, 2, 11, 4, 3, '#e8e8f0'); r(x, 10, 11, 4, 3, '#e8e8f0'); }],
  it_bomb: [16, 16, x => { e(x, 8, 10, 5.5, 5.5, '#2b2834'); e(x, 6.5, 8.5, 1.8, 1.8, '#6a6578'); r(x, 8, 2, 2, 3, '#a58a5a'); r(x, 10, 1, 2, 2, '#ffcf3a'); }],
  it_shield: [16, 16, x => { poly(x, '#3f6fd8', 2, 3, 8, 1, 14, 3, 13, 9, 8, 15, 3, 9); poly(x, '#9fc4ff', 4, 4, 8, 3, 12, 4, 11, 8, 8, 12, 5, 8); }],
  it_scroll: [16, 16, x => { r(x, 3, 3, 10, 10, '#f2e6c0'); r(x, 2, 2, 12, 2, '#b58a5a'); r(x, 2, 12, 12, 2, '#b58a5a'); r(x, 5, 6, 6, 1, '#6b4429'); r(x, 5, 8, 5, 1, '#6b4429'); e(x, 11, 10, 2, 2, '#e23a2e'); }],
  it_band: [16, 16, x => { e(x, 8, 8, 6, 6, '#e8483a'); e(x, 8, 8, 3.6, 3.6, '#00000000'); x.clearRect(5, 5, 6, 6); r(x, 6, 2, 4, 2, '#ffd23a'); }],
  it_feather: [16, 16, x => { e(x, 9, 7, 3, 6, '#bfe6ff', .6); e(x, 9, 7, 1.6, 5, '#ffffff', .6); r(x, 4, 12, 2, 3, '#8a6a46'); }],
  it_claw: [16, 16, x => { poly(x, '#f2e8d0', 3, 13, 9, 2, 8, 9, 13, 12); poly(x, '#c9bfae', 5, 12, 9, 5, 9, 10); }],
  it_charm: [16, 16, x => { e(x, 8, 9, 5, 5, '#b070e0'); e(x, 7, 8, 2.5, 2.5, '#e0b8ff'); r(x, 7, 1, 2, 4, '#ffd23a'); }],
  it_fang: [16, 16, x => { poly(x, '#f2f2f6', 4, 2, 12, 2, 8, 14); poly(x, '#9a4ad0', 7, 8, 9, 8, 8, 13); }],
  it_leaf: [16, 16, x => { e(x, 8, 8, 6, 3, '#5cae4a', -.6); e(x, 8, 7.5, 3.5, 1.5, '#a6e05a', -.6); r(x, 3, 12, 2, 2, '#357a2e'); }],
  it_plate: [16, 16, x => { poly(x, '#9a96a0', 2, 3, 8, 1, 14, 3, 13, 10, 8, 15, 3, 10); poly(x, '#d4d0d8', 4, 4, 8, 3, 12, 4, 11, 9, 8, 12, 5, 9); }],
  it_coin: [16, 16, x => { e(x, 8, 8, 6, 6, '#f2c230'); e(x, 8, 8, 4, 4, '#ffe36e'); r(x, 7, 5, 2, 6, '#c8961e'); }],
  it_shiny: [16, 16, x => { e(x, 8, 9, 6, 5, '#e8e070'); e(x, 7, 8, 3.5, 3, '#fffbe0'); r(x, 5, 5, 2, 2, '#ffffff'); }],
  wcoin: [14, 14, x => { e(x, 7, 7, 5.5, 5.5, '#c8961e'); e(x, 7, 7, 4, 4, '#ffd23a'); poly(x, '#5cae4a', 5, 9, 7, 3, 9, 9); r(x, 5, 5, 1, 1, '#fff7c8'); }],
  it_lode: [16, 16, x => { poly(x, '#5a5560', 3, 13, 5, 4, 11, 3, 13, 11); poly(x, '#3f7fd8', 6, 11, 7, 6, 10, 6, 10, 11); }],
  it_heart: [16, 16, x => { e(x, 5.5, 6, 3.5, 3.5, '#e8483a'); e(x, 10.5, 6, 3.5, 3.5, '#e8483a'); poly(x, '#e8483a', 2, 7, 14, 7, 8, 14); r(x, 4, 4, 2, 2, '#ffc4c4'); }],
  it_lens: [16, 16, x => { e(x, 7, 7, 5, 5, '#5a5560'); e(x, 7, 7, 3.5, 3.5, '#9fe0f4'); r(x, 5, 5, 2, 2, '#ffffff'); poly(x, '#5a5560', 10, 11, 12, 9, 15, 13, 13, 15); }],
  it_crown: [16, 16, x => { poly(x, '#f2c230', 2, 13, 2, 5, 5, 9, 8, 3, 11, 9, 14, 5, 14, 13); r(x, 7, 9, 2, 2, '#e8483a'); r(x, 3, 11, 10, 1, '#c8961e'); }],
  it_core: [16, 16, x => { poly(x, '#a8640a', 8, 1, 14, 8, 8, 15, 2, 8); poly(x, '#f2a20a', 8, 3, 12, 8, 8, 13, 4, 8); e(x, 8, 8, 2, 2, '#fff2c0'); }],
  it_whistle: [16, 16, x => { r(x, 1, 5, 9, 4, '#3a9a4a'); e(x, 10, 9, 4.5, 4.5, '#3a9a4a'); e(x, 10, 9, 2, 2, '#1d2433'); r(x, 2, 5, 7, 1, '#8fe07a'); r(x, 6, 3, 2, 3, '#1d2433'); poly(x, '#f2c230', 12, 1, 15, 3, 13, 5); }],
  it_time: [16, 16, x => { poly(x, '#a01868', 8, 1, 14, 6, 8, 15, 2, 6); poly(x, '#e0409a', 8, 3, 12, 6, 8, 12, 4, 6); poly(x, '#ffc4e4', 8, 3, 10, 6, 8, 8, 6, 6); r(x, 6, 4, 1, 1, '#ffffff'); }],
  it_candy: [16, 16, x => { poly(x, '#f2c230', 1, 5, 4, 8, 1, 11); poly(x, '#f2c230', 15, 5, 12, 8, 15, 11); e(x, 8, 8, 4.5, 4, '#ef6f94'); r(x, 6, 6, 2, 2, '#ffffff'); r(x, 9, 9, 1, 1, '#ffe6ee'); }],
  crate: [24, 24, x => { r(x, 2, 4, 20, 18, '#8a5a36'); r(x, 2, 4, 20, 3, '#b58a5a'); r(x, 2, 19, 20, 3, '#6b4429'); r(x, 2, 4, 3, 18, '#a8784a'); r(x, 19, 4, 3, 18, '#6b4429'); poly(x, '#6b4429', 5, 18, 7, 18, 19, 8, 19, 6, 17, 6, 5, 16); r(x, 11, 10, 2, 2, '#e8c070'); }],
};

// Pet balls, shut and open: [top, bottom, shine, gem, extra drawing on the top half].
const BALL_ART = {
  ball: ['#2aa79b', '#e8b83a', '#8fe8dc', '#7fe05a'],
  comet: ['#c9cfe0', '#4a4fa8', '#ffffff', '#6fe0f4', x => { poly(x, '#4a4fa8', 12, 3, 16, 7, 14, 8, 10, 3); r(x, 11, 3, 2, 2, '#ffffff'); }],
  fire: ['#f08030', '#7a2a1e', '#ffd08a', '#ffe36e', x => poly(x, '#c8341e', 11, 7, 12, 3, 14, 5, 16, 4, 16, 8)],
  water: ['#4a9be8', '#1f4a7a', '#bfe6ff', '#9fe0f4', x => { r(x, 11, 5, 3, 1, '#bfe6ff'); r(x, 13, 7, 3, 1, '#bfe6ff'); }],
  grass: ['#5cae4a', '#2f5a2a', '#c4f08a', '#e8f07a', x => e(x, 13, 5.5, 2.8, 1.4, '#a6e05a', -.6)],
  ground: ['#c8a060', '#6b4429', '#f0d8a0', '#e8e0d0', x => { r(x, 11, 4, 3, 2, '#8a5a36'); r(x, 14, 6, 2, 2, '#8a5a36'); }],
  crown: ['#fbf3dc', '#f2c230', '#ffffff', '#e8483a', x => poly(x, '#c8961e', 5, 4, 5, 0, 8, 2, 10, -1, 12, 2, 15, 0, 15, 4)],
};
for (const [k, [top, bot, shine, gem, extra]] of Object.entries(BALL_ART)) {
  const half = (x, cx, cy, c, from) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, 8.5, from, from + Math.PI); x.fill(); };
  SMALL['ball_' + k] = [20, 20, x => { half(x, 10, 10, bot, 0); half(x, 10, 10, top, Math.PI); e(x, 6.5, 6, 2.2, 1.5, shine); extra?.(x); r(x, 1.5, 9, 17, 2, '#1d2433'); poly(x, '#1d2433', 10, 5.5, 14, 10, 10, 14.5, 6, 10); poly(x, gem, 10, 7, 12.5, 10, 10, 13, 7.5, 10); }];
  SMALL['open_' + k] = [24, 24, x => { half(x, 12, 8, top, Math.PI); half(x, 12, 15, bot, 0); r(x, 3.5, 8, 17, 1.5, '#1d2433'); r(x, 3.5, 14, 17, 1.5, '#1d2433'); e(x, 12, 11.5, 6, 2.2, '#ffffff'); }];
}

// A round fireball with flame tongues all around, so it reads the same from any side.
function fireball(x, o) {
  for (let k = 0; k < 8; k++) {
    const a = k / 8 * TAU + o, R = k % 2 ? 8 : 9.5;
    poly(x, '#e2321e', 10 + Math.cos(a - .4) * 5.5, 10 + Math.sin(a - .4) * 5.5, 10 + Math.cos(a) * R, 10 + Math.sin(a) * R, 10 + Math.cos(a + .4) * 5.5, 10 + Math.sin(a + .4) * 5.5);
  }
  e(x, 10, 10, 6.5, 6.5, '#e2321e'); e(x, 10, 10, 5, 5, '#ff8a2a'); e(x, 9, 9, 3.2, 3.2, '#ffe36e'); r(x, 7, 7, 2, 2, '#ffffff');
}
// Tiling textures for mesh effects. The vine is a stem strip with leaf nodes, repeated along the Tendril Lash ribbon.
const TEXDRAW = {
  vine: [32, 8, x => {
    r(x, 0, 2, 32, 4, '#357a2e'); r(x, 0, 2, 32, 1, '#6cbf4a'); r(x, 0, 5, 32, 1, '#245a22');
    for (const X of [5, 21]) { r(x, X, 1, 3, 6, '#2f6e28'); r(x, X + 1, 2, 1, 1, '#a6e05a'); }
    r(x, 13, 1, 2, 1, '#5aa64a'); r(x, 29, 6, 2, 1, '#2f6e28');
  }],
};

// ---------- environment pixel art ----------
const DECOR = {
  oak: [48, 64, x => {
    r(x, 21, 40, 7, 22, '#6b4429'); r(x, 21, 40, 2, 22, '#8a5a36'); r(x, 18, 59, 13, 3, '#5a3a24');
    for (const [cx, cy, rr, c] of [[24, 22, 16, '#2f6e34'], [14, 30, 10, '#2f6e34'], [34, 30, 10, '#2f6e34'], [22, 18, 12, '#3f8a3e'], [32, 24, 8, '#3f8a3e'], [18, 14, 7, '#5aa64a'], [28, 12, 5, '#5aa64a']]) e(x, cx, cy, rr, rr * .85, c);
    for (let i = 0; i < 6; i++) r(x, 12 + i * 5, 26 + (i % 2) * 6, 2, 2, '#e2504a');
  }],
  pine: [40, 64, x => {
    r(x, 18, 50, 5, 12, '#5a3a24');
    for (let i = 0; i < 4; i++) { const y = 8 + i * 11, w = 7 + i * 4; poly(x, '#245a3a', 20 - w, y + 14, 20, y, 20 + w, y + 14); poly(x, '#2f7a4a', 20 - w + 3, y + 12, 20, y + 2, 20 + w - 6, y + 12); }
    r(x, 19, 3, 2, 3, '#2f7a4a');
  }],
  bush: [32, 24, x => { e(x, 16, 16, 14, 7, '#2f6e34'); e(x, 10, 12, 7, 6, '#3f8a3e'); e(x, 20, 11, 8, 7, '#3f8a3e'); e(x, 15, 9, 5, 4, '#5aa64a'); for (const [a, b] of [[8, 15], [22, 14], [16, 18]]) r(x, a, b, 2, 2, '#f2557a'); }],
  rock: [32, 24, x => { poly(x, '#6f6a72', 2, 22, 5, 10, 13, 4, 24, 6, 30, 14, 30, 22); poly(x, '#9a96a0', 5, 20, 7, 11, 14, 6, 23, 8, 26, 14, 22, 20); r(x, 12, 9, 6, 2, '#c4c0c8'); r(x, 18, 14, 1, 5, '#6f6a72'); }],
  tallgrass: [24, 20, x => { for (let i = 0; i < 9; i++) { const X = 2 + i * 2.4, h = 9 + (i * 7) % 9; poly(x, i % 2 ? '#3f8a3e' : '#5aa64a', X, 20, X + 1 + (i % 3 - 1) * 2, 20 - h, X + 2.4, 20); } }],
  flowers: [20, 14, x => { for (let i = 0; i < 4; i++) { const X = 3 + i * 4.5, Y = 4 + (i % 2) * 3; r(x, X, Y + 2, 1, 14 - Y, '#3f8a3e'); e(x, X + .5, Y + 1, 2, 2, ['#ffe36e', '#ffffff', '#ef6f94', '#9fb6ff'][i]); r(x, X, Y, 1, 1, '#e8a23a'); } }],
  fence: [32, 24, x => { for (const X of [3, 26]) { r(x, X, 4, 4, 19, '#8a5a36'); r(x, X, 4, 4, 2, '#b58a5a'); } r(x, 0, 8, 32, 3, '#a8784a'); r(x, 0, 15, 32, 3, '#a8784a'); r(x, 0, 10, 32, 1, '#6b4429'); r(x, 0, 17, 32, 1, '#6b4429'); }],
  blossom: [48, 64, x => {
    r(x, 21, 40, 6, 22, '#7a4a32'); r(x, 21, 40, 2, 22, '#9a6448');
    for (const [cx, cy, rr, c] of [[24, 24, 15, '#d8558a'], [13, 31, 9, '#d8558a'], [35, 31, 9, '#d8558a'], [22, 19, 11, '#f08ab4'], [31, 25, 7, '#f08ab4'], [18, 15, 6, '#ffc4dc'], [28, 13, 4, '#ffc4dc']]) e(x, cx, cy, rr, rr * .85, c);
  }],
  mushroom: [20, 18, x => { r(x, 8, 9, 4, 8, '#f2e8d0'); e(x, 10, 8, 8, 5, '#e23a2e'); e(x, 10, 6, 6, 3, '#ff5a44'); for (const [a, b] of [[6, 6], [12, 5], [14, 8]]) r(x, a, b, 2, 2, '#ffffff'); }],
  fern: [28, 22, x => { for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * .38, L = 10 - Math.abs(k - 3) * 1.2; for (let j = 1; j < L; j += 2) e(x, 14 + Math.cos(a) * j, 21 + Math.sin(a) * j, 2.2 - j * .12, 1.1, k % 2 ? '#3f9a3e' : '#5cbf4a', a); } }],
  sunflower: [14, 26, x => { r(x, 6, 10, 2, 16, '#3f8a3e'); e(x, 4, 18, 3, 1.5, '#5cae4a', -.5); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; e(x, 7 + Math.cos(a) * 4, 7 + Math.sin(a) * 4, 2.2, 2.2, '#ffcf2e'); } e(x, 7, 7, 3, 3, '#7a4a22'); }],
  altar: [32, 32, x => { r(x, 4, 24, 24, 6, '#6f6a72'); r(x, 8, 16, 16, 9, '#9a96a0'); r(x, 8, 16, 16, 2, '#c4c0c8'); poly(x, '#c2321e', 12, 16, 16, 2, 20, 16); poly(x, '#ff6a5a', 14, 15, 16, 5, 17, 15); r(x, 3, 22, 3, 8, '#5a5560'); r(x, 26, 22, 3, 8, '#5a5560'); }],
  altarUsed: [32, 32, x => { r(x, 4, 24, 24, 6, '#6f6a72'); r(x, 8, 16, 16, 9, '#9a96a0'); r(x, 8, 16, 16, 2, '#c4c0c8'); poly(x, '#5a5560', 12, 16, 16, 9, 20, 16); }],
  deadtree: [32, 48, x => { r(x, 14, 18, 5, 28, '#5a4436'); r(x, 14, 18, 2, 28, '#7a5e4a'); poly(x, '#5a4436', 15, 24, 4, 12, 7, 10, 16, 20); poly(x, '#5a4436', 18, 20, 28, 6, 30, 9, 19, 26); poly(x, '#5a4436', 15, 16, 12, 3, 15, 2, 18, 16); }],
  snowpine: [40, 64, x => { r(x, 18, 50, 5, 12, '#5a3a24'); for (let i = 0; i < 4; i++) { const y = 8 + i * 11, w = 7 + i * 4; poly(x, '#3f6e78', 20 - w, y + 14, 20, y, 20 + w, y + 14); poly(x, '#eaf6fb', 20 - w + 3, y + 8, 20, y + 1, 20 + w - 3, y + 8); } }],
  snowbush: [32, 24, x => { e(x, 16, 16, 14, 7, '#7fa8b4'); e(x, 10, 11, 7, 6, '#d6ecf4'); e(x, 20, 10, 8, 6, '#eef8fc'); }],
  icecrystal: [20, 26, x => { poly(x, '#6fb8e0', 3, 25, 6, 8, 10, 25); poly(x, '#a8dcf6', 7, 25, 10, 1, 14, 25); poly(x, '#6fb8e0', 12, 25, 15, 11, 18, 25); r(x, 9, 7, 1, 12, '#ffffff'); }],
  ashrock: [32, 22, x => { poly(x, '#3a3236', 2, 21, 6, 8, 14, 3, 25, 6, 30, 14, 30, 21); poly(x, '#5a4e50', 6, 18, 8, 10, 14, 6, 22, 8, 25, 14, 20, 18); r(x, 13, 12, 5, 1, '#e8632a'); r(x, 17, 13, 1, 4, '#e8632a'); }],
  deadgrass: [24, 18, x => { for (let i = 0; i < 7; i++) { const X = 3 + i * 3, h = 7 + (i * 5) % 8; poly(x, i % 2 ? '#a8843a' : '#c8a850', X, 18, X + (i % 3 - 1) * 2, 18 - h, X + 2, 18); } }],
  chest: [28, 24, x => { r(x, 3, 10, 22, 13, '#8a5a36'); r(x, 3, 5, 22, 6, '#a8703f'); r(x, 3, 10, 22, 2, '#5a3a24'); r(x, 12, 8, 4, 6, '#ffd23a'); r(x, 13, 10, 2, 2, '#7a5a10'); r(x, 3, 5, 2, 18, '#c8961e'); r(x, 23, 5, 2, 18, '#c8961e'); }],
  chestOpen: [28, 24, x => { r(x, 3, 12, 22, 11, '#6b4429'); r(x, 3, 3, 22, 5, '#7a5230'); r(x, 5, 9, 18, 3, '#2a1a12'); }],
  freechest: [28, 24, x => { r(x, 3, 10, 22, 13, '#3f7fd8'); r(x, 3, 5, 22, 6, '#6aa8f0'); r(x, 3, 10, 22, 2, '#2a4f8a'); r(x, 12, 8, 4, 6, '#ffffff'); r(x, 3, 5, 2, 18, '#d6f0ff'); r(x, 23, 5, 2, 18, '#d6f0ff'); }],
  freechestOpen: [28, 24, x => { r(x, 3, 12, 22, 11, '#2a4f8a'); r(x, 3, 3, 22, 5, '#3a66a8'); r(x, 5, 9, 18, 3, '#14243f'); }],
  stump: [24, 18, x => { r(x, 4, 6, 16, 11, '#6b4429'); e(x, 12, 6, 8, 3, '#b58a5a'); e(x, 12, 6, 5, 1.8, '#8a6a46'); r(x, 6, 9, 2, 7, '#8a5a36'); }],
};
function groundTexture() {
  const c = canvas(128), x = c.getContext('2d');
  r(x, 0, 0, 128, 128, '#62bf46');
  const shades = ['#56b03e', '#74cc52', '#4fa23a', '#86d85c'];
  for (let i = 0; i < 1800; i++) r(x, Math.random() * 128, Math.random() * 128, 1, 1, shades[i % 4]);
  for (let i = 0; i < 70; i++) { const X = Math.random() * 124, Y = Math.random() * 124; r(x, X, Y + 1, 1, 2, '#4f8a36'); r(x, X + 2, Y, 1, 3, '#4f8a36'); r(x, X + 1, Y + 2, 1, 1, '#4f8a36'); }
  for (let i = 0; i < 20; i++) { const X = Math.random() * 126, Y = Math.random() * 126; r(x, X, Y, 1, 1, ['#ffffff', '#ffe36e', '#ef6f94'][i % 3]); }
  return c;
}
// The picture repeats around the horizon, so clouds wrap over its edge and the ridges fit a whole number of waves.
function skyTexture() {
  const W = 1024, H = 256, c = canvas(W, H), x = c.getContext('2d');
  const bands = ['#5fb4f5', '#74c0f6', '#8ccdf7', '#a6daf7', '#c0e6f6'];
  bands.forEach((col, i) => r(x, 0, i * 26, W, 26, col));
  r(x, 0, 130, W, 126, '#c9e7f3');
  for (let i = 0; i < 14; i++) { const X0 = Math.random() * W, Y = 20 + Math.random() * 70, w = 30 + Math.random() * 50; for (const X of [X0 - W, X0, X0 + W]) { e(x, X, Y, w, 7, '#ffffff'); e(x, X + w * .3, Y - 5, w * .45, 7, '#ffffff'); r(x, X - w, Y + 5, w * 2, 2, '#e3f2fb'); } }
  const ridge = (base, amp, col, seed) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let X = 0; X <= W; X += 8) x.lineTo(X, base - Math.abs(Math.sin(X * 4 * Math.PI / W + seed)) * amp - Math.sin(X * 12 * Math.PI / W + seed * 2) * amp * .3); x.lineTo(W, H); x.fill(); };
  ridge(170, 60, '#9db8d8', 1);
  ridge(195, 40, '#7e9fc4', 4);
  ridge(215, 18, '#5f8a6a', 7);
  for (let X = 0; X < W; X += 6) r(x, X, 210 - (X * 7 % 11), 5, 50, (X / 6) % 2 ? '#4f7a58' : '#577f5e');
  r(x, 0, 236, W, 20, '#5f9a4a');
  return c;
}
