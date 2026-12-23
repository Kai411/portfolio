import { projects } from './projects.js';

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
  B2 = '#3228CF',
  G = '#D3D7DF',
  M = '#E2E5EA';
// The tiles that carry a project, in order, and the tiles that carry a service.
const WORK = [2, 3, 5, 6, 7, 8].slice(0, projects.length);
const SERV = [1, 4, 5, 9];
const N = WORK.length;
// The scenes, in scroll order. There is one work scene per project.
const TOP = 1;
const FIRST = 2;
const LAST = FIRST + N - 1;
const SERVICES = LAST + 1;
const INFRA = LAST + 2;
const DATA = LAST + 3;
const ABOUT = LAST + 4;
const END = LAST + 5;
const SCENES = LAST + 6;
const GO = {
  top: TOP,
  work: FIRST,
  services: SERVICES,
  architecture: INFRA,
  databases: DATA,
  about: ABOUT,
  contact: END,
};
// How long each plan holds, in screens of scroll. Between two plans there is one move.
const HOLD = [0, 0.25, ...Array(N).fill(0.5), 1.8, 0.7, 1.5, 0.6, 0.15];
const MOVE = [0, 0.95, ...Array(N - 1).fill(0.6), 0.9, 0.9, 0.9, 0.9, 1];
const MODEL = 'Guest: name, pax, reply, table\nTable: number, seats';

