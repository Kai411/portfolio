// Times every frame while a steady gesture scrolls a page from top to bottom on a phone with a slow CPU.
//   node perf/frames.mjs <built folder> [--page /|/old/] [--cpu 4] [--runs 3] [--json out.json]
// Needs Playwright with Chromium. A frame has 16.7 ms.
//   fps        frames drawn per second of scrolling
//   on time    share of frames that arrived within one and a half refreshes (25 ms) of the one before
//   work       main-thread time spent per frame: script, style, layout, paint
//   dropped    share of frames Chrome itself reports as dropped (PipelineReporter)
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { serve } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2),
  opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const dir = args[0],
  page_ = opt('page', '/'),
  cpu = +opt('cpu', 4),
  runs = +opt('runs', 3);
const SPEED = 900; // px per second, a steady swipe
const VIEW = { width: 412, height: 823 }; // Lighthouse's phone

const q = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0),
  r1 = (v) => Math.round(v * 10) / 10;

async function run(url) {
  const browser = await chromium.launch(),
    context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true }),
    page = await context.newPage(),
    cdp = await context.newCDPSession(page);
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(3500); // the opening animation has its own timing below
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.evaluate(() => {
    const box = document.querySelector('.scroll') || document.scrollingElement;
    window.__f = [];
    // One mark per frame, so the trace can be cut into frames too.
    const tick = (t) => {
      performance.mark('frame');
      window.__f.push([t, box.scrollTop]);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await browser.startTracing(page, {
    categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', 'cc', 'benchmark', 'toplevel'],
  });
  const far = await page.evaluate(() => {
    const b = document.querySelector('.scroll') || document.scrollingElement;
    return b.scrollHeight - b.clientHeight;
  });
  const step = 1800;
  for (let y = 0; y < far; y += step)
    await cdp.send('Input.synthesizeScrollGesture', {
      x: 206, y: 500, yDistance: -Math.min(step, far - y), speed: SPEED, gestureSourceType: 'mouse', preventFling: true,
    });
  const frames = await page.evaluate(() => window.__f);
  const trace = JSON.parse((await browser.stopTracing()).toString()).traceEvents;
  await browser.close();

  // Frames that scrolled. The gaps between two gestures are not counted.
  const moving = [];
  for (let i = 1; i < frames.length; i++) if (frames[i][1] !== frames[i - 1][1]) moving.push([frames[i][0] - frames[i - 1][0], frames[i][1]]);
  const gaps = moving.map((m) => m[0]);

  const marks = trace.filter((e) => e.name === 'frame' && e.cat.includes('user_timing')),
    { pid, tid } = marks[0],
    main = trace.filter((e) => e.pid === pid && e.tid === tid && e.ph === 'X'),
    at = marks.map((e) => e.ts).sort((a, b) => a - b),
    work = Array(at.length).fill(0);
  let i = 0;
  for (const e of main.filter((e) => e.name.endsWith('RunTask')).sort((a, b) => a.ts - b.ts)) {
    while (i < at.length - 1 && at[i + 1] < e.ts) i++;
    // The task that holds the mark starts just before it.
    const j = i + 1 < at.length && at[i + 1] < e.ts + e.dur ? i + 1 : i;
    work[j] += e.dur / 1000;
  }
  const sum = {};
  for (const e of main) sum[e.name] = (sum[e.name] || 0) + e.dur / 1000;
  const part = (...n) => r1(n.reduce((a, k) => a + (sum[k] || 0), 0) / at.length);
  const rep = trace.filter((e) => e.name === 'PipelineReporter' && e.ph === 'b' && e.pid === pid).map((e) => e.args?.chrome_frame_reporter?.state || ''),
    seen = rep.filter((s) => s && s !== 'STATE_NO_UPDATE_DESIRED');
  return {
    far,
    fps: r1(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)),
    onTime: r1((100 * gaps.filter((g) => g < 25).length) / gaps.length),
    worst: r1(Math.max(...gaps)),
    work: { p50: r1(q(work, 0.5)), p95: r1(q(work, 0.95)), p99: r1(q(work, 0.99)), max: r1(Math.max(...work)) },
    over: r1((100 * work.filter((w) => w > 16.7).length) / work.length),
    dropped: r1((100 * seen.filter((s) => s === 'STATE_DROPPED').length) / (seen.length || 1)),
    perFrame: {
      script: part('FunctionCall', 'FireAnimationFrame'),
      style: part('UpdateLayoutTree'),
      layout: part('Layout'),
      prepaint: part('PrePaint'),
      paint: part('Paint'),
      layers: part('Layerize', 'Commit'),
    },
    slow: moving.filter((m) => m[0] >= 25).map((m) => [r1(m[0]), Math.round((m[1] / VIEW.height) * 10) / 10]),
  };
}

const site = await serve(dir),
  all = [];
for (let n = 0; n < runs; n++) {
  const r = await run(site.url + page_);
  all.push(r);
  const { slow, ...rest } = r;
  console.log(JSON.stringify(rest));
}
site.close();
const mid = (f) => q(all.map(f), 0.5);
const out = {
  page: page_, cpu, runs,
  fps: mid((r) => r.fps), onTime: mid((r) => r.onTime), worst: mid((r) => r.worst),
  p50: mid((r) => r.work.p50), p95: mid((r) => r.work.p95), p99: mid((r) => r.work.p99), max: mid((r) => r.work.max),
  over: mid((r) => r.over), dropped: mid((r) => r.dropped),
};
console.log('median', JSON.stringify(out));
if (opt('json')) writeFileSync(opt('json'), JSON.stringify({ median: out, runs: all }, null, 1));
