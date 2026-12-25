/* The article: one line in ink, set in the middle of a page of grey newsprint.
   Scrolling zooms out from the line while the words around it turn from censored nonsense into the real text.
   The text itself lives in index.html (.copy); this only sets it on a canvas, word by word. */
const GREY = '#8A91A5',
  BAR = '#D3D7DF',
  FACE = '"Host Grotesk", system-ui, sans-serif';
// What the page seems to say before it makes sense.
const NOISE =
  'a of it so an if up owl tin jam fog elm moth kelp lamp oats dusk pear velvet anchor walnut button pigeon marble teapot lantern gravel mitten harbour cactus thimble orchard biscuit saddle trombone umbrella cinnamon porcelain telescope marmalade chandelier wheelbarrow hippopotamus'.split(
    ' ',
  );
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b),
  smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
// The same "random" number for the same word every time, so nothing flickers as you scroll back and forth.
const dice = (n) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

export class Article {
  constructor(el) {
    this.line = el.querySelector('h2');
    this.canvas = el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    // Every word in order. Paragraphs marked data-more are left out where there is no room for them.
    const read = (all) =>
      [...el.querySelectorAll('.copy > *')]
        .filter((p) => all || !p.closest('[data-more]'))
        .map((p) => ({ head: p.tagName === 'H3', words: p.textContent.trim().split(/\s+/) }));
    this.long = read(true);
    this.short = read(false);
  }

  font(size, head) {
    this.ctx.font = `${head ? 600 : 500} ${size}px ${FACE}`;
  }

  // Measures every word once, at 100px. The rest is arithmetic.
  measure(text) {
    return text.map((p) => {
      this.font(100, p.head);
      const wide = (t) => this.ctx.measureText(t).width / 100;
      return { head: p.head, space: wide(' '), words: p.words.map((t) => ({ t, w: wide(t) })) };
    });
  }

  // Breaks one paragraph into lines, sharing the slack evenly between them so no line is left full of holes.
  // Widths are in ems. Returns the index each line ends before.
  lines(p, width, indent) {
    const n = p.words.length,
      cost = Array(n + 1).fill(Infinity),
      next = Array(n + 1).fill(n);
    cost[n] = 0;
    for (let i = n - 1; i >= 0; i--) {
      let used = i ? 0 : indent;
      for (let j = i; j < n; j++) {
        used += p.words[j].w + (j > i ? p.space : 0);
        if (used > width && j > i) break;
        const slack = j === n - 1 ? 0 : (width - used) / Math.max(j - i, 0.5),
          c = slack * slack + cost[j + 1];
        if (c < cost[i]) {
          cost[i] = c;
          next[i] = j + 1;
        }
      }
    }
    const ends = [];
    for (let i = 0; i < n; i = next[i]) ends.push(next[i]);
    return ends;
  }

  // Sets the text in columns that leave room for the line. Returns null when it does not fit.
  set(text, size, rows, box) {
    const { w, h, pad, cols, gut, gapH } = box,
      lh = h / rows,
      colW = (w - gut * (cols - 1)) / cols,
      above = Math.max(0, Math.floor((h - gapH) / 2 / lh)),
      slots = [],
      out = [];
    for (let c = 0; c < cols; c++) {
      const cut = cols === 2 || c === 1 || c === 2; // the line sits across the middle columns
      for (let r = 0; r < rows; r++) if (!cut || r < above || r >= rows - above) slots.push([c, r]);
    }
    let at = 0;
    for (const [n, p] of text.entries()) {
      const indent = !p.head && n && !text[n - 1].head ? 1.2 : 0;
      // A heading never sits alone at the foot of a run of lines.
      if (p.head && slots[at + 1] && slots[at + 1][1] !== slots[at][1] + 1) at++;
      let from = 0;
      for (const to of this.lines(p, colW / size, indent)) {
        if (at >= slots.length) return null;
        const [c, r] = slots[at++],
          line = p.words.slice(from, to),
          start = from ? 0 : indent * size,
          set = line.reduce((a, o) => a + o.w * size, start);
        // Straight column edges, as in a newspaper. Two narrow columns read better with a loose right edge.
        const gap = to < p.words.length && cols > 2 && line.length > 1 ? (colW - set) / (line.length - 1) : p.space * size;
        let x = pad + c * (colW + gut) + start;
        for (const o of line) {
          out.push({ t: o.t, w: o.w * size, head: p.head, x, y: pad + (r + 0.5) * lh });
          x += o.w * size + gap;
        }
        // Short lines are padded with words that turn out not to be there, so the censored page has no holes in it.
        const edge = pad + c * (colW + gut) + colW;
        while (to === p.words.length && edge - x > size * 1.5) {
          const left = edge - x,
            w = Math.min(left, size * (1.5 + 3.5 * dice(out.length + 0.75)));
          out.push({ t: '', w: left - w < size * 1.8 ? left : w, head: false, x, y: pad + (r + 0.5) * lh });
          x += out.at(-1).w + p.space * size;
        }
        from = to;
      }
    }
    return { words: out, size };
  }

