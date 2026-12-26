// Animated ASCII scenes for the service tiles.
// Each tile is a grid of monospace cells; a scene function returns a brightness
// (0..1) and a highlight flag for every cell, and that picks a glyph from a density
// ramp and a colour from a four-step palette. One rAF loop drives every visible tile.
//
// The loop runs in a worker (ascii-worker.js) where the browser has OffscreenCanvas, so the
// page scrolls freely while the scenes play. Elsewhere the same code runs on the page.

const RAMP = ' .:-~+=ox08%@';
const EXTRA = '|/\\_,*o()XVvl#';
const GLYPHS = RAMP + EXTRA;
const COLORS = ['#2A3B50', '#4346E8', '#8E90FF', '#F5F6F2', '#8E90FF']; // dim, accent, pale, paper (scenes may bring their own)
const FPS = 30;
// cells per unit of u and v for the tile being drawn, so per-cell patterns stay one glyph wide
const G = { x: 60, y: 50 };

// ---------- noise ----------
function hash(x, y) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
const fbm = (x, y) => noise(x, y) * 0.65 + noise(x * 2.1 + 17, y * 2.1 + 9) * 0.35;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a, b, v) => smooth(clamp01((v - a) / (b - a)));

// Shared wind: a slow base breeze plus gusts that travel left to right.
function wind(x, t, energy) {
  const base = 0.45 + 0.35 * Math.sin(t * 0.31) + 0.2 * Math.sin(t * 0.83 + 1.3);
  const gust = sstep(0.45, 0.85, noise(x * 1.3 - t * 0.55, t * 0.07));
  return (base * 0.6 + gust) * energy;
}

// Faint drifting specks, like dust or pollen carried on the air.
function air(u, v, t, energy) {
  const n = hash(Math.floor((u - t * 0.08 * energy) * G.x * 0.6), Math.floor((v + Math.sin(u * 3 + t) * 0.01) * G.y * 0.6));
  return n > 0.965 ? 0.08 + (n - 0.965) * 4 : 0;
}

// ---------- scenes ----------
// Every scene gets (u, v, t, energy, aspect, out). u runs 0..aspect left to right,
// v runs 0..1 top to bottom, both in units of tile height. It writes out.b (0..1),
// out.hl (draw in the highlight colour) and optionally out.g, a glyph to use
// instead of the density ramp.

const lean = (s) => (s > 0.22 ? '/' : s < -0.22 ? '\\' : '|');

