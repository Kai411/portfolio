import { gsap } from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { DitherImage } from './dither.js';

gsap.registerPlugin(Draggable);

// Smaller copies of a screenshot, so a phone does not load and decode the desktop one.
const sources = (p) =>
  p.small ? [...p.small.map((w) => `${p.image.replace(/(\.\w+)$/, `-${w}$1`)} ${w}w`), `${p.image} 1600w`].join(', ') : '';
const pad = (n) => String(n).padStart(2, '0');

/**
 * Curved work carousel. The centre card faces the viewer and shows the real screenshot;
 * cards beside it turn away into the curve and fall back to dithered pixels.
 */
export function initShowcase(root, projects, { reduced = false, scramble = null } = {}) {
  const stage = root.querySelector('.stage');
  const track = root.querySelector('[data-track]');
  const title = root.querySelector('[data-stage-title]');
  const counterCurrent = root.querySelector('[data-counter-current]');
  const counterTotal = root.querySelector('[data-counter-total]');
  const details = root.querySelector('[data-details]');
  const fields = Object.fromEntries([...root.querySelectorAll('[data-field]')].map((el) => [el.dataset.field, el]));
  const link = root.querySelector('[data-field-link]');
  const stackList = root.querySelector('[data-field-stack]');
  const n = projects.length;

  counterTotal.textContent = pad(n);

  const cards = projects.map((p, i) => {
    const card = document.createElement('article');
    card.className = 'card';
    card.setAttribute('aria-roledescription', 'slide');
    card.setAttribute('aria-label', `${p.name}, ${i + 1} of ${n}`);
    card.innerHTML = `
      <img srcset="${sources(p)}" sizes="(max-width: 720px) 74vw, min(46vw, 640px)" src="${p.image}" alt="${p.alt || `${p.name} screenshot`}" width="1600" height="1000" decoding="async" fetchpriority="low" draggable="false">
      <canvas aria-hidden="true"></canvas>
      ${p.placeholder ? '<span class="tag card-tag">Placeholder</span>' : ''}
    `;
    track.appendChild(card);
    const img = card.querySelector('img');
    const canvas = card.querySelector('canvas');
    img.style.position = 'absolute';
    img.style.zIndex = '1';
    const dither = new DitherImage(img, canvas, { cell: 3 });
    return { card, dither };
  });

  const state = { pos: 0 };
  let current = -1;

  function wrap(o) {
    // shortest signed distance on the loop
    let d = ((o % n) + n) % n;
    if (d > n / 2) d -= n;
    return d;
  }

  function spreadPx() {
    const cw = cards[0] ? cards[0].card.offsetWidth : 600;
    return Math.min(cw * 1.12, stage.clientWidth * 0.56);
  }

  function layout() {
    const spread = spreadPx();
    cards.forEach(({ card, dither }, i) => {
      const o = wrap(i - state.pos);
      const a = Math.abs(o);
      const s = Math.sign(o) || 1;
      let x, rot, scale, opacity;
      if (a <= 1) {
        x = o * spread;
        rot = -o * 42;
        scale = 1 - a * 0.08;
        opacity = 1;
      } else {
        x = s * (spread + (a - 1) * spread * 0.45);
        rot = -s * 42;
        scale = 0.92;
        opacity = Math.max(0, 1 - (a - 1) * 2.5);
      }
      gsap.set(card, {
        x,
        z: -Math.min(a, 1.5) * 160,
        rotationY: rot,
        scale,
        opacity,
        zIndex: Math.round(10 - a * 3),
        transformOrigin: o < 0 ? '100% 50%' : o > 0 ? '0% 50%' : '50% 50%',
        pointerEvents: a < 0.5 ? 'auto' : 'none',
      });
      dither.render(Math.max(0, 1 - a * 1.4));
    });

    const idx = ((Math.round(state.pos) % n) + n) % n;
    if (idx !== current) select(idx);
  }

  function select(idx) {
    const first = current < 0;
    current = idx;
    const p = projects[idx];
    counterCurrent.textContent = pad(idx + 1);
    if (scramble && !reduced) scramble(title, p.name);
    else title.textContent = p.name;
    const update = () => {
      fields.category.textContent = p.category;
      fields.desc.textContent = p.desc;
      fields.type.textContent = p.type;
      fields.year.textContent = p.year;
      stackList.replaceChildren(...p.stack.map((t) => {
        const li = document.createElement('li');
        li.className = 'tag';
        li.textContent = t;
        return li;
      }));
      if (p.url) {
        link.href = p.url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.hidden = false;
      } else {
        link.hidden = true;
      }
    };
    // The first project is filled in at once: its text sets the page height that scroll positions are measured from.
    if (reduced || first) return update();
    gsap.timeline()
      .to(details, { opacity: 0, y: 8, duration: 0.15, ease: 'power1.in' })
      .add(update)
      .to(details, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' });
  }

  function goTo(target, { duration = 0.9, ease = 'power3.inOut' } = {}) {
    gsap.to(state, {
      pos: target,
      duration: reduced ? 0 : duration,
      ease,
      overwrite: true,
      onUpdate: layout,
    });
  }

  root.querySelector('[data-next]').addEventListener('click', () => goTo(Math.round(state.pos) + 1));
  root.querySelector('[data-prev]').addEventListener('click', () => goTo(Math.round(state.pos) - 1));

  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(Math.round(state.pos) + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(Math.round(state.pos) - 1); }
    else if (e.key === 'Enter' && e.target === stage) {
      const p = projects[current];
      if (p.url) window.open(p.url, '_blank', 'noopener');
    }
  });

  // Drag / swipe: a hidden proxy element translates pointer movement into carousel position.
  // On release we always snap to a whole card. A quick flick moves on to the next card in the
  // flick direction; a slow drag settles on whichever card is nearest.
  const proxy = document.createElement('div');
  let startPos = 0;
  let samples = [];
  const FLICK = 0.2; // px per ms

  function releaseVelocity() {
    const now = performance.now();
    const recent = samples.filter((s) => now - s.t < 120);
    if (recent.length < 2) return 0;
    const a = recent[0];
    const b = recent[recent.length - 1];
    return b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0;
  }

  Draggable.create(proxy, {
    type: 'x',
    trigger: stage,
    minimumMovement: 6,
    allowNativeTouchScrolling: true,
    dragClickables: false,
    onPress() {
      gsap.killTweensOf(state);
      startPos = state.pos;
      samples = [];
      gsap.set(proxy, { x: 0 });
      this.update();
    },
    onDrag() {
      samples.push({ t: performance.now(), x: this.x });
      if (samples.length > 12) samples.shift();
      state.pos = startPos - this.x / spreadPx();
      layout();
    },
    // Draggable clears isDragging before onRelease fires, so snap unconditionally: this also
    // settles the carousel if a press interrupted an arrow tween or a native scroll took over.
    onRelease() {
      const v = releaseVelocity();
      let target = Math.round(state.pos);
      if (v < -FLICK) target = Math.floor(state.pos + 0.001) + 1; // flicked left: next card
      else if (v > FLICK) target = Math.ceil(state.pos - 0.001) - 1; // flicked right: previous card
      if (target !== state.pos) goTo(target, { duration: 0.6, ease: 'power3.out' });
    },
  });

  // Draggable sets touch-action: manipulation on the stage because the proxy isn't scrollable.
  // That lets mobile browsers claim horizontal pans as their own gesture and fire pointercancel
  // mid-swipe, which ended the drag wherever the finger happened to be. pan-y keeps vertical
  // page scrolling native and hands horizontal movement to the carousel.
  [stage, ...stage.querySelectorAll('*')].forEach((el) => { el.style.touchAction = 'pan-y'; });

  window.addEventListener('resize', layout);
  layout();
  return { layout };
}
