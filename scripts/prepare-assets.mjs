/**
 * Prepares the mercury BRM wordmark for the web.
 *
 * The supplied artwork sits on pure black. A plain luminance key punches holes
 * in the dark shaded flanks of the chrome — the unlit side of the M is as black
 * as the background — so we key structurally instead:
 *
 *   1. seed the foreground from clearly-lit pixels
 *   2. flood the background inwards from the border
 *   3. everything the flood cannot reach is material, which fills every
 *      enclosed shading pocket back in
 *   4. punch back only the three genuine counters (B upper, B lower, R), which
 *      were identified by rendering a component map of the source and reading it
 *
 * Outputs:
 *   public/brm-mercury.png   alpha-keyed source; seeds the simulation and doubles
 *                            as the static fallback
 *   public/brm-mercury.webp  smaller copy for the no-WebGL / reduced-motion path
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const SRC = '_source/brm-mercury-wordmark.png';
const OUT_DIR = 'public';

/** A pixel this bright is unambiguously lit material. */
const FOREGROUND_LUM = 28;
/** A pixel this dark is a candidate background/counter pixel. */
const BLACK_LUM = 10;

/**
 * Counters in source pixel space (x0, y0, x1, y1). An enclosed black region is
 * treated as see-through only if it sits entirely inside one of these.
 * Everything else enclosed is shading and stays opaque.
 */
const COUNTERS = [
  [280, 190, 520, 275], // B, upper
  [225, 295, 500, 395], // B, lower
  [820, 178, 1065, 292], // R
];

/**
 * The render carries a lens flare above the B — a soft dim glow with no
 * material behind it. It survives the structural key because its core is just
 * bright enough to seed as foreground, and it then shows up in the simulation
 * as a cloud of grey points floating above the letter. Inside this box, pixels
 * dimmer than FLARE_LUM are cut; measured, the flare never exceeds ~90 while
 * the real chrome beneath it saturates, so nothing solid is at risk.
 */
const FLARE_REGIONS = [[150, 60, 690, 127]];
const FLARE_LUM = 100;

const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Flood fill over `passable`, seeded from every border pixel. */
function floodFromBorder(passable, width, height) {
  const n = width * height;
  const filled = new Uint8Array(n);
  const stack = new Int32Array(n);
  let sp = 0;
  const push = (p) => {
    if (passable[p] && !filled[p]) {
      filled[p] = 1;
      stack[sp++] = p;
    }
  };
  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    push(y * width);
    push(y * width + width - 1);
  }
  while (sp > 0) {
    const p = stack[--sp];
    const x = p % width;
    const y = (p / width) | 0;
    if (x > 0) push(p - 1);
    if (x < width - 1) push(p + 1);
    if (y > 0) push(p - width);
    if (y < height - 1) push(p + width);
  }
  return filled;
}

/** Label 4-connected components over `member`, returning labels plus bboxes. */
function components(member, width, height) {
  const n = width * height;
  const label = new Int32Array(n).fill(-1);
  const stack = new Int32Array(n);
  const boxes = [];
  let next = 0;
  for (let start = 0; start < n; start++) {
    if (!member[start] || label[start] !== -1) continue;
    const id = next++;
    let x0 = width;
    let y0 = height;
    let x1 = 0;
    let y1 = 0;
    let area = 0;
    let sp = 0;
    stack[sp++] = start;
    label[start] = id;
    while (sp > 0) {
      const p = stack[--sp];
      const x = p % width;
      const y = (p / width) | 0;
      area++;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
      if (x > 0 && member[p - 1] && label[p - 1] === -1) { label[p - 1] = id; stack[sp++] = p - 1; }
      if (x < width - 1 && member[p + 1] && label[p + 1] === -1) { label[p + 1] = id; stack[sp++] = p + 1; }
      if (y > 0 && member[p - width] && label[p - width] === -1) { label[p - width] = id; stack[sp++] = p - width; }
      if (y < height - 1 && member[p + width] && label[p + width] === -1) { label[p + width] = id; stack[sp++] = p + width; }
    }
    boxes.push({ x0, y0, x1, y1, area });
  }
  return { label, boxes, count: next };
}

