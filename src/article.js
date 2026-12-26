/* The article: one line in ink, set in the middle of a page of grey newsprint.
   Scrolling zooms out from the line while the words around it turn from censored nonsense into the real text.
   The text itself lives in index.html (.copy); this only sets it, word by word.
   On a phone every word is an SVG element on one sheet that the browser zooms, so a frame costs only the words that change.
   On larger screens, where the sheet would be too big to keep, each frame is drawn on a canvas. */
const GREY = '#8A91A5',
  BAR = '#D3D7DF',
  FACE = '"Host Grotesk", system-ui, sans-serif';
// What the page seems to say before it makes sense.
const NOISE =
  'a of it so an if up owl tin jam fog elm moth kelp lamp oats dusk pear velvet anchor walnut button pigeon marble teapot lantern gravel mitten harbour cactus thimble orchard biscuit saddle trombone umbrella cinnamon porcelain telescope marmalade chandelier wheelbarrow hippopotamus'.split(
    ' ',
  );
const SVG = 'http://www.w3.org/2000/svg';
// The sheet is made of strips, one below the other. The browser repaints only the strips with a change on them.
const STRIPS = 8;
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
    this.sheet = document.createElement('div');
    this.sheet.className = 'sheet';
    this.sheet.setAttribute('aria-hidden', 'true');
    this.idle = 0;
    this.canvas.after(this.sheet);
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
      const pick = dice(i) > 0.55 && near.length ? near[Math.floor(dice(i + 0.5) * near.length)] : null;
      o.wrong = pick ? pick.t : '';
      o.squeeze = pick && pick.w > o.w ? o.w / pick.w : 1; // so a wrong word never runs into the next one
      // Words clear from the middle outwards, each just after it comes into view.
      o.at = 0.14 + 0.52 * (Math.hypot(o.x + o.w / 2 - W / 2, o.y - H / 2) / far) + 0.2 * dice(i + 0.25);
    });
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.z = -1;
    this.up = -1;
    this.phone = W < 760;
    this.canvas.hidden = this.phone;
    this.canvas.width = this.phone ? 0 : Math.round(W * dpr);
    this.canvas.height = this.phone ? 0 : Math.round(H * dpr);
    this.sheet.replaceChildren();
    this.ready = false;
    this.turn = 0;
    // Set the sheet while nothing else is going on, so it is there before anyone scrolls to it.
    if (this.phone && !this.idle)
      this.idle = (window.requestIdleCallback || setTimeout)(() => {
        this.idle = 0;
        if (this.phone && !this.ready) this.lay();
      });
  }

  // Puts every word on the sheet at the size it has when the page is zoomed in. From there it only ever shrinks.
  lay() {
    const { zoom, size, W, H, sheet } = this,
      at = (v) => (v * zoom).toFixed(2),
      add = (tag, x, y) => {
        const el = document.createElementNS(SVG, tag);
        el.setAttribute('x', at(x));
        el.setAttribute('y', at(y));
        strip.append(el);
        return el;
      },
      strips = Array.from({ length: STRIPS }, () => document.createElementNS(SVG, 'svg'));
    let strip;
    this.ready = true;
    sheet.style.width = W * zoom + 'px';
    sheet.style.height = H * zoom + 'px';
    sheet.style.fontSize = size * zoom + 'px';
    for (const o of this.words) {
      o.strip = Math.floor(clamp(o.y / H, 0, 0.999) * STRIPS);
      strip = strips[o.strip];
      o.p = -1;
      o.shown = null;
      // Both words are there from the start and take turns, so no text is set again while scrolling.
      o.els = [o.wrong, o.t].map((t, i) => {
        if (!t) return null;
        const el = add('text', o.x, o.y + size * 0.34);
        el.textContent = t;
        if (o.head) el.setAttribute('class', 'head');
        if (!i && o.squeeze < 1) {
          el.setAttribute('textLength', at(o.w));
          el.setAttribute('lengthAdjust', 'spacingAndGlyphs');
        }
        return el;
      });
      o.bar = add('rect', o.x, o.y - size * 0.52);
      o.bar.setAttribute('height', at(size * 1.04));
      this.change(o, 0);
    }
    sheet.replaceChildren(...strips);
  }

  // One word on the sheet. p: 0 censored, 1 the right word.
  change(o, p) {
    o.p = p;
    const { zoom } = this,
      { a, b } = this.state(o, p),
      shown = a < 1 ? 0 : b > 0 ? 1 : -1; // the wrong word, the right one, or neither
    if (shown !== o.shown) {
      o.shown = shown;
      o.els.forEach((el, i) => el && el.setAttribute('visibility', i === shown ? 'inherit' : 'hidden'));
    }
    if (b) o.bar.setAttribute('x', ((o.x + o.w * b) * zoom).toFixed(2));
    o.bar.setAttribute('width', (o.w * (a - b) * zoom).toFixed(2));
  }

  // A wrong word is struck out first (a). Then the bar pulls away (b) and the right word is under it.
  state(o, p) {
    return o.wrong ? { a: clamp(p * 2), b: clamp(p * 2 - 1) } : { a: 1, b: p };
  }

  // One word on the canvas.
  word(o, p) {
    const { ctx, size } = this,
      tall = size * 1.04,
      { a, b } = this.state(o, p);
    if (a < 1 || b > 0) {
      if (o.head !== this.head) {
        this.head = o.head;
        this.font(size, o.head);
      }
      ctx.fillStyle = GREY;
      ctx.fillText(a < 1 ? o.wrong : o.t, o.x, o.y + size * 0.34, a < 1 ? o.w : undefined);
    }
    if (a > 0 && b < 1) {
      ctx.fillStyle = BAR;
      ctx.fillRect(o.x + o.w * b, o.y - tall / 2, o.w * (a - b), tall);
    }
  }

  // z: 0 zoomed in and censored, 1 the whole article. up: 0 in place, 1 gone.
  // Returns false while some words still have to catch up.
  draw(z, up, calm) {
    if (calm) z = 1;
    const { ctx, W, H, dpr, size, phone } = this,
      s = Math.pow(this.zoom, 1 - smooth(0, 1, z)), // an even zoom: the same ratio for the same scroll
      zoomed = z !== this.z,
      page = phone ? this.sheet : this.canvas;
    if (zoomed || up !== this.up) {
      page.style.opacity = clamp(1 - up * 1.25);
      const lift = calm ? 0 : -up * H * 0.6;
      page.style.transform = phone
        ? `translate3d(-50%,-50%,0) translateY(${lift}px) scale(${s / this.zoom})`
        : `translate3d(0,${lift}px,0)`;
      if (zoomed) this.line.style.transform = `translate(-50%,-50%) scale(${s})`;
      this.z = z;
      this.up = up;
    }
    if (phone && !this.ready) this.lay();
    if (phone) {
      // The zoom moves on every frame. The strips take turns, half of them on each.
      let late = false;
      this.turn = 1 - this.turn;
      for (const o of this.words) {
        const p = clamp((z - o.at) / 0.13);
        if (p === o.p) continue;
        if (o.strip % 2 === this.turn) this.change(o, p);
        else late = true;
      }
      return !late;
    }
    if (!zoomed) return true;
    const ox = (W / 2) * (1 - s),
      oy = (H / 2) * (1 - s);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);
    ctx.textBaseline = 'alphabetic';
    this.head = null;
    for (const o of this.words) {
      if ((o.x + o.w) * s + ox < 0 || o.x * s + ox > W || (o.y + size) * s + oy < 0 || (o.y - size) * s + oy > H)
        continue;
      this.word(o, clamp((z - o.at) / 0.13));
    }
    return true;
  }
}
