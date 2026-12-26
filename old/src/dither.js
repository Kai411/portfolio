// 1-bit ordered dithering (4x4 Bayer) on canvas.
// Used for the hero database and for images that "develop" as they scroll in.

const BAYER = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];
const LEVEL = BAYER.map((v) => (v + 0.5) / 16);

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

// A CSS colour as one pixel of an ImageData, read as a 32-bit number.
function pixel(color) {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  return new Uint32Array(ctx.getImageData(0, 0, 1, 1).data.buffer)[0];
}

// The canvas holds one pixel per dither cell and the browser scales it up with hard edges,
// so a frame is one small image instead of thousands of rectangles.
class Grid {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.style.imageRendering = 'pixelated';
  }

  size(cols, rows) {
    if (this.image && this.image.width === cols && this.image.height === rows) return;
    this.canvas.width = cols;
    this.canvas.height = rows;
    this.image = this.ctx.createImageData(cols, rows);
    this.px = new Uint32Array(this.image.data.buffer);
  }

  show() {
    this.ctx.putImageData(this.image, 0, 0);
  }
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
    this.ink = pixel(this.color);
    this.grid = new Grid(canvas);
    this.queued = false;
    this.w = 0;
    this.ro = new ResizeObserver(([e]) => {
      this.w = e.contentRect.width;
      this.h = e.contentRect.height;
      this.draw();
    });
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

  draw() {
    const { w, h, grid, ink, params: p } = this;
    if (!w) return;
    const cell = Math.max(2, Math.round(p.cell));
    const cols = Math.ceil(w / cell);
    const rows = Math.ceil(h / cell);
    grid.size(cols, rows);
    const { px } = grid;
    px.fill(0);

    const r = w * 0.36;
    const ry = r * 0.24;
    const disks = 3;
    const { gap, light } = p;
    const diskH = Math.max(20, (h * 0.62 - gap * (disks - 1)) / disks);
    const top = h * 0.14 - gap * 0.5;
    const res = p.resolve;
    // unresolved: only the brightest pixels show; resolve fills in the rest
    const develop = (b) => b * res + (1 - res) * b * b * 0.4;
    for (let i = 0; i < cols; i++) {
      const u = (i * cell + cell / 2 - w / 2) / r;
      if (u < -1 || u > 1) continue;
      // Everything but the height is the same all the way down a column.
      const arc = ry * Math.sqrt(1 - u * u); // vertical offset of the ellipse edge at this x
      // cap: lit evenly, a touch brighter toward the light
      const cap = develop(0.42 + 0.18 * Math.max(0, -Math.sin(light) * u + 0.3));
      const lambert = Math.max(0, Math.cos(Math.asin(u) - light));
      const rim = 1 - Math.pow(Math.abs(u), 8) * 0.5;
      const body = develop(Math.min(1, (0.08 + 0.92 * lambert) * rim));
      for (let j = 0; j < rows; j++) {
        const y = j * cell + cell / 2;
        for (let k = 0; k < disks; k++) {
          const yTop = top + k * (diskH + gap);
          let v = -1;
          if (Math.abs(y - yTop) <= arc) v = cap; // the ellipse on top of the disk
          else if (y > yTop + arc && y <= yTop + diskH + arc)
            v = k < disks - 1 && y > yTop + diskH + arc - 5 ? 0 : body; // a dark seam where one disk meets the next
          if (v < 0) continue;
          if (v > LEVEL[(j & 3) * 4 + (i & 3)]) px[j * cols + i] = ink;
          break;
        }
      }
    }
    grid.show();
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
    this.ink = pixel(cssVar(ink, '#3A3DFF'));
    this.paper = pixel(cssVar(paper, '#FFFFFF'));
    this.grid = new Grid(canvas);
    this.luma = null;
    this.amount = 0;
    this.ready = false;
    // Decode first and wait for a quiet moment, so several images arriving together do not hold up the page.
    const idle = window.requestIdleCallback || setTimeout;
    const go = () => img.decode().catch(() => {}).then(() => idle(() => this.prepare(), { timeout: 1000 }));
    if (img.complete && img.naturalWidth) go();
    else img.addEventListener('load', go, { once: true });
    this.ro = new ResizeObserver(() => this.ready && this.prepare());
    this.ro.observe(canvas);
  }

  prepare() {
    if (!this.img.naturalWidth) return;
    const { offsetWidth: w, offsetHeight: h } = this.canvas;
    if (!w || (this.ready && w === this.w && h === this.h)) return;
    const cols = Math.ceil(w / this.cell);
    const rows = Math.ceil(h / this.cell);
    const off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    const octx = off.getContext('2d', { willReadFrequently: true });
    // object-fit: cover
    const { naturalWidth: iw, naturalHeight: ih } = this.img;
    const k = Math.max(cols / iw, rows / ih);
    octx.drawImage(this.img, (cols - iw * k) / 2, (rows - ih * k) / 2, iw * k, ih * k);
    const data = octx.getImageData(0, 0, cols, rows).data;
    this.luma = new Float32Array(cols * rows);
    for (let i = 0; i < cols * rows; i++) {
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      this.luma[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    }
    // auto-levels: stretch the tonal range so dark or flat photos still dither with detail
    const bins = new Uint32Array(1025);
    this.luma.forEach((l) => bins[(l * 1024) | 0]++);
    const level = (share) => {
      let i = 0;
      for (let n = this.luma.length * share; (n -= bins[i]) > 0; ) i++;
      return i / 1024;
    };
    const lo = level(0.02);
    const hi = level(0.98);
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
    const opacity = String(Math.round(imgOpacity * 5) / 5);
    if (this.img.style.opacity !== opacity) this.img.style.opacity = opacity;
    if (!this.ready) return;
    if (!force && Math.abs(prev - amount) < 0.01) return;
    if (!force && opacity === '1' && this.covered) return; // the real image hides every pixel
    this.covered = opacity === '1';
    const { cols, rows, luma, grid, ink, paper } = this;
    grid.size(cols, rows);
    const { px } = grid;
    // coarse to fine: pixel size shrinks as it develops
    const step = amount < 0.35 ? 2 : 1;
    // contrast pushes toward pure 1-bit early on
    const contrast = 1.8 - amount * 0.8;
    for (let j = 0; j < rows; j++) {
      const row = (j - (j % step)) * cols;
      const level = ((j / step) & 3) * 4;
      for (let i = 0; i < cols; i++) {
        const dark = (0.5 - luma[row + i - (i % step)]) * contrast + 0.5;
        px[j * cols + i] = dark > LEVEL[level + ((i / step) & 3)] ? ink : paper;
      }
    }
    grid.show();
  }
}
