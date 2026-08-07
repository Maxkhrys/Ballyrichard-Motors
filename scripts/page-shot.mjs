/**
 * Captures the page below the hero, at a given viewport, for layout review.
 * Skips the WebGL narrative entirely — this is about the DOM.
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const args = new Map();
process.argv.slice(2).forEach((a, i, all) => { if (a.startsWith('--')) args.set(a.slice(2), all[i + 1]); });
const OUT = args.get('out') ?? '/tmp/brm-page';
const W = Number(args.get('width') ?? 1600);
const H = Number(args.get('height') ?? 1000);
const URL = args.get('url') ?? 'http://localhost:3000';
const REDUCED = args.has('reduced');

const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'],
});
const page = await browser.newPage({
  viewport: { width: W, height: H },
  deviceScaleFactor: 1,
  reducedMotion: REDUCED ? 'reduce' : 'no-preference',
  isMobile: W < 600,
  hasTouch: W < 600,
});
page.setDefaultTimeout(300000);
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));

await mkdir(OUT, { recursive: true });
await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

const sections = ['#stock', '#sell', '#finance', '#visit', '#contact'];
for (const sel of sections) {
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'start', behavior: 'instant' }), sel);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/${sel.slice(1)}.png`, timeout: 300000 });
}

// A horizontal-overflow check: the body must never scroll sideways.
const overflow = await page.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
}));
console.log('overflow check:', JSON.stringify(overflow), overflow.scrollWidth > overflow.clientWidth + 1 ? 'HORIZONTAL OVERFLOW' : 'ok');
console.log(problems.length ? `problems:\n  ${problems.slice(0, 10).join('\n  ')}` : 'no console errors');
await browser.close();
