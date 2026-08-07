/**
 * Visual harness for the hero narrative.
 *
 * Drives real scroll positions through the 300vh hero and captures a frame at
 * each, so the collapse can be reviewed stage by stage. Headless Chromium needs
 * SwiftShader for WebGL, which is slow but deterministic — good for checking
 * shape and choreography, not for judging performance.
 *
 *   node scripts/shoot.mjs [--out DIR] [--width W] [--height H] [--settle MS]
 *                          [--progress 0,0.2,...] [--url URL]
 */
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const args = new Map();
process.argv.slice(2).forEach((arg, i, all) => {
  if (arg.startsWith('--')) args.set(arg.slice(2), all[i + 1]);
});

const OUT = args.get('out') ?? '/tmp/brm-shots';
const WIDTH = Number(args.get('width') ?? 1600);
const HEIGHT = Number(args.get('height') ?? 900);
const SETTLE = Number(args.get('settle') ?? 2600);
const ADVANCE = Number(args.get('advance') ?? 3);
const URL = args.get('url') ?? 'http://localhost:3000';
const STOPS = (args.get('progress') ?? '0,0.08,0.18,0.3,0.4,0.5,0.62,0.72,0.85,1')
  .split(',')
  .map(Number);

const browser = await chromium.launch({
  executablePath: process.env.BRM_CHROME ?? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
  ],
});

const page = await browser.newPage({
  viewport: { width: WIDTH, height: HEIGHT },
  deviceScaleFactor: 1,
});
// Software rendering is slow enough that the defaults are not generous enough.
page.setDefaultTimeout(600000);

const problems = [];
page.on('console', (m) => {
  if (m.type() === 'error') problems.push(`console: ${m.text()}`);
});
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));

await mkdir(OUT, { recursive: true });
await page.goto(URL, { waitUntil: 'networkidle' });

const info = await page.evaluate(() => {
  const canvas = document.querySelector('canvas');
  const gl = canvas?.getContext('webgl2');
  return {
    canvas: Boolean(canvas),
    webgl2: Boolean(gl),
    floatColour: Boolean(gl?.getExtension('EXT_color_buffer_float')),
    renderer: gl?.getParameter(gl.RENDERER) ?? null,
    heroHeight: document.querySelector('.hero')?.getBoundingClientRect().height ?? 0,
  };
});
console.log('context:', JSON.stringify(info));

// Let the emblem settle before the first capture.
await page.evaluate((a) => { window.__brmAdvance = a; }, ADVANCE);
await page.waitForTimeout(SETTLE);
await page.evaluate(() => window.__brm?.fastForward?.(2));

let reached = 0;
for (const p of STOPS) {
  // Walk progress up to this stop in small increments, advancing the physics a
  // little at each one. Teleporting the scroll and then running the simulation
  // for seconds at the destination is not what a reader experiences: it lets
  // every stage settle to its end state, so mid-fall stages never appear.
  await page.evaluate(
    async ({ from, to, seconds }) => {
      const hero = document.querySelector('.hero');
      const travel = hero.getBoundingClientRect().height - window.innerHeight;
      const steps = Math.max(1, Math.round(Math.abs(to - from) / 0.02));
      for (let i = 1; i <= steps; i++) {
        const progress = from + ((to - from) * i) / steps;
        window.scrollTo({ top: progress * travel, behavior: 'instant' });
        window.__brm?.setProgress?.(progress);
        window.__brm?.fastForward?.(seconds / steps);
      }
    },
    { from: reached, to: p, seconds: ADVANCE }
  );
  reached = p;
  await page.waitForTimeout(SETTLE);
  const name = `p${String(Math.round(p * 100)).padStart(3, '0')}.png`;
  await page.screenshot({ path: `${OUT}/${name}`, timeout: 600000, animations: 'allow', caret: 'initial' });
  console.log('captured', name);
}

if (problems.length) {
  console.log('\nproblems:');
  problems.slice(0, 20).forEach((p) => console.log(' ', p));
} else {
  console.log('\nno console errors');
}

await browser.close();
