// Animated ASCII scenes for the service tiles.
// Each tile is a grid of monospace cells; a scene function returns a brightness
// (0..1) and a highlight flag for every cell, and that picks a glyph from a density
// ramp and a colour from a four-step palette. One rAF loop drives every visible tile.

const RAMP = ' .:-~+=ox08%@';
const EXTRA = '|/\\_,*o()';
const GLYPHS = RAMP + EXTRA;
const COLORS = ['#2A3B50', '#4346E8', '#8E90FF', '#F5F6F2']; // dim, accent, pale, paper
const FPS = 30;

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
  const n = hash(Math.floor((u - t * 0.08 * energy) * 38), Math.floor((v + Math.sin(u * 3 + t) * 0.01) * 30));
  return n > 0.965 ? 0.08 + (n - 0.965) * 4 : 0;
}

// ---------- scenes ----------
// Every scene gets (u, v, t, energy, aspect, out). u runs 0..aspect left to right,
// v runs 0..1 top to bottom, both in units of tile height. It writes out.b (0..1),
// out.hl (draw in the highlight colour) and optionally out.g, a glyph to use
// instead of the density ramp.

const lean = (s) => (s > 0.22 ? '/' : s < -0.22 ? '\\' : '|');

// Web apps: two trees in the wind. Trunks bend, canopies ripple, gusts flip leaves pale.
const TREES = [
  { x: 0.4, ground: 0.6, top: 0.08, r: 0.19, lobes: [[0, -0.1, 0.9], [-0.55, 0.4, 0.75], [0.55, 0.35, 0.78], [-0.15, 0.8, 0.72], [0.4, 0.85, 0.6]] },
  { x: 0.93, ground: 0.6, top: 0.3, r: 0.11, lobes: [[0, 0, 1], [-0.6, 0.5, 0.7], [0.5, 0.55, 0.7]] },
];
function trees(u, v, t, e, aspect, out) {
  out.b = air(u, v, t, e);
  for (const tr of TREES) {
    const tx = tr.x * aspect;
    const height = tr.ground - tr.top;
    const yh = clamp01((tr.ground - v) / height); // 0 at the roots, 1 at the crown
    const w = wind(tx, t, e);
    const sway = w * 0.075 + Math.sin(t * 1.9 + tr.x * 5) * 0.006 * e;
    const bend = (y) => sway * Math.pow(y, 1.7);
    const px = u - tx - bend(yh);
    const slope = (bend(yh + 0.02) - bend(yh)) / (0.02 * height) * 1.0;

    // trunk and two limbs
    const trunkTop = 0.55;
    const tw = 0.013 * (1.3 - yh);
    if (v <= tr.ground && yh < trunkTop && Math.abs(px) < Math.max(tw, 0.009)) {
      out.b = 0.5; out.g = lean(slope); out.hl = false;
    }
    const limbY = tr.ground - height * 0.42;
    if (v < limbY && yh < 0.78) {
      const k = (limbY - v) * 0.85;
      if (Math.abs(px - k) < 0.009 || Math.abs(px + k) < 0.009) {
        out.b = 0.45; out.g = Math.abs(px - k) < 0.009 ? lean(slope + 1) : lean(slope - 1); out.hl = false;
      }
    }

    // canopy
    const cy = tr.top + tr.r;
    const flutter = (noise(u * 12 + t * 2.4 * e, v * 12) - 0.5) * 0.012 * e;
    const cx = px - flutter;
    let best = 0, flip = false;
    for (const [ox, oy, sz] of tr.lobes) {
      const lx = cx - ox * tr.r, ly = v - (cy + oy * tr.r);
      const rr = tr.r * sz;
      const d = Math.sqrt(lx * lx * 1.25 + ly * ly) / rr;
      // the windward edge is combed flat, the lee edge frays
      const edge = 1 + (fbm(cx * 16 - t * 0.9 * e, v * 16) - 0.5) * 0.55 + (lx > 0 ? w * 0.08 : -w * 0.05);
      if (d > edge) continue;
      const shade = clamp01(0.55 + (-lx * 0.5 - ly * 0.9) / rr * 0.6);
      const clumps = fbm(cx * 26, v * 26 + t * 0.3 * e);
      const val = (0.18 + 0.8 * shade * (0.35 + 0.65 * clumps)) * (0.55 + 0.45 * sstep(edge, edge - 0.3, d));
      if (val > best) best = val;
      if (noise(cx * 34 - t * 4 * e, v * 34) * w > 0.75) flip = true;
    }
    if (best > 0) { out.b = Math.max(out.b, best + (flip ? 0.2 : 0)); out.hl = flip; out.g = null; }
  }
  // ground
  if (v > 0.6 && v < 0.64) {
    const s = (wind(u, t, e) - 0.6) * 1.4 + (noise(u * 20, t) - 0.5) * 0.6;
    out.b = 0.32 + noise(u * 40, 1) * 0.2; out.g = hash(Math.floor(u * 60), 2) > 0.5 ? lean(s) : ','; out.hl = false;
  } else if (v >= 0.64) {
    out.b = noise(u * 30, v * 20) > 0.7 ? 0.1 : 0; out.g = null;
  }
}

