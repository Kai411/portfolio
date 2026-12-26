import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { DitherDatabase, DitherImage } from './dither.js';
import { initShowcase } from './showcase.js';
import { initAsciiTiles } from './ascii.js';
import { projects } from './projects.js';

gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;

document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });

// ---------- Smooth scrolling (desktop, motion allowed) ----------
let smoother = null;
if (!reduced && finePointer) {
  // Phones never use it, so they do not load it.
  const { ScrollSmoother } = await import('gsap/ScrollSmoother');
  gsap.registerPlugin(ScrollSmoother);
  smoother = ScrollSmoother.create({
    wrapper: '#smooth-wrapper',
    content: '#smooth-content',
    smooth: 1.1,
    effects: false,
    normalizeScroll: false,
  });
}

// in-page links go through the smoother so they glide instead of jump
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    if (smoother) smoother.scrollTo(target, true, 'top 64px');
    else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    history.replaceState(null, '', id);
  });
});

// header hairline once the page has moved
const header = document.querySelector('.site-header');
ScrollTrigger.create({
  start: 8,
  end: 'max',
  onToggle: (self) => header.classList.toggle('is-scrolled', self.isActive),
});

// ---------- Scramble helper (headings decode) ----------
const scrambleChars = 'kai01▚▞▘▗░▒';
function scramble(el, text) {
  gsap.to(el, {
    duration: 0.8,
    scrambleText: { text, chars: scrambleChars, speed: 0.6, revealDelay: 0.15 },
    ease: 'none',
    overwrite: true,
  });
}

// ---------- Hero: dithered database ----------
const dbCanvas = document.querySelector('.db-canvas');
const db = new DitherDatabase(dbCanvas);

if (!reduced) {
  // ---------- Load sequence ----------
  const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
  // On a slow connection the text is on screen before this script. Then it stays, instead of vanishing to fade in.
  const painted = performance.getEntriesByName('first-contentful-paint')[0];
  const seen = painted && performance.now() - painted.startTime > 100;
  db.set({ resolve: 0, cell: 12 });
  intro
    .to(db.params, {
      resolve: 1,
      duration: 1.6,
      ease: 'steps(16)',
      onUpdate: () => db.request(),
    }, 0.1)
    .to(db.params, {
      cell: 3,
      duration: 1.2,
      ease: 'steps(3)',
      onUpdate: () => db.request(),
    }, 0.1)
    .from(seen ? [] : '.wordmark-text', { yPercent: 105, duration: 1.2, ease: 'expo.out' }, 0.5)
    .from(seen ? [] : '[data-hero-fade]', { opacity: 0, y: 16, duration: 0.8, stagger: 0.1 }, 0.9)
    .from('.reg, .fig-label', { opacity: 0, duration: 0.4, stagger: 0.08, ease: 'steps(2)' }, 1.2);
}

// Lets the browser paint and answer a touch between two pieces of set-up.
const breathe = () => new Promise((done) => setTimeout(done));

// ---------- Showcase ----------
await breathe();
initShowcase(document.querySelector('#work'), projects, { reduced, scramble });

// ---------- Services: animated ASCII scenes ----------
initAsciiTiles(document.querySelector('#services'), { reduced });

await breathe();
// ---------- About portrait develops from dither ----------
const portraitImg = document.querySelector('[data-dither-img]');
const portraitCanvas = document.createElement('canvas');
portraitCanvas.setAttribute('aria-hidden', 'true');
portraitImg.before(portraitCanvas);
portraitImg.style.position = 'absolute';
portraitImg.style.zIndex = '1';
const portrait = new DitherImage(portraitImg, portraitCanvas, { cell: 4 });

if (reduced) {
  db.set({ resolve: 1, gap: 18, light: -0.2, cell: 3 });
  portrait.render(1);
} else {
  // ---------- Hero scroll: the database splits and the light turns ----------
  gsap.timeline({
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6 },
  })
    .to(db.params, { gap: 46, light: 0.9, ease: 'none', onUpdate: () => db.request() }, 0)
    .to('.hero-figure', { yPercent: -18, ease: 'none' }, 0)
    .to('.hero-floor', { yPercent: 30, opacity: 0.25, ease: 'none' }, 0)
    .to('.wordmark-mask', { yPercent: 18, ease: 'none' }, 0);

  // ---------- Headings decode once ----------
  document.querySelectorAll('[data-scramble]').forEach((el) => {
    const text = el.textContent;
    ScrollTrigger.create({
      trigger: el,
      start: 'top 85%',
      once: true,
      onEnter: () => scramble(el, text),
    });
  });

  // ---------- Intro: lines light up as you read ----------
  // Lines and scroll positions are measured, so wait until the real fonts are in.
  const fonts = ['400 16px "IBM Plex Mono"', '500 16px "IBM Plex Mono"', '400 16px Archivo'].map((f) => document.fonts.load(f));
  Promise.allSettled(fonts).then(() => {
    document.querySelectorAll('[data-lines]').forEach((el) => {
      const split = SplitText.create(el, { type: 'lines', linesClass: 'line', aria: 'none' });
      gsap.fromTo(split.lines, { opacity: 0.5 }, {
        opacity: 1,
        stagger: 0.4,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true },
      });
    });

    document.querySelectorAll('[data-lines-rise]').forEach((el) => {
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        aria: 'none',
        autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, {
          yPercent: 110,
          duration: 1,
          stagger: 0.1,
          ease: 'expo.out',
          scrollTrigger: { trigger: el, start: 'top 80%', once: true },
        }),
      });
    });
    ScrollTrigger.refresh();
  });

  // ---------- Services rise in ----------
  gsap.from('[data-rise]', {
    y: 40,
    opacity: 0,
    duration: 0.9,
    stagger: 0.1,
    ease: 'power3.out',
    scrollTrigger: { trigger: '.services', start: 'top 80%', once: true },
  });

  // ---------- Portrait develops through the dither steps (scrubbed) ----------
  const dev = { amount: 0 };
  portrait.render(0, true);
  gsap.to(dev, {
    amount: 1,
    ease: 'none',
    scrollTrigger: { trigger: '.portrait', start: 'top 85%', end: 'center 45%', scrub: true },
    onUpdate: () => portrait.render(dev.amount),
  });

  // ---------- Contact horizon rises and thickens ----------
  gsap.from('.horizon i', {
    scaleY: 0,
    stagger: 0.12,
    ease: 'none',
    scrollTrigger: { trigger: '.contact', start: 'top 70%', end: 'bottom bottom', scrub: true },
  });
}

if (document.readyState === 'complete') ScrollTrigger.refresh();
else window.addEventListener('load', () => ScrollTrigger.refresh());
