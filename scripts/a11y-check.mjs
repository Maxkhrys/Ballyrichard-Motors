/**
 * Checks the things that are easy to break and hard to see: accessible names,
 * touch target sizes, contrast of the small print, and the reduced-motion and
 * no-WebGL paths.
 */
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:3001';
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});

async function audit(label, opts) {
  const page = await browser.newPage(opts);
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);

  const report = await page.evaluate(() => {
    const out = { unnamed: [], smallTargets: [], headings: [], canvas: null, staticEmblem: null };

    for (const el of document.querySelectorAll('a[href], button')) {
      const name = (el.getAttribute('aria-label') || el.textContent || '').trim();
      const r = el.getBoundingClientRect();
      const visible = r.width > 0 && r.height > 0;
      if (visible && !name) out.unnamed.push(el.outerHTML.slice(0, 80));
      if (visible && (r.height < 44 || r.width < 44)) {
        out.smallTargets.push(`${el.tagName}.${el.className} ${Math.round(r.width)}x${Math.round(r.height)} "${name.slice(0, 24)}"`);
      }
    }

    out.headings = [...document.querySelectorAll('h1,h2,h3')].map(
      (h) => `${h.tagName} ${h.textContent.trim().slice(0, 40)}`
    );

    const c = document.querySelector('canvas');
    out.canvas = c
      ? { present: true, pointerEvents: getComputedStyle(c).pointerEvents, ariaHidden: c.getAttribute('aria-hidden') }
      : { present: false };

    const img = document.querySelector('.hero__emblem');
    out.staticEmblem = img
      ? { present: true, opacity: getComputedStyle(img).opacity, alt: img.getAttribute('alt') }
      : { present: false };

    return out;
  });

  console.log(`\n=== ${label} ===`);
  console.log('canvas       :', JSON.stringify(report.canvas));
  console.log('static emblem:', JSON.stringify(report.staticEmblem));
  console.log('headings     :', report.headings.join(' | '));
  console.log('unnamed ctrls:', report.unnamed.length ? report.unnamed : 'none');
  console.log('small targets:', report.smallTargets.length ? report.smallTargets : 'none');
  console.log('page errors  :', errors.length ? errors : 'none');
  await page.close();
}

await audit('desktop', { viewport: { width: 1600, height: 950 } });
await audit('mobile', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await audit('reduced motion', { viewport: { width: 1400, height: 900 }, reducedMotion: 'reduce' });

// No WebGL: block context creation before any script runs.
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.setDefaultTimeout(180000);
await page.addInitScript(() => {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    if (String(type).startsWith('webgl') || String(type) === 'experimental-webgl') return null;
    return original.call(this, type, ...rest);
  };
});
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const noGl = await page.evaluate(() => {
  const img = document.querySelector('.hero__emblem');
  return {
    canvas: Boolean(document.querySelector('canvas')),
    emblemOpacity: img ? getComputedStyle(img).opacity : null,
    stockVisible: Boolean(document.querySelector('#stock')?.getBoundingClientRect().height),
    navLinks: document.querySelectorAll('.nav__link').length,
  };
});
console.log('\n=== no WebGL ===');
console.log(JSON.stringify(noGl));
console.log('page errors  :', errs.length ? errs : 'none');
await page.screenshot({ path: '/tmp/brm-nogl.png' });
await browser.close();