// Web design: a meadow. Every blade leans with the wind, gusts sweep across as waves.
function meadow(u, v, t, e, aspect, out) {
  out.b = air(u, v, t, e);
  const horizon = 0.3;
  if (v < horizon) return;
  const depth = (v - horizon) / (1 - horizon); // 0 far, 1 near
  const col = Math.floor(u * 70), row = Math.floor(v * 60);
  const w = wind(u - depth * 0.1, t, e);
  const sway = Math.sin(t * 2.1 + u * 9 + depth * 4) * 0.25 * e;
  const s = (w - 0.35) * 1.3 + sway;
  const density = 0.18 + depth * 0.6;
  const r = hash(col, row);
  if (r < density) {
    out.b = 0.14 + depth * 0.45 + r * 0.15;
    out.g = depth < 0.18 ? (r < 0.5 ? '.' : ',') : lean(s);
    out.hl = w > 1.25 && hash(col, row + 99) > 0.55;
  }
  // flower heads ride on top of the blades
  if (hash(col, row + 7) > 0.965 && depth > 0.12) {
    out.b = 0.85; out.g = depth > 0.6 ? '*' : 'o'; out.hl = hash(col, 3) > 0.5;
  }
}

// Architecture: layered mountain ranges, stable and structural, with clouds drifting past.
function ridges(u, v, t, e, aspect, out) {
  out.b = air(u, v, t, e) * 0.7;
  // each range is a handful of peaks; nearer ranges sit lower and are gentler
  const ridgeH = (i, x) => {
    let m = 0;
    for (let k = -1; k < 4; k++) {
      const px = ((k + 0.2 + hash(i, k + 5) * 0.6) / 3) * aspect;
      const wdt = 0.16 + hash(i, k + 9) * 0.12 + i * 0.03;
      const p = clamp01(1 - Math.abs(x - px) / wdt);
      m = Math.max(m, p * p * (3 - 2 * p) * (0.7 + hash(i, k + 13) * 0.3));
    }
    return 0.42 + i * 0.075 - (0.26 - i * 0.04) * (m + (noise(x * 14 + i * 3, i) - 0.5) * 0.08);
  };
  // the sun sits low, behind the farthest range
  const sx = u - aspect * 0.68, sy = v - 0.17;
  const sd = Math.sqrt(sx * sx + sy * sy);
  if (sd < 0.055) { out.b = 0.9; out.g = sd < 0.038 ? '@' : 'o'; out.hl = sd < 0.038; }
  else if (sd < 0.1 && hash(Math.floor(u * 80), Math.floor(v * 60)) > 0.75) { out.b = 0.12; out.g = '.'; }
  // long, thin clouds drifting right
  const cx = u - t * 0.03 * (0.5 + e * 0.5);
  const c = fbm(cx * 5, v * 18 + t * 0.02) * sstep(0.3, 0.12, v) * sstep(0.03, 0.08, v);
  if (c > 0.63) { out.b = 0.3 + (c - 0.63) * 3; out.g = c > 0.7 ? '~' : '-'; out.hl = c > 0.75; }
  for (let i = 0; i < 4; i++) {
    const h = ridgeH(i, u);
    if (v < h) continue;
    const below = v - h;
    const step = 0.012;
    const slope = (ridgeH(i, u + step) - ridgeH(i, u - step)) / (2 * step);
    out.hl = false;
    if (below < 0.024 * (1 + Math.min(Math.abs(slope), 3) * 0.6)) {
      // the lit ridge line
      out.b = 0.5 + i * 0.1;
      out.g = slope < -0.5 ? '/' : slope > 0.5 ? '\\' : '_';
      out.hl = i === 0 && slope < 0;
    } else {
      // rock face: the sunward side is lighter, texture thins with depth into the range
      const lit = slope < 0 ? 0.14 : 0;
      const tex = noise(u * 30 + i * 7, v * 26);
      const val = 0.08 + i * 0.05 + lit + tex * 0.2 - below * 1.2;
      out.b = val > 0.12 ? val : 0;
      out.g = null;
    }
  }
}

