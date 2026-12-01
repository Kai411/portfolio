// 1-bit ordered dithering (4x4 Bayer) on canvas.
// Used for the hero database and for images that "develop" as they scroll in.

const BAYER = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];
const threshold = (cx, cy) => (BAYER[(cy & 3) * 4 + (cx & 3)] + 0.5) / 16;

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function fitCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/**
 * The hero database: a stack of disks shaded by a moving light, drawn in dithered pixels.
 * Animatable params: resolve (0..1, how developed), gap (px between disks), light (radians), cell (px).
 */
export class DitherDatabase {
  constructor(canvas) {
    this.canvas = canvas;
    this.params = { resolve: 1, gap: 0, light: -0.55, cell: 3 };
    this.color = cssVar('--accent', '#3A3DFF');
    this.queued = false;
    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(canvas);
  }

  set(p) {
    Object.assign(this.params, p);
    this.request();
  }

  request() {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      this.draw();
    });
  }

  // Brightness 0..1 for a point, or -1 when it is empty space.
  sample(x, y, g) {
    const { cx, r, ry, top, diskH, disks, gap, light } = g;
    const u = (x - cx) / r;
    if (u < -1 || u > 1) return -1;
    const arc = ry * Math.sqrt(1 - u * u); // vertical offset of the ellipse edge at this x
    for (let k = 0; k < disks; k++) {
      const yTop = top + k * (diskH + gap);
      // top cap of disk k (ellipse)
      const dy = (y - yTop) / ry;
      if (u * u + dy * dy <= 1) {
        // cap: lit evenly, a touch brighter toward the light
        return 0.42 + 0.18 * Math.max(0, -Math.sin(light) * u + 0.3);
      }
      // body of disk k: between front edge of top cap and front edge of bottom
      if (y > yTop + arc && y <= yTop + diskH + arc) {
        // a dark seam where one disk meets the next
        if (k < disks - 1 && y > yTop + diskH + arc - 5) return 0;
        const theta = Math.asin(u);
        const lambert = Math.max(0, Math.cos(theta - light));
        const rim = 1 - Math.pow(Math.abs(u), 8) * 0.5;
        return Math.min(1, (0.08 + 0.92 * lambert) * rim);
      }
    }
    return -1;
  }

  draw() {
    const { ctx, w, h } = fitCanvas(this.canvas);
    const p = this.params;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = this.color;

    const r = w * 0.36;
    const ry = r * 0.24;
    const disks = 3;
    const gap = p.gap;
    const diskH = (h * 0.62 - gap * (disks - 1)) / disks;
    const geo = {
      cx: w / 2,
      r,
      ry,
      top: h * 0.14 - gap * 0.5,
      diskH: Math.max(20, diskH),
      disks,
      gap,
      light: p.light,
    };

    const cell = Math.max(2, Math.round(p.cell));
    const cols = Math.ceil(w / cell);
    const rows = Math.ceil(h / cell);
    const res = p.resolve;
    for (let j = 0; j < rows; j++) {
      const y = j * cell + cell / 2;
      for (let i = 0; i < cols; i++) {
        const x = i * cell + cell / 2;
        const b = this.sample(x, y, geo);
        if (b < 0) continue;
        // unresolved: only the brightest pixels show; resolve fills in the rest
        const v = b * res + (1 - res) * b * b * 0.4;
        if (v > threshold(i, j)) ctx.fillRect(i * cell, j * cell, cell, cell);
      }
    }
  }
}

/**
 * Dithers an <img> onto a canvas laid over it. `amount` 0 = pure 1-bit dither, 1 = the real image.
 */
export class DitherImage {
  constructor(img, canvas, { cell = 3, ink = '--accent', paper = '--white' } = {}) {
    this.img = img;
    this.canvas = canvas;
    this.cell = cell;
    this.ink = cssVar(ink, '#3A3DFF');
    this.paper = cssVar(paper, '#FFFFFF');
    this.luma = null;
    this.amount = 0;
    this.ready = false;
    const go = () => this.prepare();
    if (img.complete && img.naturalWidth) go();
    else img.addEventListener('load', go, { once: true });
    this.ro = new ResizeObserver(() => this.prepare());
    this.ro.observe(canvas);
  }

  prepare() {
    if (!this.img.naturalWidth) return;
    const { w, h } = fitCanvas(this.canvas);
    const cols = Math.ceil(w / this.cell);
    const rows = Math.ceil(h / this.cell);
    const off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    const octx = off.getContext('2d', { willReadFrequently: true });
    // object-fit: cover
    const ir = this.img.naturalWidth / this.img.naturalHeight;
    const cr = cols / rows;
    let sw = this.img.naturalWidth, sh = this.img.naturalHeight, sx = 0, sy = 0;
    if (ir > cr) { sw = sh * cr; sx = (this.img.naturalWidth - sw) / 2; }
    else { sh = sw / cr; sy = (this.img.naturalHeight - sh) / 2; }
    octx.drawImage(this.img, sx, sy, sw, sh, 0, 0, cols, rows);
    const data = octx.getImageData(0, 0, cols, rows).data;
    this.luma = new Float32Array(cols * rows);
    for (let i = 0; i < cols * rows; i++) {
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      this.luma[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    }
    // auto-levels: stretch the tonal range so dark or flat photos still dither with detail
    const sorted = Float32Array.from(this.luma).sort();
    const lo = sorted[Math.floor(sorted.length * 0.02)];
    const hi = sorted[Math.floor(sorted.length * 0.98)];
    const span = Math.max(0.05, hi - lo);
    for (let i = 0; i < this.luma.length; i++) {
      this.luma[i] = Math.min(1, Math.max(0, (this.luma[i] - lo) / span));
    }
    this.cols = cols;
    this.rows = rows;
    this.w = w;
    this.h = h;
    this.ready = true;
    this.render(this.amount, true);
  }

  render(amount, force = false) {
    const prev = this.amount;
    this.amount = amount;
    // the real image fades in over the last stretch, in steps so it feels digital
    const imgOpacity = Math.max(0, Math.min(1, (amount - 0.7) / 0.3));
    this.img.style.opacity = String(Math.round(imgOpacity * 5) / 5);
    if (!this.ready) return;
    if (!force && Math.abs(prev - amount) < 0.01) return;
    const ctx = this.canvas.getContext('2d');
    const { cols, rows, cell, luma } = this;
    ctx.fillStyle = this.paper;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.fillStyle = this.ink;
    // coarse to fine: pixel size shrinks as it develops
    const step = amount < 0.35 ? 2 : 1;
    // contrast pushes toward pure 1-bit early on
    const contrast = 1.8 - amount * 0.8;
    for (let j = 0; j < rows; j += step) {
      for (let i = 0; i < cols; i += step) {
        const l = luma[j * cols + i];
        const dark = Math.min(1, Math.max(0, (1 - l - 0.5) * contrast + 0.5));
        if (dark > threshold(i / step, j / step)) ctx.fillRect(i * cell, j * cell, cell * step, cell * step);
      }
    }
  }
}
