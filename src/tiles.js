import { projects } from './projects.js';
import { Article } from './article.js';

/* Ten flat tiles. One sheet that never leaves the screen: every section is the same tiles in a new plan. */
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
  clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b),
  mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
// Three neutrals and one blue. Everything else in colour is a project's own screen.
const P = '#F2F3F5',
  K = '#0B0D1A',
  B = '#2A1FC2',
  G = '#D3D7DF',
  M = '#E2E5EA';
const RGB = Object.fromEntries([P, K, B, G, M].map((c) => [c, hex(c)]));
// The tiles that carry a project, in order, and the tiles that carry a service.
const WORK = [2, 3, 5, 6, 7, 8].slice(0, projects.length);
const SERV = [1, 4, 5, 9];
const N = WORK.length;
// The example system in Architecture: three rows of tiles. The first of each row is the core.
// The others join one at a time as you scroll, in the order of JOIN.
const SYSTEM = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8],
];
const JOIN = [2, 5, 8, 3, 6];
// The tiles that carry a step in Process, in order.
const STEPS = [1, 3, 4, 6, 8];
// The scenes, in scroll order. There is one work scene per project.
const TOP = 1;
const FIRST = 2;
const LAST = FIRST + N - 1;
const SERVICES = LAST + 1;
const ARCH = LAST + 2;
const STORY = LAST + 3;
const PROCESS = LAST + 4;
const ABOUT = LAST + 5;
const END = LAST + 6;
const SCENES = LAST + 7;
// The scenes in the menu, in the order of its links. The article is not one of them.
const MENU = [FIRST, SERVICES, ARCH, PROCESS, ABOUT];
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const GO = {
  top: TOP,
  work: FIRST,
  services: SERVICES,
  architecture: ARCH,
  process: PROCESS,
  about: ABOUT,
  contact: END,
};
// How long each plan holds, in screens of scroll. Between two plans there is one move.
const HOLD = [0, 0.25, ...Array(N).fill(0.5), 1.8, 1.5, CALM ? 1.4 : 3.4, 1.5, 0.6, 0.15];
const MOVE = [0, 0.95, ...Array(N - 1).fill(0.6), 0.9, 0.9, 0.9, 0.9, 0.9, 1];

// The big number on a project: its result when there is one, otherwise the year.
function headline(p) {
  const [big, ...notes] = p.result ? [p.result.figure, p.result.text, `${p.type}, ${p.year}`] : [p.year, p.type];
  if (p.status) notes.push(p.status);
  return `<div class="res${notes.length > 1 ? ' long' : ''}"><b>${big}</b>${notes.map((n) => `<small>${n}</small>`).join('')}</div>`;
}

// Smaller copies of a screenshot, so a phone does not load and decode the desktop one.
const sources = (p, full) =>
  p.small ? [...p.small.map((w) => `${p.image.replace(/(\.\w+)$/, `-${w}$1`)} ${w}w`), `${p.image} ${full}w`].join(', ') : '';

function projectTile(p, i) {
  const live = p.url ? `<a class="btn" href="${p.url}" target="_blank" rel="noopener">Open the live site</a>` : '';
  return `<button class="c slim" data-c="slim" type="button" data-go="${FIRST + i}"><span>${p.name}</span></button>
<div class="c big" data-c="big">
  <h3>${p.name}</h3>
  <div class="card"><img srcset="${sources(p, p.size[0])}" sizes="(max-width: 759px) calc(100vw - 32px), 56vw" src="${p.image}" alt="${p.alt}" width="${p.size[0]}" height="${p.size[1]}" decoding="async" fetchpriority="low"></div>
  <div class="base"><p>${p.line}</p>${headline(p)}<button type="button" class="btn" data-do="open">See details</button></div>
  <div class="more">
    <div><h4>The job</h4><p>${p.job}</p></div>
    <div><h4>What I built</h4><p>${p.built}</p></div>
    <div><h4>Built with</h4><p>${p.stack.join(', ')}</p></div>
    <div class="acts"><button type="button" class="btn" data-do="close">Close</button>${live}</div>
  </div>
</div>`;
}

