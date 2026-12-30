/**
 * Low-end phone check of the card engine on the production web export (build with EXPO_PUBLIC_BACKEND_MODE=demo, `npm run serve:web`, PICS = base
 * URL serving 1..6.webp). Chromium with a 10x slower CPU, a phone viewport and software graphics. For wipes, rects, irises and the soft "AI reveals"
 * it proves that, with nothing configured by the admin:
 *  - the device is detected as low-end by itself,
 *  - the chosen transition really plays with all its elements (it is NOT swapped for the cross-fade),
 *  - every element is a compositor animation of transform / opacity only, all sharing one start time,
 *  - at any moment of the transition the photos stay where they are (under 1.5 px), only the windows move,
 *  - the card ends at rest with no animation left behind.
 * Set SHOTS=/some/dir to save a mid-transition picture of each effect.
 */
const assert = require('node:assert/strict');
const { chromium } = require('@playwright/test');
const base = process.env.TEST_URL || 'http://localhost:4173';
const pics = process.env.PICS || 'http://localhost:4180';
const shots = process.env.SHOTS;
const images = [1, 2].map((n) => `${pics}/${n}.webp`);
const tool = (fx) => ({ id: 't1', tabId: 'tab_interior', roomGroup: 'interior', steps: [], modelIds: [], order: 1, visible: true,
  title: { dar: 't1', ar: 't1', fr: 't1' }, subtitle: { dar: 's', ar: 's', fr: 's' }, media: { type: 'slideshow', uri: images[0], images, fx: { mode: 'single', effect: fx, hold: 0.6, speed: 0.5 } } });

/** effect id -> [name, fewest elements that must animate]: 2 layers x 2 boxes = 4, plus the effect's own parts. */
const CASES = [
  [1, 'wipe with its line', 5], [16, 'doors', 6], [23, 'iris with ring', 5], [34, 'bead curtain', 10],
  [61, 'AI reveal soft wipe', 13], [63, 'AI reveal diagonal ribbon', 13], [68, 'AI reveal curtain', 13], [70, 'AI reveal bloom', 13], [72, 'AI reveal pearl mist', 17], [74, 'AI dream fade', 5],
];

async function run(browser, [id, name, min]) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(({ tools, settings }) => {
    localStorage.setItem('dwira:v1:lang', JSON.stringify('fr'));
    localStorage.setItem('dwira:v1:tools', JSON.stringify(tools));
    localStorage.setItem('dwira:v1:doc:settings', JSON.stringify(settings));
  }, { tools: [tool(id)], settings: { toolCards: { height: 220, textZone: 'bottom', fxEnabled: [id] }, homeTabsVisible: false, homeShowAll: true } });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 10 });
  await page.goto(base);
  await page.getByTestId('tool-t1').waitFor({ timeout: 60000 });
  // Wait for the probe, then for a transition that started after it.
  await page.waitForFunction(() => Object.keys(localStorage).some((k) => k.includes('fxProbe')), null, { timeout: 30000 });
  await page.waitForFunction(() => document.querySelector('[data-testid="tool-t1"]').getAnimations({ subtree: true }).length === 0, null, { timeout: 30000 });
  // Freeze the next transition as soon as it starts, then walk through it.
  const report = await page.evaluate((zooms) => new Promise((resolve, reject) => {
    const card = document.querySelector('[data-testid="tool-t1"]');
    const t0 = performance.now();
    const look = () => {
      const list = card.getAnimations({ subtree: true });
      if (!list.length || list.some((a) => a.startTime == null)) { if (performance.now() - t0 > 30000) reject(new Error('no transition')); else requestAnimationFrame(look); return; }
      list.forEach((a) => a.pause());
      const starts = list.map((a) => a.startTime);
      const props = new Set();
      list.forEach((a) => a.effect.getKeyframes().forEach((k) => Object.keys(k).forEach((p) => { if (!['offset', 'computedOffset', 'easing', 'composite'].includes(p)) props.add(p); })));
      const duration = list[0].effect.getTiming().duration;
      const photos = Array.from(card.querySelectorAll('img'));
      const layer = photos[0].closest('[style*="direction"]');
      let worst = 0;
      for (let i = 0; i <= 97; i++) {
        list.forEach((a) => { a.currentTime = (duration * i) / 97; });
        const s = layer.getBoundingClientRect();
        for (const im of photos) {
          const r = im.getBoundingClientRect();
          // An effect with its own arrival zoom resizes the photo on purpose: it must stay centred.
          worst = Math.max(worst, zooms
            ? Math.max(Math.abs(r.left + r.width / 2 - s.left - s.width / 2), Math.abs(r.top + r.height / 2 - s.top - s.height / 2))
            : Math.max(Math.abs(r.left - s.left), Math.abs(r.top - s.top), Math.abs(r.width - s.width), Math.abs(r.height - s.height)));
        }
      }
      list.forEach((a) => { a.currentTime = duration * 0.36; });
      window.__anims = list;
      resolve({ count: list.length, spread: Math.max(...starts) - Math.min(...starts), props: [...props].sort(), worst, duration, photos: photos.length });
    };
    look();
  }), id === 74);
  if (shots) await page.getByTestId('tool-t1').screenshot({ path: `${shots}/lowend-${id}.png`, animations: 'allow' });
  await page.evaluate(() => window.__anims.forEach((a) => a.play()));
  await page.waitForFunction(() => document.querySelector('[data-testid="tool-t1"]').getAnimations({ subtree: true }).length === 0, null, { timeout: 30000 });
  const probe = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('fxProbe')))));
  await context.close();
  console.log(`fx ${id} ${name}:`, JSON.stringify({ elements: report.count, photos: report.photos, ms: Math.round(report.duration), props: report.props, worstPx: +report.worst.toFixed(2), startSpreadMs: +report.spread.toFixed(2), cpu: probe.cpu }));
  assert(report.count >= min, `fx ${id}: only ${report.count} animated elements (expected ${min}+): something is missing`);
  assert.deepEqual(report.props, ['opacity', 'transform'], `fx ${id}: only compositor properties`);
  assert(report.spread < 1, `fx ${id}: elements must share one start time`);
  assert(report.worst < 1.5, `fx ${id}: a photo moved by ${report.worst.toFixed(2)} px`);
  assert(probe.cpu < 100000, `this throttled browser must be measured as slow (${probe.cpu})`);
  assert.deepEqual(errors.filter((e) => !/favicon|Failed to load resource/.test(e)), [], `fx ${id}: page errors`);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try { for (const c of CASES) await run(browser, c); } finally { await browser.close(); }
  console.log('low-end phone checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