  // The largest type that lets the whole text fill the page.
  best(text, box) {
    for (let rows = 8; rows < 140; rows++) {
      const lh = box.h / rows;
      if (!this.set(text, lh / 1.46, rows, box)) continue;
      let lo = lh / 1.46,
        hi = lh / 1.3;
      for (let i = 0; i < 7; i++) {
        const mid = (lo + hi) / 2;
        if (this.set(text, mid, rows, box)) lo = mid;
        else hi = mid;
      }
      return this.set(text, lo, rows, box);
    }
    return null;
  }

  fit(W, H) {
    this.W = W;
    this.H = H;
    const lineW = this.line.offsetWidth,
      lineH = this.line.offsetHeight,
      pad = clamp(W * 0.017, 16, 28),
      cols = W < 1000 ? 2 : 4;
    const box = { w: W - pad * 2, h: H - pad * 2, pad, cols, gut: cols === 2 ? 16 : pad * 1.2, gapH: lineH * 1.2 };
    let page = this.best(this.measure(this.long), box);
    if (!page || page.size < 14) page = this.best(this.measure(this.short), box) || page;
    this.words = page ? page.words : [];
    this.size = page ? page.size : 0;
    // How far in the page starts: the line takes up most of the width.
    this.zoom = Math.max(1, Math.min((W * (cols === 2 ? 0.9 : 0.8)) / lineW, (H * 0.56) / lineH));

    this.font(this.size);
    const noise = NOISE.map((t) => ({ t, w: this.ctx.measureText(t).width })),
      far = Math.hypot(W, H) / 2;
    this.words.forEach((o, i) => {
      const near = noise
        .filter((n) => n.w <= o.w * 1.05)
        .sort((a, b) => b.w - a.w)
        .slice(0, 4);
      // A little over half the words start under a bar. The rest start as the wrong word.
      o.wrong = dice(i) > 0.55 && near.length ? near[Math.floor(dice(i + 0.5) * near.length)].t : '';
      // Words clear from the middle outwards, each just after it comes into view.
      o.at = 0.14 + 0.52 * (Math.hypot(o.x + o.w / 2 - W / 2, o.y - H / 2) / far) + 0.2 * dice(i + 0.25);
    });
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.z = -1;
    this.up = -1;
  }

  // z: 0 zoomed in and censored, 1 the whole article. up: 0 in place, 1 gone.
  draw(z, up, calm) {
    if (calm) z = 1;
    if (up !== this.up) {
      this.up = up;
      this.canvas.style.opacity = clamp(1 - up * 1.25);
      this.canvas.style.transform = calm ? '' : `translate3d(0,${-up * this.H * 0.6}px,0)`;
    }
    if (z === this.z) return;
    this.z = z;
    const { ctx, W, H, dpr, size } = this,
      s = Math.pow(this.zoom, 1 - smooth(0, 1, z)), // an even zoom: the same ratio for the same scroll
      k = s * dpr,
      ox = (W / 2) * (1 - s),
      oy = (H / 2) * (1 - s);
    this.line.style.transform = `translate(-50%,-50%) scale(${s})`;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(k, 0, 0, k, ox * dpr, oy * dpr);
    ctx.textBaseline = 'alphabetic';
    let head = null;
    const tall = size * 1.04;
    for (const o of this.words) {
      if ((o.x + o.w) * s + ox < 0 || o.x * s + ox > W || (o.y + size) * s + oy < 0 || (o.y - size) * s + oy > H)
        continue;
      if (o.head !== head) {
        head = o.head;
        this.font(size, head);
      }
      const p = clamp((z - o.at) / 0.13),
        // A wrong word is struck out first. Then the bar pulls away and the right word is under it.
        a = o.wrong ? clamp(p * 2) : 1,
        b = o.wrong ? clamp(p * 2 - 1) : p;
      if (a < 1 || b > 0) {
        ctx.fillStyle = GREY;
        ctx.fillText(a < 1 ? o.wrong : o.t, o.x, o.y + size * 0.34, a < 1 ? o.w : undefined);
      }
      if (a > 0 && b < 1) {
        ctx.fillStyle = BAR;
        ctx.fillRect(o.x + o.w * b, o.y - tall / 2, o.w * (a - b), tall);
      }
    }
  }
}