const rest = (r) => {
  const out = [...r.keys()].filter((i) => !r[i]);
  out.forEach((t, j) => {
    r[t] = [(j * 12) / out.length, 8, 12 / out.length, 0];
  });
};

// Sets a style on a tile only when it differs from what the tile already has.
const put = (T, k, v) => {
  if (T.css[k] !== v) T.el.style[k] = T.css[k] = v;
};

class TenTiles {
  constructor(el) {
    this.root = { current: el };
    this.mount();
  }
  $(s) {
    return this.root.current.querySelector(s);
  }
  $$(s) {
    return [...this.root.current.querySelectorAll(s)];
  }
  mount() {
    const R = this.root.current;
    WORK.forEach((t, i) => this.$(`.t[data-t="${t}"]`).insertAdjacentHTML('beforeend', projectTile(projects[i], i)));
    this.calm = CALM;
    this.sc = this.$('.scroll');
    this.stage = this.$('.stage');
    this.legal = this.$('.legal');
    this.t = this.$$('.t').map((el, i) => ({
      el,
      i,
      css: {},
      c: Object.fromEntries([...el.children].map((x) => [x.dataset.c, x])),
    }));
    this.story = new Article(this.$('.story'));
    this.navs = this.$$('.bar nav a');
    this.starts = [0, 0];
    for (let s = 1; s < SCENES - 1; s++) this.starts[s + 1] = this.starts[s] + HOLD[s] + MOVE[s];
    this.len = this.starts[SCENES - 1] + HOLD[SCENES - 1];
    this.grid = this.$$('.grid i[data-join]');
    this.say1 = this.$('.say1');
    this.ph1 = this.$('.ph1');
    this.epv = this.$('.ep');
    this.beat = 0;
    this.intro = this.calm ? 1 : 0;
    this.pos = 1;
    this.in = 0;
    this.y = 0;
    this.grow = 0;
    this.open = 0;
    this.openTo = 0;
    this.who = -1;
    this.serv = 0;
    this.fit = () => {
      this.W = R.clientWidth;
      this.H = R.clientHeight;
      this.still = false;
      this.ph = this.W < 760;
      this.bar = this.ph ? 56 : 60;
      this.h = this.H - this.bar;
      this.$('.run').style.height = this.len * this.H + this.H + 'px';
      this.sizes();
    };
    // The article is measured in the real font, so it is set again once that has loaded.
    Promise.all([500, 600].map((w) => document.fonts.load(`${w} 16px "Host Grotesk"`))).then(this.fit, () => {});
    // It also reports the size it starts with, which is already set.
    this.ro = new ResizeObserver(() => (R.clientWidth === this.W && R.clientHeight === this.H) || this.fit());
    this.ro.observe(R);
    this.fit();
    this.on = [
      [R, 'click', (e) => this.click(e)],
      [
        document,
        'keydown',
        (e) => {
          if (e.key === 'Escape') this.shut();
          this.keys(e);
        },
      ],
      [window, 'hashchange', () => this.hash()],
    ];
    this.on.forEach(([t, n, f]) => t.addEventListener(n, f));
    this.vis = true;
    this.io = new IntersectionObserver(([e]) => {
      this.vis = e.isIntersecting;
    });
    this.io.observe(R);
    this.then = performance.now();
    this.hash();
    const loop = (t) => {
      this.raf = requestAnimationFrame(loop);
      if (this.vis && !document.hidden) this.frame(t);
      else this.then = t;
    };
    this.raf = requestAnimationFrame(loop);
  }
  // Where the page scrolls to for a scene: a little way in, so its first beat is already on screen.
  spot(s) {
    return (
      (this.starts[s] + (s > TOP && s < END ? HOLD[s] * (s >= SERVICES && s <= PROCESS ? 0.06 : 0.4) : 0)) * this.H
    );
  }
  // A link such as /#services opens on that section.
  hash() {
    const s = GO[location.hash.slice(1)];
    if (!s || s === TOP) return;
    this.shut();
    this.intro = 1;
    this.sc.scrollTop = this.spot(s);
    this.y = this.sc.scrollTop / this.H;
  }
  // The page scrolls inside .scroll, so scroll keys pressed anywhere else are passed on to it.
  keys(e) {
    if (e.target.closest('.scroll, a, button') || e.metaKey || e.ctrlKey || e.altKey) return;
    const v = this.H * 0.9,
      by = { ArrowDown: 80, ArrowUp: -80, PageDown: v, PageUp: -v, ' ': e.shiftKey ? -v : v, Home: -1e6, End: 1e6 }[
        e.key
      ];
    if (by) {
      e.preventDefault();
      this.sc.scrollBy({ top: by, behavior: this.calm ? 'auto' : 'smooth' });
    }
  }
  click(e) {
    const g = e.target.closest('[data-go]'),
      d = e.target.closest('[data-do]'),
      big = e.target.closest('.card');
    if (g && !(d && g.contains(d))) {
      e.preventDefault();
      this.shut();
      const k = g.dataset.go;
      this.sc.scrollTo({ top: this.spot(GO[k] ?? +k), behavior: this.calm ? 'auto' : 'smooth' });
      if (GO[k]) history.replaceState(null, '', k === 'top' ? location.pathname : '#' + k);
    } else if (d && d.dataset.do === 'flip') {
      const on = d.getAttribute('aria-checked') !== 'true';
      d.setAttribute('aria-checked', on);
      this.flip = on;
    } else if (d && d.dataset.do === 'sw') d.setAttribute('aria-checked', d.getAttribute('aria-checked') !== 'true');
    else if (d && d.dataset.do === 'bk') {
      const n = d.previousElementSibling;
      n.textContent = (+n.textContent % 9) + 1;
    } else if (d && d.dataset.do === 'close') this.shut();
    else if ((d || big) && !this.openTo) {
      this.who = +e.target.closest('.t').dataset.t;
      this.openTo = 1;
      this.openY = this.sc.scrollTop;
    } else if (big) this.shut();
  }
  shut() {
    this.openTo = 0;
  }

