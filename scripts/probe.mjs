/**
 * Reads simulation buffers back out of a live page.
 *
 * Position and velocity are float targets and read into Float32Array directly.
 * The density field is half float, which needs a Uint16Array and a manual
 * decode — passing a Float32Array silently yields zeros.
 */
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:3000/?q=medium';
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(5000);

const out = await page.evaluate(() => {
  const b = window.__brm;
  if (!b) return { error: 'no __brm' };
  const { sim, gl } = b;

  const half = (h) => {
    const s = (h & 0x8000) >> 15;
    const e = (h & 0x7c00) >> 10;
    const f = h & 0x03ff;
    let v;
    if (e === 0) v = f / 1024 * Math.pow(2, -14);
    else if (e === 31) v = f ? NaN : Infinity;
    else v = (1 + f / 1024) * Math.pow(2, e - 15);
    return s ? -v : v;
  };

  const res = { size: sim.size, pixelWorldSize: sim.seed.pixelWorldSize, aspect: sim.seed.aspect };

  const stats = (arr, comps) => {
    let max = 0;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < arr.length; i += 4) {
      let m = 0;
      for (let c = 0; c < comps; c++) m += arr[i + c] * arr[i + c];
      m = Math.sqrt(m);
      if (m > max) max = m;
      sum += m;
      n++;
    }
    return { max: +max.toFixed(3), mean: +(sum / n).toFixed(4) };
  };

  const vel = new Float32Array(sim.size * sim.size * 4);
  gl.readRenderTargetPixels(sim.velocity.read, 0, 0, sim.size, sim.size, vel);
  res.speed = stats(vel, 3);

  const pos = new Float32Array(sim.size * sim.size * 4);
  gl.readRenderTargetPixels(sim.position.read, 0, 0, sim.size, sim.size, pos);
  let drift = 0;
  const home = sim.seed.home;
  for (let i = 0; i < sim.size * sim.size; i++) {
    drift += Math.hypot(pos[i * 4] - home[i * 4], pos[i * 4 + 1] - home[i * 4 + 1]);
  }
  res.meanDrift = +(drift / (sim.size * sim.size)).toFixed(4);

  const dw = 256;
  const dh = 192;
  const raw = new Uint16Array(dw * dh * 4);
  gl.readRenderTargetPixels(sim.densityA, 0, 0, dw, dh, raw);
  let dmax = 0;
  let dsum = 0;
  let dcount = 0;
  for (let i = 0; i < dw * dh; i++) {
    const v = half(raw[i * 4]);
    if (v > dmax) dmax = v;
    if (v > 0.01) {
      dsum += v;
      dcount++;
    }
  }
  res.density = { max: +dmax.toFixed(3), meanOccupied: +(dsum / Math.max(1, dcount)).toFixed(3), occupied: dcount };
  return res;
});

console.log(JSON.stringify(out, null, 1));
await browser.close();