// Web apps: a cherry tree in bloom. Dense blossom clusters sway in the wind,
// petals let go and drift down past the trunk, and the night sky twinkles.
const BLOOM = [
  [0, 0.25, 0.17], [-0.2, 0.28, 0.15], [0.2, 0.27, 0.15], [-0.33, 0.37, 0.11], [0.34, 0.36, 0.11],
  [-0.12, 0.4, 0.13], [0.14, 0.41, 0.13], [-0.07, 0.18, 0.12], [0.1, 0.19, 0.11],
];
const PETAL_GLYPHS = 'vVxo,';
function sakura(u, v, t, e, aspect, out) {
  const cx = aspect * 0.5;
  // night sky: scattered stars that twinkle
  const col = Math.floor(u * G.x), row = Math.floor(v * G.y);
  const hs = hash(col, row + 401);
  if (hs > 0.975) {
    const tw = Math.pow(Math.max(0, Math.sin(t * (1.5 + hs * 3) + hs * 40)), 6);
    out.b = 0.15 + tw * 0.85; out.g = tw > 0.6 ? '+' : '.'; out.c = tw > 0.4 ? 3 : 0;
  }
  const w = wind(cx, t, e);
  const sway = w * 0.018;
  // trunk with root flare, drawn in thin vertical strokes
  const base = 0.76;
  if (v > 0.45 && v < base) {
    const k = (v - 0.45) / (base - 0.45);
    const half = 0.035 + 0.02 * k + Math.pow(k, 6) * 0.06;
    const lean = (1 - k) * sway;
    const x = u - cx - lean + Math.sin(v * 9) * 0.008;
    if (Math.abs(x) < half) {
      const seam = hash(Math.floor((x + half) * G.x), Math.floor(v * 4)) > 0.75;
      out.b = seam ? 0.2 : 0.6; out.g = seam ? ':' : (hash(col, row) > 0.5 ? '|' : 'l'); out.c = 4;
    }
  }
  // limbs reaching up into the canopy (visible through gaps in the blossom)
  if (v > 0.24 && v < 0.5) {
    const x = u - cx - sway * 0.5;
    for (const dir of [-1, 1, -0.35, 0.4]) {
      const bx = dir * (0.5 - v) * 0.9;
      if (Math.abs(x - bx) < 0.9 / G.x) { out.b = 0.5; out.g = dir < 0 ? '\\' : '/'; out.c = 4; }
    }
  }
  // canopy
  let d = 1e9;
  const px = u - cx;
  for (const [ox, oy, r] of BLOOM) {
    const yh = clamp01((0.5 - oy) / 0.45);
    const lx = px - ox * aspect - sway * (0.5 + yh), ly = v - oy;
    d = Math.min(d, Math.sqrt(lx * lx + ly * ly * 1.2) / r);
  }
  const drift = t * 0.25 * e;
  const edge = 1 + (fbm(px * 20 + drift, v * 20) - 0.5) * 0.5;
  if (d < edge) {
    const cl = fbm(px * 11 - drift * 0.6, v * 11 + w * 0.3);
    if (cl > 0.32) {
      const glyphs = 'XVOxvoXV';
      out.g = glyphs[Math.floor(hash(col, row + Math.floor(t * 0.7 + hash(col, row) * 4)) * glyphs.length)];
      const lightTop = clamp01(0.6 - v) * 0.6;
      const lvl = cl + lightTop * 0.4 + (hash(col, row + 9) - 0.5) * 0.12;
      out.b = 0.7;
      out.c = lvl > 0.6 ? 3 : lvl > 0.49 ? 2 : lvl > 0.37 ? 1 : 0;
    } else if (d < edge - 0.15) {
      out.b = 0; // a dark gap in the blossom
      if (v > 0.24 && v < 0.5) {
        const x = u - cx - sway * 0.5;
        for (const dir of [-1, 1, -0.35, 0.4]) {
          if (Math.abs(x - dir * (0.5 - v) * 0.9) < 0.9 / G.x) { out.b = 0.5; out.g = dir < 0 ? '\\' : '/'; out.c = 4; }
        }
      }
    }
  }
  // fallen petals on the ground
  if (v > base - 0.01 && v < base + 0.06 && hash(col, row + 77) > 0.8) {
    out.b = 0.5; out.g = hash(col, 5) > 0.5 ? 'v' : '.'; out.c = hash(col, row) > 0.7 ? 2 : 1;
  }
}
sakura.palette = ['#6E4459', '#D2829F', '#F2BDD0', '#FFF6F9', '#9A7759'];
// falling petals, a pure function of time so a still frame works too
sakura.overlay = (t, e, aspect, emit) => {
  const n = 70;
  for (let k = 0; k < n; k++) {
    const period = 6 + hash(k, 1) * 6;
    const shifted = t * (0.8 + e * 0.25) + hash(k, 2) * period;
    const age = shifted % period;
    const cyc = Math.floor(shifted / period);
    const x0 = (0.12 + hash(k, cyc + 3) * 0.76) * aspect;
    const y0 = 0.2 + hash(k, cyc + 4) * 0.3;
    const fall = 0.09 + hash(k, 6) * 0.05;
    const w = wind(x0, t, e);
    const x = x0 + age * (0.02 + w * 0.04) + Math.sin(age * (1.6 + hash(k, 7)) + k) * 0.03;
    const y = y0 + age * fall;
    if (y > 0.98) continue;
    emit(x, y, PETAL_GLYPHS[k % PETAL_GLYPHS.length], hash(k, 8) > 0.6 ? 3 : 2);
  }
};