  /* The plans. Units: 12 across, 8 down. Tiles a plan does not use wait under the bottom edge. */
  plan(s) {
    const p = this.ph,
      r = Array(10);
    if (s === 0)
      return this.plan(TOP).map((v, i) =>
        i === 0
          ? [0, 0, 12, 8]
          : p
            ? [v[0], 8 + v[1] - 3.7, v[2], v[3]]
            : i === 1 || i === 4 || i === 9
              ? [v[0], 8, v[2], v[3]]
              : [v[0] + 4.1, v[1], v[2], v[3]],
      );
    else if (s === TOP)
      return p
        ? [
            [0, 0, 12, 3.7],
            [0, 3.7, 12, 1.25],
            [4, 5.95, 8, 1.05],
            [4, 7, 4, 1],
            [0, 4.95, 6, 1],
            [8, 7, 4, 1],
            [0, 5.95, 4, 2.05],
            [12, 7, 0, 1],
            [12, 7, 0, 1],
            [6, 4.95, 6, 1],
          ]
        : [
            [0, 0, 7.9, 5.7],
            [0, 5.7, 3.4, 2.3],
            [7.9, 0, 4.1, 2.8],
            [9.7, 4.9, 2.3, 1.4],
            [3.4, 5.7, 2.25, 2.3],
            [9.7, 2.8, 2.3, 2.1],
            [7.9, 2.8, 1.8, 5.2],
            [9.7, 6.3, 2.3, 1.7],
            [12, 6.7, 0, 1.3],
            [5.65, 5.7, 2.25, 2.3],
          ];
    else if (s < SERVICES) {
      const k = s - FIRST,
        top = p ? 0.72 : 1.15,
        th = p ? 0.5 : 0.62;
      r[0] = [0, 0, 12, top];
      let at = p ? top : 0;
      const full = (p ? 8 - top : 12) - th * (N - 1);
      WORK.forEach((t, j) => {
        const l = j === k ? full : th;
        r[t] = p ? [0, at, 12, l] : [at, top, l, 8 - top];
        at += l;
      });
      rest(r);
    } else if (s === SERVICES) {
      const top = p ? 2 : 3,
        a = this.serv;
      r[0] = [0, 0, 12, top];
      let at = p ? top : 0;
      const span = p ? 6 : 12,
        th = p ? 1.05 : 2.2,
        big = span - th * 3;
      SERV.forEach((t, j) => {
        const l = th + (big - th) * clamp(1 - Math.abs(a - j));
        r[t] = p ? [0, at, 12, l] : [at, top, l, 8 - top];
        at += l;
      });
      rest(r);
    } else if (s === ARCH) {
      const X = p ? 0 : 4.3,
        Y = p ? 3.4 : 0,
        W = 12 - X,
        h = (8 - Y) / SYSTEM.length;
      r[0] = p ? [0, 0, 12, Y] : [0, 0, X, 8];
      SYSTEM.forEach((row, y) => {
        const share = row.map((t, x) => (x ? ease(clamp(this.grow - JOIN.indexOf(t))) : p ? 1.15 : 1.4)),
          all = share.reduce((a, b) => a + b, 0);
        let at = X;
        row.forEach((t, x) => {
          const w = (W * share[x]) / all;
          r[t] = [at, Y + y * h, w, h];
          at += w;
        });
      });
      r[9] = [X, 8, W, 0];
    } else if (s === STORY) {
      // One tile takes the whole sheet and pushes the system off the edge.
      r[0] = [0, 0, 12, 8];
      r[9] = [0, 8, 12, 0];
      if (this.leaving) {
        // Out of sight, the steps of Process line up at the edge they will come in from.
        const h = (p ? 3.6 : 8) / STEPS.length;
        STEPS.forEach((t, j) => {
          r[t] = p ? [0, 9 + j * h, 0, h] : [12, j * h, 0, h];
        });
      } else
        SYSTEM.forEach((row, y) => {
          const h = 8 / SYSTEM.length;
          row.forEach((t, x) => {
            r[t] = p ? [(x * 12) / row.length, 8, 12 / row.length, 0] : [12, y * h, 0, h];
          });
        });
      rest(r);
    } else if (s === PROCESS) {
      r[0] = p ? [0, 0, 12, 3.35] : [0, 0, 5.2, 5.5];
      r[9] = p ? [0, 3.35, 12, 1.05] : [0, 5.5, 5.2, 2.5];
      const X = p ? 0 : 5.2,
        Y = p ? 4.4 : 0,
        h = (8 - Y) / STEPS.length;
      STEPS.forEach((t, j) => {
        r[t] = [X, Y + j * h, (12 - X) * ease(clamp((this.gen ?? 0) * 2 - 0.12 - j * 0.2)), h];
      });
      rest(r);
    } else if (s === ABOUT) {
      r[0] = p ? [0, 0, 12, 3.1] : [0, 0, 4, 8];
      r[1] = p ? [0, 3.1, 12, 2.5] : [4, 0, 4, 8];
      r[9] = p ? [0, 5.6, 12, 2.4] : [8, 0, 4, 8];
      rest(r);
    } else {
      const f = (52 / this.h) * 8,
        d = 8 - f;
      for (let i = 2; i < 9; i++) r[i] = [(i - 2) * 1.7, d, 1.7, 0];
      r[0] = p ? [0, 0, 12, 3] : [0, 0, 7.9, d];
      r[1] = p ? [0, 3, 12, 2.1] : [7.9, 0, 4.1, 2.8];
      r[9] = p ? [0, 5.1, 12, d - 5.1] : [7.9, 2.8, 4.1, d - 2.8];
    }
    return r;
  }
  tint(s) {
    if (s < 2) return [P, G, K, M, B, M, G, G, G, K];
    if (s < SERVICES)
      return [P, G, ...[2, 3, 4, 5, 6, 7, 8].map((t) => (t === WORK[s - FIRST] ? K : WORK.indexOf(t) % 2 ? M : G)), K];
    if (s === SERVICES) {
      const n = Math.round(this.serv),
        on = (t, c) => (SERV[n] === t ? (t === 4 && this.flip ? K : B) : c);
      return [P, on(1, G), G, G, on(4, M), on(5, G), G, G, G, on(9, M)];
    }
    if (s === ARCH) return [K, B, G, M, B, M, G, B, G, K];
    if (s === STORY) return [P, B, G, M, B, M, G, B, G, K];
    if (s === PROCESS) return [P, M, G, G, M, G, G, G, B, K];
    return s === ABOUT ? [P, G, G, G, G, G, G, G, G, B] : [B, G, G, G, G, G, G, G, G, K];
  }
  /* What a tile says never reflows while the tile moves: it is set at the size it will have. */
  sizes() {
    const px = (r) => [(r[2] / 12) * this.W, (r[3] / 8) * this.h],
      keep = [this.serv, this.gen];
    this.gen = 1;
    const set = (t, k, [w, h]) => {
      const c = this.t[t].c[k];
      if (c) {
        c.style.width = Math.ceil(w) + 'px';
        c.style.height = Math.ceil(h) + 'px';
      }
    };
    const h = this.plan(TOP),
      wk = this.plan(FIRST),
      ar = this.plan(ARCH),
      bd = this.plan(PROCESS),
      ab = this.plan(ABOUT),
      en = this.plan(END);
    for (let i = 0; i < 10; i++) {
      set(i, 'hero', px(h[i]));
      set(i, 'about', px(ab[i]));
      set(i, 'end', px(en[i]));
      set(i, 'process', px(bd[i]));
    }
    set(0, 'story', [this.W, this.h]);
    this.story.fit(this.W, this.h);
    set(0, 'work', px(wk[0]));
    set(0, 'arch', px(ar[0]));
    WORK.forEach((t) => set(t, 'big', px(wk[2])));
    this.serv = 0;
    const sv = this.plan(SERVICES);
    set(0, 'serv', px(sv[0]));
    SERV.forEach((t) => {
      set(t, 'serv', px(sv[1]));
      this.t[t].c.serv.firstElementChild.style.width = this.ph ? 'auto' : (2.2 / 12) * this.W - this.W * 0.034 + 'px';
    });
    [this.serv, this.gen] = keep;
    this.key = '';
  }
  where(y) {
    let s = 1;
    while (s < SCENES - 1 && y >= this.starts[s + 1]) s++;
    const into = y - this.starts[s];
    return { s, hold: HOLD[s] ? clamp(into / HOLD[s]) : 1, q: s < SCENES - 1 ? clamp((into - HOLD[s]) / MOVE[s]) : 0 };
  }
  frame(now) {
    const dt = Math.min((now - this.then) / 1000, 0.05);
    this.then = now;
    const k = (r) => (this.calm ? 1 : 1 - Math.exp(-dt * r));
    if (this.intro < 1) this.intro = Math.min(1, this.intro + dt / 2.2);
    const to = this.sc.scrollTop / this.H;
    this.y += (to - this.y) * k(11);
    if (Math.abs(to - this.y) < 0.0004) this.y = to;
    if (this.openTo && Math.abs(this.sc.scrollTop - this.openY) > this.H * 0.16) this.shut();
    this.open += (this.openTo - this.open) * k(8);
    if (Math.abs(this.open - this.openTo) < 0.002) this.open = this.openTo;
    // Nothing has moved since the last frame, so the sheet is already right.
    const state = [this.y, this.intro, this.open, this.who, this.flip].join();
    if (this.still && state === this.last) {
      if (this.pos < 1.4) this.pieces(dt);
      return;
    }
    this.last = state;
    this.still = true;
    const at = this.where(this.y),
      { W, h, ph } = this;
    let s = at.s,
      q = at.q;
    this.serv =
      s === SERVICES
        ? smooth(0.12, 0.3, at.hold) + smooth(0.4, 0.58, at.hold) + smooth(0.68, 0.86, at.hold)
        : s > SERVICES
          ? 3
          : 0;
    this.grow = s === ARCH ? JOIN.length * clamp((at.hold - 0.12) / 0.76) : s > ARCH ? JOIN.length : 0;
    this.gen =
      s > PROCESS ? 1 : s === PROCESS ? Math.min(1, 0.12 + at.hold * 1.35) : s === STORY ? 0.12 * smooth(0.6, 1, q) : 0;
    this.leaving = s === STORY;
    const leave = clamp((this.intro - 0.38) / 0.62);
    if (this.intro < 1) {
      s = 0;
      q = leave;
    }
    const X = this.plan(s),
      Y = q > 0 ? this.plan(s + 1) : X,
      cx = this.tint(s),
      cy = q > 0 ? this.tint(s + 1) : cx,
      pos = s + ease(q),
      wk = clamp(pos, FIRST, LAST) - FIRST;
    this.pos = pos;
    this.t.forEach((T, i) => {
      const e = ease(q),
        r = X[i].map((v, j) => mix(v, Y[i][j], e)); // every edge moves together, so no gaps open between tiles
      let l = r[0] / 12,
        tp = r[1] / 8,
        rr = l + r[2] / 12,
        b = tp + r[3] / 8;
      const o = this.who === i ? this.open : 0;
      if (o) {
        l = mix(l, 0, o);
        tp = mix(tp, 0, o);
        rr = mix(rr, 1, o);
        b = mix(b, 1, o);
      }
      const x0 = Math.round(l * W),
        y0 = Math.round(tp * h),
        w = Math.max(0, Math.round(rr * W) - x0),
        hh = Math.max(0, Math.round(b * h) - y0);
      put(T, 'transform', `translate3d(${x0}px,${y0}px,0)`);
      put(T, 'width', w + 'px');
      put(T, 'height', hh + 'px');
      put(T, 'visibility', w && hh ? 'visible' : 'hidden');
      put(T, 'zIndex', o ? 3 : 1);
      const a = RGB[cx[i]],
        z = RGB[cy[i]];
      if (s === SERVICES && !q) {
        T.col = (T.col || a).map((v, j) => (Math.abs(a[j] - v) < 0.5 ? a[j] : mix(v, a[j], k(9))));
        if (T.col.some((v, j) => v !== a[j])) this.still = false; // the colour is still on its way
      } else {
        T.col = a.map((v, j) => mix(v, z[j], e));
      }
      put(T, 'backgroundColor', `rgb(${T.col.map(Math.round)})`);
      const dk = T.col[0] * 0.3 + T.col[1] * 0.6 + T.col[2] * 0.1 < 120;
      if (dk !== T.dk) {
        T.dk = dk;
        T.el.toggleAttribute('data-dk', dk);
      }
      this.fill(T, i, pos, wk, o);
    });
    if (Math.abs(pos - STORY) < 0.3) {
      const into = s < STORY ? 0 : s > STORY ? 1 : at.hold;
      if (!this.story.draw(clamp((into - 0.03) / 0.61), smooth(0.76, 0.93, into), this.calm)) this.still = false;
    }
    const end = smooth(END - 0.45, END, pos),
      live = pos < 1.4 && this.vis;
    this.show(this.legal, end);
    if (live) this.pieces(dt);
    const nv = pos < FIRST - 0.4 || pos > END - 0.5 ? -1 : MENU.indexOf(Math.max(FIRST, Math.floor(pos + 0.4)) <= LAST ? FIRST : Math.floor(pos + 0.4));
    if (nv !== this.nv) {
      this.nv = nv;
      this.navs.forEach((a, i) => a.toggleAttribute('data-on', i === nv));
    }
  }
  show(el, a) {
    a = a < 0.01 ? 0 : a > 0.99 ? 1 : a;
    if (el._a === a) return;
    el._a = a;
    el.style.opacity = a;
    el.style.visibility = a ? 'visible' : 'hidden';
  }
  fill(T, i, pos, wk, o) {
    const c = T.c,
      near = (s) => clamp(1.3 - Math.abs(pos - s) * 6);
    for (const [n, s] of [
      ['hero', TOP],
      ['serv', SERVICES],
      ['arch', ARCH],
      ['story', STORY],
      ['process', PROCESS],
      ['about', ABOUT],
      ['end', END],
    ])
      if (c[n]) this.show(c[n], n === 'hero' && this.intro < 1 ? (i ? 1 : smooth(0, 0.22, this.intro)) : near(s));
    if (c.work) this.show(c.work, clamp(Math.min(pos - TOP, SERVICES - pos) * 3 - 1.6));
    if (c.big) {
      const j = WORK.indexOf(i),
        act = 1 - Math.abs(wk - j),
        io = clamp(Math.min(pos - FIRST + 0.5, LAST + 0.5 - pos) * 2 + (j === Math.round(wk) ? 0.2 : 0));
      const a =
        smooth(0.5, 0.92, act) *
        smooth(0.7, 1, pos < FIRST ? clamp(pos - TOP) * 1.1 : pos > LAST ? clamp(SERVICES - pos) * 1.1 : 1);
      this.show(c.big, a);
      this.show(c.slim, (1 - smooth(0.1, 0.45, act)) * io);
      if (a) {
        const W = this.W,
          bw = parseFloat(c.big.style.width),
          bh = parseFloat(c.big.style.height);
        if (o || T.o) {
          const gw = mix(0, W - T.bw, o),
            gh = mix(0, this.h - T.bh, o);
          c.big.style.width = T.bw + gw + 'px';
          c.big.style.height = T.bh + gh + 'px';
          T.o = o > 0;
        } else {
          T.bw = bw;
          T.bh = bh;
        }
        this.show(c.big.children[2], 1 - smooth(0, 0.4, o));
        this.show(c.big.children[3], smooth(0.6, 1, o));
      }
    }
    if (c.serv && i) {
      const d = clamp(1.2 - Math.abs(this.serv - SERV.indexOf(i)) * 2.4);
      this.show(c.serv.children[1], d * near(SERVICES));
      this.show(c.serv.children[2], d * near(SERVICES));
      const on = Math.abs(pos - SERVICES) < 0.2 && Math.round(this.serv) === SERV.indexOf(i);
      if (on !== T.on) {
        T.on = on;
        T.el.toggleAttribute('data-on', on);
      }
    }
  }
  /* The hero's five working pieces keep one slow, shared beat. */
  pieces(dt) {
    if (this.intro < 1) return;
    this.beat = this.calm ? 5.5 : (this.beat + dt) % 9;
    const t = this.beat,
      n = clamp(Math.floor((t - 0.4) / 1.2), 0, 5);
    if (n !== this.rn) {
      this.rn = n;
      this.grid.forEach((m) => m.toggleAttribute('data-on', +m.dataset.join <= n));
      this.say1.textContent = n ? `${3 + n} parts, same core` : 'Three parts to start';
    }
    const v = t > 4.5;
    if (v !== this.pv) {
      this.pv = v;
      this.ph1.toggleAttribute('data-b', v);
    }
    const e = Math.floor(t / 3);
    if (e !== this.en) {
      this.en = e;
      const [a, b] = [
        ['GET', '/guests'],
        ['POST', '/guests'],
        ['GET', '/tables'],
      ][e];
      this.epv.children[0].textContent = a;
      this.epv.children[1].textContent = b;
    }
  }
}

document.querySelector('[data-year]').textContent = new Date().getFullYear();
new TenTiles(document.querySelector('.ff'));