// Databases: rain falling into a pool that keeps every ripple.
const DROPS = 14;
function rain(u, v, t, e, aspect, out) {
  out.b = 0;
  const surface = 0.52;
  const slant = 0.1 + 0.08 * e;
  if (v < surface) {
    // streaks: each column carries drops with their own speed and spacing
    const sx = u + (surface - v) * slant;
    const col = Math.floor(sx * 40);
    const speed = 0.55 + hash(col, 1) * 0.45;
    const y = v - t * speed * (0.85 + e * 0.25) + hash(col, 2) * 7;
    const span = 0.22 + hash(col, 5) * 0.25;
    const cell = Math.floor(y / span);
    const frac = y / span - cell;
    if (hash(col, cell) > 0.4 && frac > 0.8) {
      out.b = 0.28 + (frac - 0.8) * 3; out.g = slant > 0.14 ? '/' : '|'; out.hl = frac > 0.96;
    } else out.b = air(u, v, t, e) * 0.5;
    return;
  }
  // the pool: a surface line, faint swell, and expanding ripple rings
  const depth = (v - surface) / (1 - surface);
  if (v - surface < 0.02) { out.b = 0.5; out.g = '_'; }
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
    else if (Math.abs(dist - r) < 0.008 + age * 0.002) {
      out.b = 0.25 + fade * 0.65;
      out.g = Math.abs(dy) > Math.abs(dx) * 1.2 ? '-' : (dx > 0) === (dy > 0) ? '\\' : '/';
      out.hl = fade > 0.75;
      if (Math.abs(dy) < Math.abs(dx) * 0.5) out.g = dx > 0 ? ')' : '(';
    }
  }
}

export const SCENES = { trees, meadow, ridges, rain };

// ---------- glyph atlas ----------
function buildAtlas(font, cw, ch, dpr) {
  const atlas = document.createElement('canvas');
  atlas.width = Math.ceil(cw * GLYPHS.length * dpr);
  atlas.height = Math.ceil(ch * COLORS.length * dpr);
  const ctx = atlas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  COLORS.forEach((c, row) => {
    ctx.fillStyle = c;
    for (let i = 1; i < GLYPHS.length; i++) ctx.fillText(GLYPHS[i], i * cw + cw / 2, row * ch + ch / 2);
  });
  return atlas;
}

