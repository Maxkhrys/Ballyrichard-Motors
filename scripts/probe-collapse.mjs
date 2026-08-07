/**
 * Measures how far the mass actually travels at each stage of the narrative.
 *
 * Screenshots alone are ambiguous when the emblem barely deforms — this reports
 * the numbers behind the picture: mean vertical displacement, the largest single
 * drop, and the vertical extent the mass now occupies.
 */
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:3000/?q=low';
const browser = await chromium.launch({
  executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.setDefaultTimeout(180000);
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);

for (const p of [0, 0.32, 0.5, 0.95]) {
  const r = await page.evaluate(async (progress) => {
    const hero = document.querySelector('.hero');
    const travel = hero.getBoundingClientRect().height - window.innerHeight;
    window.scrollTo({ top: progress * travel, behavior: 'instant' });
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));

    const b = window.__brm;
    b.fastForward(3);
    const { sim, gl } = b;
    const n = sim.size * sim.size;
    const pos = new Float32Array(n * 4);
    gl.readRenderTargetPixels(sim.position.read, 0, 0, sim.size, sim.size, pos);
    const home = sim.seed.home;

    let dy = 0;
    let largestDrop = 0;
    let minY = 9;
    let maxY = -9;
    let drift = 0;
    for (let i = 0; i < n; i++) {
      const d = pos[i * 4 + 1] - home[i * 4 + 1];
      dy += d;
      if (d < largestDrop) largestDrop = d;
      if (pos[i * 4 + 1] < minY) minY = pos[i * 4 + 1];
      if (pos[i * 4 + 1] > maxY) maxY = pos[i * 4 + 1];
      drift += Math.hypot(pos[i * 4] - home[i * 4], d);
    }
    return {
      meanDy: +(dy / n).toFixed(4),
      largestDrop: +largestDrop.toFixed(3),
      yRange: [+minY.toFixed(3), +maxY.toFixed(3)],
      meanDrift: +(drift / n).toFixed(4),
    };
  }, p);
  console.log(`p=${String(p).padEnd(5)}`, JSON.stringify(r));
  if (process.env.BRM_SHOT_DIR) {
    // Give the render loop a couple of frames, then capture, so the picture and
    // the numbers above describe the same moment.
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `${process.env.BRM_SHOT_DIR}/c${String(Math.round(p*100)).padStart(3,'0')}.png` });
  }
}

await browser.close();
