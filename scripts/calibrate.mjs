/**
 * Measures the accumulated fluid thickness of the resting emblem.
 *
 * The analytic normalisation in choreography.ts assumes a continuous Gaussian
 * kernel; real splats are rasterised over a handful of pixels and lose energy
 * to that discretisation. This reads the real value back so the correction can
 * be set from measurement rather than guessed.
 */
import { chromium } from 'playwright';
import sharp from 'sharp';

const url = process.argv[2] ?? 'http://localhost:3000/?q=medium';
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(4000);
await page.evaluate(() => {
  const mod = window.__brm;
  mod.sim.constructor.debugThickness = true;
});
await page.waitForTimeout(1200);
const buf = await page.screenshot();
await browser.close();

await sharp(buf).toFile(process.env.BRM_DEBUG_OUT ?? '/tmp/brm-thickness.png');

const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
const toLinear = (v) => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};
const values = [];
for (let i = 0; i < info.width * info.height; i++) {
  const t = toLinear(data[i * info.channels]) * 4;
  if (t > 0.02) values.push(t);
}
values.sort((a, b) => a - b);
const pct = (q) => values[Math.min(values.length - 1, Math.floor(q * values.length))];
console.log(`covered px : ${values.length}`);
console.log(`p50        : ${pct(0.5).toFixed(3)}`);
console.log(`p75        : ${pct(0.75).toFixed(3)}`);
console.log(`p90        : ${pct(0.9).toFixed(3)}`);
console.log(`p99        : ${pct(0.99).toFixed(3)}`);
console.log(`max        : ${values[values.length - 1].toFixed(3)}`);