// Web design: a meadow over rolling hills. Each hill is its own layer, hazy in the
// distance and bright up close; every blade leans with the wind and gusts sweep across.
const HILLS = 4;
function meadow(u, v, t, e, aspect, out) {
  out.b = air(u, v, t, e);
  const top = (i, x) => 0.32 + i * 0.12 - 0.075 * (Math.sin(x * (2.2 + i * 0.9) + i * 2.1) * 0.7 + noise(x * 3 + i * 9, i) * 0.6);
  let layer = -1, below = 0;
  for (let i = HILLS - 1; i >= 0; i--) {
    const h = top(i, u);
    if (v >= h) { layer = i; below = v - h; break; }
  }
  if (layer < 0) return;
  const near = layer / (HILLS - 1); // 0 far, 1 near
  const col = Math.floor(u * G.x), row = Math.floor(v * G.y);
  const w = wind(u - near * 0.1, t, e);
  const sway = Math.sin(t * 2.1 + u * 9 + layer * 1.7) * 0.25 * e;
  const s = (w - 0.35) * 1.3 + sway;
  // grass is thickest along each hill's crest and thins into the mist below it
  const crest = below < 1.6 / G.y;
  const fade = clamp01(1 - below * (3.2 - near * 1.6));
  const density = crest ? 0.85 : (0.12 + near * 0.4) * fade;
  const r = hash(col, row);
  if (r < density) {
    out.b = 0.3 + near * 0.4 + r * 0.15;
    out.g = layer === 0 && !crest ? (r < 0.5 ? '.' : ',') : lean(s);
    const gust = w > 1.25 && hash(col, row + 99) > 0.55;
    out.c = gust ? (layer > 1 ? 3 : 7) : (crest || fade > 0.6 ? 4 + layer : 8 + layer);
  }
  // flower heads ride on top of the blades, mostly in the nearer hills
  if (layer > 0 && fade > 0.3 && hash(col, row + 7) > 0.99 - near * 0.008) {
    out.b = 0.85; out.g = layer > 2 ? '*' : 'o'; out.c = hash(col, 3) > 0.5 ? 3 : 4 + layer;
  }
}
meadow.palette = [
  '#2A3B50', '#4346E8', '#8E90FF', '#F5F6F2',
  '#3A4677', '#4450B8', '#5A61EE', '#A3A6FF',
  '#1F2A48', '#29347A', '#333DB0', '#4248DE',
];

// Architecture: a city at night. Three layers of towers, hazy far away and sharp up
// close, windows switching on and off, antenna lights blinking, a plane crossing.
const CITY = [
  // unit width, top of the tallest, height range, gap
  { unit: 0.06, top: 0.22, range: 0.2, gap: 0.15 },
  { unit: 0.09, top: 0.3, range: 0.2, gap: 0.35 },
  { unit: 0.13, top: 0.42, range: 0.18, gap: 0.7 },
];
function city(u, v, t, e, aspect, out) {
  const col = Math.floor(u * G.x), row = Math.floor(v * G.y);
  // sky: stars and a moon
  const hs = hash(col, row + 211);
  if (v < 0.5 && hs > 0.985) {
    const tw = Math.pow(Math.max(0, Math.sin(t * (1 + hs * 2) + hs * 50)), 4);
    out.b = 0.2 + tw * 0.6; out.g = tw > 0.6 ? '+' : '.'; out.c = tw > 0.5 ? 3 : 0;
  }
  const mx = u - aspect * 0.78, my = v - 0.12;
  const md = Math.sqrt(mx * mx + my * my);
  if (md < 0.05) { out.b = 0.9; out.g = md < 0.035 ? '@' : 'o'; out.c = md < 0.035 ? 3 : 2; }
  // a plane crossing slowly, its light blinking
  const px = ((t * 0.02 * (0.6 + e * 0.4)) % 1.6 - 0.3) * aspect;
  if (Math.abs(u - px) < 0.6 / G.x && Math.abs(v - (0.08 + px * 0.04)) < 0.5 / G.y && Math.sin(t * 6) > 0) {
    out.b = 1; out.g = '*'; out.c = 3;
  }
  for (let i = 0; i < CITY.length; i++) {
    const L = CITY[i];
    const s = (u + i * 0.37) / L.unit;
    const k = Math.floor(s), f = s - k;
    const lm = hash(k, i * 7 + 1) * L.gap * 0.6, rm = 1 - hash(k, i * 7 + 2) * L.gap * 0.6;
    const h = L.top + hash(k, i * 7 + 3) * L.range + i * 0.0;
    const tall = hash(k, i * 7 + 3) < 0.25;
    const centre = (lm + rm) / 2;
    // antenna on the tallest towers, with a blinking light on top
    if (tall && Math.abs(f - centre) * L.unit < 0.5 / G.x && v < h && v > h - 0.06) {
      const tip = v < h - 0.055;
      out.b = 0.6; out.g = tip ? '*' : '|'; out.c = tip && Math.sin(t * 3 + k) > 0.3 ? 3 : 4 + i;
      continue;
    }
    if (f < lm || f > rm || v < h) continue;
    // stepped crown: the top floors are narrower on some towers
    const setback = hash(k, i * 7 + 4) > 0.5 && v < h + 0.05;
    const inset = setback ? (rm - lm) * 0.22 : 0;
    if (f < lm + inset || f > rm - inset) {
      if (v < h + 0.05) continue;
    }
    const top = setback && (f < lm + inset || f > rm - inset) ? h + 0.05 : h;
    const cellW = 1 / (G.x * L.unit);
    const edgeL = f - (lm + (v < h + 0.05 ? inset : 0)) < cellW;
    const edgeR = (rm - (v < h + 0.05 ? inset : 0)) - f < cellW;
    out.g = null;
    if (v - top < 1 / G.y) { out.b = 0.6; out.g = '_'; out.c = 4 + i; }
    else if (edgeL || edgeR) { out.b = 0.55; out.g = '|'; out.c = 4 + i; }
    else {
      // windows on a two-cell grid; each one switches every so often
      const wx = col % 2 === 0, wy = row % 2 === 0;
      if (wx && wy) {
        const hw = hash(col, row + i * 31);
        const lit = hash(col + Math.floor(t * 0.12 + hw * 9), row) > 0.62 - i * 0.04;
        out.b = lit ? 0.9 : 0.3; out.g = lit ? '#' : '.'; out.c = lit ? (i === 2 ? 3 : i === 1 ? 2 : 7) : 8 + i;
      } else {
        out.b = 0; // dark facade, so nearer towers hide the ones behind
      }
    }
  }
}
city.palette = [
  '#2A3B50', '#4346E8', '#8E90FF', '#F5F6F2',
  '#2F3B66', '#4450B8', '#6E73FF', '#5A5FB0',
  '#1F2A48', '#29347A', '#333DB0', '#4248DE',
];