// ---------- tile ----------
class AsciiTile {
  constructor(canvas, scene) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scene = SCENES[scene] || trees;
    this.energy = 1;
    this.target = 1;
    this.visible = false;
    this.out = { b: 0, hl: false, g: null };
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const narrow = window.innerWidth < 720;
    const size = narrow ? 10 : 11;
    this.cw = size * 0.62;
    this.ch = size * 1.18;
    // cap the grid so phones and huge screens cost the same
    const maxCols = narrow ? 64 : 80;
    let cols = Math.floor(rect.width / this.cw);
    if (cols > maxCols) { this.cw = rect.width / maxCols; cols = maxCols; }
    this.cols = Math.max(1, cols);
    this.rows = Math.max(1, Math.floor(rect.height / this.ch));
    this.w = rect.width; this.h = rect.height;
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.dpr = dpr;
    this.atlas = buildAtlas(`500 ${size}px "IBM Plex Mono", ui-monospace, monospace`, this.cw, this.ch, dpr);
  }

  draw(t) {
    this.energy += (this.target - this.energy) * 0.06;
    const { ctx, cols, rows, cw, ch, dpr, out, atlas } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const aspect = (cols * cw) / (rows * ch);
    const sw = cw * dpr, shh = ch * dpr;
    const ox = (this.w - cols * cw) / 2 * dpr, oy = (this.h - rows * ch) / 2 * dpr;
    const last = RAMP.length - 1;
    for (let j = 0; j < rows; j++) {
      const v = (j + 0.5) / rows;
      for (let i = 0; i < cols; i++) {
        const u = ((i + 0.5) / cols) * aspect;
        out.b = 0; out.hl = false; out.g = null;
        this.scene(u, v, t, this.energy, aspect, out);
        const b = clamp01(out.b);
        if (b < 0.04) continue;
        const gi = out.g ? GLYPHS.indexOf(out.g) : Math.round(b * last);
        if (gi <= 0) continue;
        const color = out.hl ? 3 : b > 0.62 ? 2 : b > 0.26 ? 1 : 0;
        ctx.drawImage(atlas, gi * sw, color * shh, sw, shh, ox + i * sw, oy + j * shh, sw, shh);
      }
    }
  }
}

/**
 * Starts the ASCII scenes on every canvas with data-ascii="<scene>".
 * Tiles only animate while on screen; with reduced motion each draws one still frame.
 */
export function initAsciiTiles(root, { reduced }) {
  const tiles = [...root.querySelectorAll('canvas[data-ascii]')].map((c) => new AsciiTile(c, c.dataset.ascii));
  if (!tiles.length) return;
  const still = 4.2; // a moment with a gust in progress

  const drawStill = () => tiles.forEach((tile) => tile.draw(still));

  let raf = 0, lastFrame = 0;
  const start = performance.now();
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    if (now - lastFrame < 1000 / FPS) return;
    lastFrame = now;
    const t = (now - start) / 1000 + still;
    tiles.forEach((tile) => { if (tile.visible) tile.draw(t); });
  };
  const sync = () => {
    const any = tiles.some((tile) => tile.visible);
    if (any && !raf) raf = requestAnimationFrame(loop);
    if (!any && raf) { cancelAnimationFrame(raf); raf = 0; }
  };

  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      const tile = tiles.find((x) => x.canvas === en.target);
      tile.visible = en.isIntersecting;
    });
    if (!reduced) sync();
  }, { rootMargin: '80px' });
  tiles.forEach((tile) => io.observe(tile.canvas));

  // hovering or focusing a tile whips the wind up
  tiles.forEach((tile) => {
    const card = tile.canvas.closest('.service') || tile.canvas;
    const up = () => { tile.target = 2.2; };
    const down = () => { tile.target = 1; };
    card.addEventListener('pointerenter', up);
    card.addEventListener('pointerleave', down);
    card.addEventListener('focusin', up);
    card.addEventListener('focusout', down);
  });

  let rt = 0;
  const ro = new ResizeObserver(() => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      tiles.forEach((tile) => tile.resize());
      if (reduced) drawStill();
    }, 120);
  });
  tiles.forEach((tile) => ro.observe(tile.canvas));

  document.fonts.ready.then(() => {
    tiles.forEach((tile) => tile.resize());
    drawStill();
  });
  drawStill();
}