async function main() {
  const { data, info } = await sharp(SRC).raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels: ch } = info;
  const n = width * height;

  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * ch;
    L[i] = lum(data[o], data[o + 1], data[o + 2]);
  }

  // 1-3: structural key.
  const notForeground = new Uint8Array(n);
  for (let i = 0; i < n; i++) notForeground[i] = L[i] < FOREGROUND_LUM ? 1 : 0;
  const background = floodFromBorder(notForeground, width, height);

  const material = new Uint8Array(n);
  for (let i = 0; i < n; i++) material[i] = background[i] ? 0 : 1;

  // Cut the lens flare before anything else claims it as material.
  let flareCut = 0;
  for (const [fx0, fy0, fx1, fy1] of FLARE_REGIONS) {
    for (let y = Math.max(0, fy0); y <= Math.min(height - 1, fy1); y++) {
      for (let x = Math.max(0, fx0); x <= Math.min(width - 1, fx1); x++) {
        const i = y * width + x;
        if (material[i] && L[i] < FLARE_LUM) {
          material[i] = 0;
          flareCut++;
        }
      }
    }
  }

  // 4: punch the real counters back out.
  const blackish = new Uint8Array(n);
  for (let i = 0; i < n; i++) blackish[i] = L[i] <= BLACK_LUM ? 1 : 0;
  const { label, boxes } = components(blackish, width, height);
  const insideACounter = boxes.map(
    (b) => !!COUNTERS.find(([x0, y0, x1, y1]) => b.x0 >= x0 && b.y0 >= y0 && b.x1 <= x1 && b.y1 <= y1)
  );
  let punched = 0;
  for (let i = 0; i < n; i++) {
    const id = label[i];
    if (id !== -1 && insideACounter[id] && material[i]) {
      material[i] = 0;
      punched++;
    }
  }

  // Feather the binary mask by one pixel so the silhouette stays anti-aliased.
  const maskBuf = Buffer.alloc(n);
  for (let i = 0; i < n; i++) maskBuf[i] = material[i] ? 255 : 0;
  // sharp promotes a single-channel raw buffer to 3 channels through blur, so
  // read the result back through its reported stride rather than assuming one.
  const blurred = await sharp(maskBuf, { raw: { width, height, channels: 1 } })
    .blur(0.9)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const stride = blurred.info.channels;
  const feathered = new Uint8Array(n);
  for (let i = 0; i < n; i++) feathered[i] = blurred.data[i * stride];

  const out = Buffer.alloc(n * 4);
  let opaque = 0;
  for (let i = 0; i < n; i++) {
    const o = i * ch;
    const a = feathered[i];
    out[i * 4] = data[o];
    out[i * 4 + 1] = data[o + 1];
    out[i * 4 + 2] = data[o + 2];
    out[i * 4 + 3] = a;
    if (a > 8) opaque++;
  }

  await mkdir(OUT_DIR, { recursive: true });

  // Crop to the alpha bounding box with a little breathing room. Sharp's trim
  // keys off colour, not alpha, and would eat the drips — which are dark
  // pixels that happen to be opaque — so measure the box ourselves.
  const PAD = 8;
  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  for (let i = 0; i < n; i++) {
    if (feathered[i] <= 8) continue;
    const x = i % width;
    const y = (i / width) | 0;
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  x0 = Math.max(0, x0 - PAD);
  y0 = Math.max(0, y0 - PAD);
  x1 = Math.min(width - 1, x1 + PAD);
  y1 = Math.min(height - 1, y1 + PAD);
  const cropW = x1 - x0 + 1;
  const cropH = y1 - y0 + 1;

  const base = sharp(out, { raw: { width, height, channels: 4 } }).extract({
    left: x0,
    top: y0,
    width: cropW,
    height: cropH,
  });
  const tInfo = { width: cropW, height: cropH };

  await base
    .clone()
    .resize({ width: 1600, withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT_DIR, 'brm-mercury.png'));

  await base
    .clone()
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 90 })
    .toFile(path.join(OUT_DIR, 'brm-mercury.webp'));

  console.log(`source       ${width}x${height}`);
  console.log(`flare        ${flareCut} px cut`);
  console.log(`counters     ${insideACounter.filter(Boolean).length} regions, ${punched} px punched`);
  console.log(`opaque       ${opaque} px (${((opaque / n) * 100).toFixed(1)}%)`);
  console.log(`trimmed to   ${tInfo.width}x${tInfo.height}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