// Databases: rain falling into a pool that keeps every ripple.
const DROPS = 14;
function rain(u, v, t, e, aspect, out) {
  out.b = 0;
  const surface = 0.52;
  const slant = 0.1 + 0.08 * e;
  if (v < surface) {
    // streaks: each column carries drops with their own speed and spacing
    const sx = u + (surface - v) * slant;
    const col = Math.floor(sx * 60);
    const speed = 0.55 + hash(col, 1) * 0.45;
    const y = v - t * speed * (0.85 + e * 0.25) + hash(col, 2) * 7;
    const span = 0.22 + hash(col, 5) * 0.25;
    const cell = Math.floor(y / span);
    const frac = y / span - cell;
    if (hash(col, cell) > 0.4 && frac > 0.8) {
      out.b = 0.28 + (frac - 0.8) * 3; out.g = slant > 0.14 ? '\\' : '|'; out.hl = frac > 0.96;
    } else out.b = air(u, v, t, e) * 0.5;
    return;
  }
  // the pool: a surface line, faint swell, and expanding ripple rings
  const depth = (v - surface) / (1 - surface);
  if (v - surface < 1.1 / G.y) { out.b = 0.5; out.g = '_'; }
  else {
    const n = noise(u * 9 - t * 0.15, v * 40);
    if (n > 0.62) { out.b = 0.12 + depth * 0.06; out.g = '~'; }
  }
  for (let k = 0; k < DROPS; k++) {
    const period = 2.4 + hash(k, 7) * 2.6;
    const shifted = t + hash(k, 3) * period;
    const age = shifted % period;
    const cycle = Math.floor(shifted / period);
    const dx = u - hash(k, cycle + 11) * aspect;
    const dy = (v - (surface + 0.05 + hash(k, cycle + 23) * (0.92 - surface))) * 3.4; // perspective squash
    const r = age * 0.045;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const fade = 1 - age / period;
    if (age < 0.18 && dist < 0.02) { out.b = 1; out.g = 'o'; out.hl = true; }
    else if (Math.abs(dist - r) < 0.45 / G.y + age * 0.002) {
      out.b = 0.25 + fade * 0.65;
      out.g = Math.abs(dy) > Math.abs(dx) * 1.2 ? '-' : (dx > 0) === (dy > 0) ? '\\' : '/';
      out.hl = fade > 0.75;
      if (Math.abs(dy) < Math.abs(dx) * 0.5) out.g = dx > 0 ? ')' : '(';
    }
  }
}