function projectTile(p, i) {
  const live = p.url ? `<a class="btn" href="${p.url}" target="_blank" rel="noopener">Open the live site</a>` : '';
  return `<button class="c slim" data-c="slim" type="button" data-go="${FIRST + i}"><span>${p.name}</span></button>
<div class="c big" data-c="big">
  <h3>${p.name}</h3>
  <div class="card"><img src="${p.image}" alt="${p.alt}" width="${p.size[0]}" height="${p.size[1]}"></div>
  <div class="base"><p>${p.line}</p><div class="res"><b>${p.year}</b><small>${p.type}</small></div><button type="button" class="btn" data-do="open">See details</button></div>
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
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    this.sc = this.$('.scroll');
    this.stage = this.$('.stage');
    this.legal = this.$('.legal');
    this.tell = this.$('.tell');
    this.pre = this.$('.t[data-t="9"] pre');
    this.t = this.$$('.t').map((el, i) => ({
      el,
      i,
      c: Object.fromEntries([...el.children].map((x) => [x.dataset.c, x])),
    }));
    this.navs = this.$$('.bar nav a');
    this.starts = [0, 0];
    for (let s = 1; s < SCENES - 1; s++) this.starts[s + 1] = this.starts[s] + HOLD[s] + MOVE[s];
    this.len = this.starts[SCENES - 1] + HOLD[SCENES - 1];
    this.roll = this.$$('.roll i');
    this.say1 = this.$('.say1');
    this.ph1 = this.$('.ph1');
    this.epv = this.$('.ep');
    this.beat = 0;
    this.intro = this.calm ? 1 : 0;
    this.pos = 1;
    this.in = 0;
    this.y = 0;
    this.w = Array(8).fill(1);
    this.down = Array(8).fill(0);
    this.ver = Array(8).fill(1);
    this.clk = -1;
    this.open = 0;
    this.openTo = 0;
    this.who = -1;
    this.serv = 0;
    this.fit = () => {
      this.W = R.clientWidth;
      this.H = R.clientHeight;
      this.ph = this.W < 760;
      this.bar = this.ph ? 56 : 60;
      this.h = this.H - this.bar;
      this.$('.run').style.height = this.len * this.H + this.H + 'px';
      this.sizes();
    };
    this.ro = new ResizeObserver(this.fit);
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
    return (this.starts[s] + (s > TOP && s < END ? HOLD[s] * (s >= SERVICES && s <= DATA ? 0.06 : 0.4) : 0)) * this.H;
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
      c = e.target.closest('[data-cut]'),
      big = e.target.closest('.card');
    if (g && !(d && g.contains(d))) {
      e.preventDefault();
      this.shut();
      const k = g.dataset.go;
      this.sc.scrollTo({ top: this.spot(GO[k] ?? +k), behavior: this.calm ? 'auto' : 'smooth' });
      if (GO[k]) history.replaceState(null, '', k === 'top' ? location.pathname : '#' + k);
    } else if (c) this.cut(+c.dataset.cut);
    else if (d && d.dataset.do === 'flip') {
      const on = d.getAttribute('aria-checked') !== 'true';
      d.setAttribute('aria-checked', on);
      this.flip = on;
    } else if (d && d.dataset.do === 'sw') d.setAttribute('aria-checked', d.getAttribute('aria-checked') !== 'true');
    else if (d && d.dataset.do === 'bk') {
      const n = d.previousElementSibling;
      n.textContent = (+n.textContent % 9) + 1;
    } else if (d && d.dataset.do === 'deploy') this.deploy();
    else if (d && d.dataset.do === 'close') this.shut();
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
    } else if (s === INFRA) {
      const X = p ? 0 : 4.3,
        Y = p ? 3.9 : 0,
        rows = p ? 4 : 2,
        cols = p ? 2 : 4,
        W = 12 - X,
        H = 8 - Y;
      r[0] = p ? [0, 0, 12, Y] : [0, 0, X, 8];
      r[9] = [X, 8, W, 0];
      const sums = [];
      for (let y = 0; y < rows; y++) {
        let q = 0;
        for (let x = 0; x < cols; x++) q += this.w[y * cols + x];
        sums.push(Math.max(q, 0.05) ** 0.6);
      }
      const all = sums.reduce((a, b) => a + b, 0);
      let y0 = Y;
      for (let y = 0; y < rows; y++) {
        const hh = (H * sums[y]) / all;
        let x0 = X,
          q = 0;
        for (let x = 0; x < cols; x++) q += this.w[y * cols + x];
        for (let x = 0; x < cols; x++) {
          const ww = (W * this.w[y * cols + x]) / Math.max(q, 0.01);
          r[1 + y * cols + x] = [x0, y0, ww, hh];
          x0 += ww;
        }
        y0 += hh;
      }
    } else if (s === DATA) {
      r[0] = p ? [0, 0, 12, 3.35] : [0, 0, 5.2, 5.5];
      r[9] = p ? [0, 3.35, 12, 1.05] : [0, 5.5, 5.2, 2.5];
      const X = p ? 0 : 5.2,
        Y = p ? 4.4 : 0,
        h = (8 - Y) / 8;
      for (let j = 0; j < 8; j++)
        r[j + 1] = [X, Y + j * h, (12 - X) * ease(clamp((this.gen ?? 0) * 2 - 0.12 - j * 0.115)), h];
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
    const alt = (i) => ((this.ph ? i + Math.floor(i / 2) : i + Math.floor(i / 4)) % 2 ? M : G);
    if (s < 2) return [P, G, K, M, B, M, G, G, G, K];
    if (s < SERVICES)
      return [P, G, ...[2, 3, 4, 5, 6, 7, 8].map((t) => (t === WORK[s - FIRST] ? K : WORK.indexOf(t) % 2 ? M : G)), K];
    if (s === SERVICES) {
      const n = Math.round(this.serv),
        on = (t, c) => (SERV[n] === t ? (t === 4 && this.flip ? K : B) : c);
      return [P, on(1, G), G, G, on(4, M), on(5, G), G, G, G, on(9, M)];
    }
    if (s === INFRA)
      return [K, ...this.ver.map((v, i) => (this.down[i] ? K : v ? (alt(i) === M ? B2 : B) : alt(i))), K];
    if (s === DATA) return [P, M, G, M, G, M, G, M, B, K];
    return s === ABOUT ? [P, G, G, G, G, G, G, G, G, B] : [B, G, G, G, G, G, G, G, G, K];
  }
  /* What a tile says never reflows while the tile moves: it is set at the size it will have. */
  sizes() {
    const px = (r) => [(r[2] / 12) * this.W, (r[3] / 8) * this.h],
      keep = [this.serv, this.gen, this.w];
    this.gen = 1;
    this.w = Array(8).fill(1);
    const set = (t, k, [w, h]) => {
      const c = this.t[t].c[k];
      if (c) {
        c.style.width = Math.ceil(w) + 'px';
        c.style.height = Math.ceil(h) + 'px';
      }
    };
    const h = this.plan(TOP),
      wk = this.plan(FIRST),
      inf = this.plan(INFRA),
      bd = this.plan(DATA),
      ab = this.plan(ABOUT),
      en = this.plan(END);
    for (let i = 0; i < 10; i++) {
      set(i, 'hero', px(h[i]));
      set(i, 'about', px(ab[i]));
      set(i, 'end', px(en[i]));
      set(i, 'build', px(bd[i]));
    }
    set(0, 'work', px(wk[0]));
    set(0, 'infra', px(inf[0]));
    WORK.forEach((t) => set(t, 'big', px(wk[2])));
    this.serv = 0;
    const sv = this.plan(SERVICES);
    set(0, 'serv', px(sv[0]));
    SERV.forEach((t) => {
      set(t, 'serv', px(sv[1]));
      this.t[t].c.serv.firstElementChild.style.width = this.ph ? 'auto' : (2.2 / 12) * this.W - this.W * 0.034 + 'px';
    });
    [this.serv, this.gen, this.w] = keep;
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
    this.gen =
      s > DATA ? 1 : s === DATA ? Math.min(1, 0.12 + at.hold * 1.35) : s === INFRA ? 0.12 * smooth(0.6, 1, q) : 0;
    const leave = clamp((this.intro - 0.38) / 0.62);
    if (this.intro < 1) {
      s = 0;
      q = leave;
    }
    this.ops(dt, s, q, k);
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
        hh = Math.max(0, Math.round(b * h) - y0),
        st = T.el.style;
      st.transform = `translate3d(${x0}px,${y0}px,0)`;
      st.width = w + 'px';
      st.height = hh + 'px';
      st.visibility = w && hh ? 'visible' : 'hidden';
      st.zIndex = o ? 3 : 1;
      const a = hex(cx[i]),
        z = hex(cy[i]);
      if ((s === INFRA || s === SERVICES) && !q) {
        T.col = (T.col || a).map((v, j) => mix(v, a[j], k(9)));
        st.backgroundColor = `rgb(${T.col.map(Math.round)})`;
      } else {
        T.col = a.map((v, j) => mix(v, z[j], e));
        st.backgroundColor = `rgb(${T.col.map(Math.round)})`;
      }
      const dk = T.col[0] * 0.3 + T.col[1] * 0.6 + T.col[2] * 0.1 < 120;
      if (dk !== T.dk) {
        T.dk = dk;
        T.el.toggleAttribute('data-dk', dk);
      }
      this.fill(T, i, pos, wk, o);
    });
    const end = smooth(END - 0.45, END, pos),
      live = pos < 1.4 && this.vis;
    this.show(this.legal, end);
    if (live) this.pieces(dt);
    const nv = pos < FIRST - 0.4 || pos > END - 0.5 ? -1 : Math.max(0, Math.floor(pos + 0.4) - LAST);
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
      ['infra', INFRA],
      ['build', DATA],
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
        c.big.style.width = bw + 'px';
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
      n = clamp(Math.floor((t - 0.6) / 0.5), 0, 8);
    if (n !== this.rn) {
      this.rn = n;
      this.roll.forEach((m, i) => m.toggleAttribute('data-on', i < n));
      this.say1.textContent =
        n === 0 ? 'git push origin main' : n < 8 ? `Rolling out, ${n} of 8` : 'Live, all checks passing';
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
  /* Infrastructure: eight servers share the traffic. Take one down and the others give it their room. */
  deploy() {
    this.clk = 0;
    this.ver.fill(0);
    this.down.fill(0);
    this.said('');
  }
  said(t) {
    if (this.tell.textContent !== t) this.tell.textContent = t;
  }
  cut(i) {
    if (this.clk < 4.4 || this.down[i]) return;
    if (this.down.filter(Boolean).length >= 5) return this.said('Three left. Let the others come back first.');
    this.down[i] = performance.now() + 6000;
    this.last = this.city(i);
    this.said(`${this.last} is down. The others make room.`);
  }
  city(i) {
    return this.t[i + 1].c.infra.firstElementChild.textContent;
  }
  ops(dt, s, q, k) {
    const here = s === INFRA || (s === SERVICES && q > 0.75);
    if (!here) {
      if (s < SERVICES || s > DATA) this.clk = -1;
    } else if (this.clk < 0) this.deploy();
    if (this.clk < 0) {
      this.ver.fill(0);
      this.w.fill(1);
      this.down.fill(0);
    } else {
      const c = (this.clk += this.calm ? 9 : dt);
      this.ver = this.ver.map((_, i) => +(c > 0.9 + i * 0.4));
      const n = this.ver.filter(Boolean).length;
      if (c < 0.9) this.said('git push origin main');
      else if (c < 4.2) this.said(`Rolling out, ${n} of 8`);
      else if (!this.live || c < 4.4) {
        this.live = true;
        this.said(
          this.fine
            ? 'Live, all checks passing. Click a server to take it down.'
            : 'Live, all checks passing. Tap a server to take it down.',
        );
      }
      const t = performance.now();
      this.down.forEach((d, i) => {
        if (d && t > d) {
          this.down[i] = 0;
          this.said(
            this.down.some(Boolean) ? `${this.city(i)} is back.` : `${this.city(i)} is back. All checks passing.`,
          );
        }
      });
    }
    this.w = this.w.map((v, i) => {
      return mix(v, this.down[i] ? 0.2 : 1, k(6));
    });
    if (here) {
      const up = this.down.filter((d) => !d).length;
      for (let i = 0; i < 8; i++) {
        const [, sh, st] = this.t[i + 1].c.infra.children,
          T = this.t[i + 1];
        T.sh = mix(T.sh ?? 12.5, this.down[i] ? 0 : 100 / up, k(7));
        const a = this.down[i] ? '' : T.sh.toFixed(1) + '%',
          b = this.down[i] ? '' : this.ver[i] ? 'of traffic' : 'old version';
        if (sh.textContent !== a) sh.textContent = a;
        T.c.infra.toggleAttribute('data-down', !!this.down[i]);
        if (st.textContent !== b) st.textContent = b;
      }
    }
    const m = Math.round(MODEL.length * clamp((this.gen ?? 0) * 3.4 + (s === INFRA ? q * 0.2 : 0)));
    if (m !== this.mm) {
      this.mm = m;
      this.pre.textContent = MODEL.slice(0, m);
    }
  }
}

document.querySelector('[data-year]').textContent = new Date().getFullYear();
new TenTiles(document.querySelector('.ff'));