export const SCENES = { trees: sakura, meadow, city, rain };

// ---------- glyph atlas ----------
// Every glyph in every colour, as plain pixels: one block of gw x gh per glyph.
function buildAtlas(size, cw, ch, dpr, colors) {
  const gw = Math.ceil(cw * dpr), gh = Math.ceil(ch * dpr);
  const canvas = document.createElement('canvas');
  canvas.width = gw;
  canvas.height = gh * GLYPHS.length * colors.length;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.font = `500 ${size * dpr}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  colors.forEach((c, k) => {
    ctx.fillStyle = c;
    for (let i = 1; i < GLYPHS.length; i++) ctx.fillText(GLYPHS[i], gw / 2, (k * GLYPHS.length + i + 0.5) * gh);
  });
  return { gw, gh, px: new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer) };
}

// Everything a tile needs to know about its size and its letters.
function measure(w, h, colors) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const size = 7;
  let cw = size * 0.62;
  const ch = size * 1.05;
  // cap the grid so phones and huge screens cost the same
  const maxCols = window.innerWidth < 720 ? 80 : 120;
  let cols = Math.floor(w / cw);
  if (cols > maxCols) { cw = w / maxCols; cols = maxCols; }
  cols = Math.max(1, cols);
  const rows = Math.max(1, Math.floor(h / ch));
  return { w: Math.round(w * dpr), h: Math.round(h * dpr), cols, rows, sw: cw * dpr, sh: ch * dpr, atlas: buildAtlas(size, cw, ch, dpr, colors) };
}

// ---------- tile ----------
const GLYPH_AT = Object.fromEntries([...GLYPHS].map((g, i) => [g, i]));

class AsciiTile {
  constructor(canvas, scene) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scene = SCENES[scene] || meadow;
    this.energy = 1;
    this.target = 1;
    this.visible = false;
    this.out = { b: 0, hl: false, g: null, c: -1 };
  }

  resize(size) {
    Object.assign(this, size);
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.image = this.ctx.createImageData(this.w, this.h);
    this.px = new Uint32Array(this.image.data.buffer);
    const ox = (this.w - this.cols * this.sw) / 2, oy = (this.h - this.rows * this.sh) / 2;
    this.xs = Array.from({ length: this.cols }, (_, i) => Math.round(ox + i * this.sw));
    this.ys = Array.from({ length: this.rows }, (_, j) => Math.round(oy + j * this.sh));
  }

  // Copies one glyph into the frame. A glyph that replaces another clears its cell first.
  glyph(i, j, g, color, clear) {
    const { px, w, h, atlas: { gw, gh, px: from } } = this;
    const x0 = Math.max(0, this.xs[i]), y0 = Math.max(0, this.ys[j]);
    const cols = Math.min(gw, w - x0), rows = Math.min(gh, h - y0);
    let a = (color * GLYPHS.length + g) * gw * gh;
    let b = y0 * w + x0;
    for (let y = 0; y < rows; y++, a += gw, b += w) {
      for (let x = 0; x < cols; x++) {
        const v = from[a + x];
        if (v || clear) px[b + x] = v;
      }
    }
  }

  draw(t) {
    if (!this.px) return;
    this.energy += (this.target - this.energy) * 0.06;
    const { cols, rows, out } = this;
    this.px.fill(0);
    const aspect = (cols * this.sw) / (rows * this.sh);
    G.x = cols / aspect; G.y = rows;
    const last = RAMP.length - 1;
    for (let j = 0; j < rows; j++) {
      const v = (j + 0.5) / rows;
      for (let i = 0; i < cols; i++) {
        const u = ((i + 0.5) / cols) * aspect;
        out.b = 0; out.hl = false; out.g = null; out.c = -1;
        this.scene(u, v, t, this.energy, aspect, out);
        const b = clamp01(out.b);
        if (b < 0.04) continue;
        const g = out.g ? GLYPH_AT[out.g] : Math.round(b * last);
        if (!g) continue;
        this.glyph(i, j, g, out.c >= 0 ? out.c : out.hl ? 3 : b > 0.62 ? 2 : b > 0.26 ? 1 : 0, false);
      }
    }
    if (this.scene.overlay) {
      this.scene.overlay(t, this.energy, aspect, (u, v, g, c) => {
        const i = Math.floor((u / aspect) * cols), j = Math.floor(v * rows);
        if (i < 0 || i >= cols || j < 0 || j >= rows) return;
        this.glyph(i, j, GLYPH_AT[g], c, true);
      });
    }
    this.ctx.putImageData(this.image, 0, 0);
  }
}

// ---------- player ----------
// Owns the tiles and the loop. It only ever hears from the page through messages, wherever it runs.
export function createPlayer() {
  const tiles = [];
  const still = 4.2; // a moment with a gust in progress
  const start = performance.now();
  let raf = 0, lastFrame = 0;

  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    if (now - lastFrame < 1000 / FPS - 4) return; // a little early is on time
    lastFrame = now;
    const t = (now - start) / 1000 + still;
    tiles.forEach((tile) => { if (tile.visible) tile.draw(t); });
  };

  const on = {
    add: ({ canvas, scene }) => tiles.push(new AsciiTile(canvas, scene)),
    size: ({ i, size }) => { tiles[i].resize(size); tiles[i].draw(still); },
    wind: ({ i, target }) => { tiles[i].target = target; },
    visible: ({ i, visible }) => {
      tiles[i].visible = visible;
      const any = tiles.some((tile) => tile.visible);
      if (any && !raf) raf = requestAnimationFrame(loop);
      if (!any && raf) { cancelAnimationFrame(raf); raf = 0; }
    },
  };
  return (message) => on[message.type](message);
}

/**
 * Starts the ASCII scenes on every canvas with data-ascii="<scene>".
 * Tiles only animate while on screen; with reduced motion each draws one still frame.
 */
export function initAsciiTiles(root, { reduced }) {
  const canvases = [...root.querySelectorAll('canvas[data-ascii]')];
  if (!canvases.length) return;

  const offscreen = 'transferControlToOffscreen' in canvases[0] && 'OffscreenCanvas' in window;
  let send;
  if (offscreen) {
    const worker = new Worker(new URL('./ascii-worker.js', import.meta.url), { type: 'module' });
    send = (message, transfer) => worker.postMessage(message, transfer);
  } else send = createPlayer();

  canvases.forEach((c) => {
    const canvas = offscreen ? c.transferControlToOffscreen() : c;
    send({ type: 'add', canvas, scene: c.dataset.ascii }, [canvas]);
  });

  if (!reduced) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => send({ type: 'visible', i: canvases.indexOf(en.target), visible: en.isIntersecting }));
    }, { rootMargin: '80px' });
    canvases.forEach((c) => io.observe(c));
  }

  // hovering or focusing a tile whips the wind up
  canvases.forEach((c, i) => {
    const card = c.closest('.service') || c;
    const up = () => send({ type: 'wind', i, target: 2.2 });
    const down = () => send({ type: 'wind', i, target: 1 });
    card.addEventListener('pointerenter', up);
    card.addEventListener('pointerleave', down);
    card.addEventListener('focusin', up);
    card.addEventListener('focusout', down);
  });

  const resize = (c) => {
    const { width, height } = c.getBoundingClientRect();
    const size = measure(width, height, (SCENES[c.dataset.ascii] || meadow).palette || COLORS);
    send({ type: 'size', i: canvases.indexOf(c), size });
  };

  // The letters are drawn once, in the real font, so wait for it.
  document.fonts.load('500 7px "IBM Plex Mono"').catch(() => {}).then(() => {
    const timers = new Map();
    const ro = new ResizeObserver((entries) => entries.forEach(({ target }) => {
      if (!timers.has(target)) {
        // The first time, one tile at a time, whenever the page has nothing else to do.
        timers.set(target, 0);
        (window.requestIdleCallback || setTimeout)(() => resize(target), { timeout: 1500 });
        return;
      }
      clearTimeout(timers.get(target));
      timers.set(target, setTimeout(() => resize(target), 120));
    }));
    canvases.forEach((c) => ro.observe(c));
  });
}
