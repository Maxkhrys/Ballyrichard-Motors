/**
 * Turns the keyed mercury wordmark into the simulation's initial state.
 *
 * Every simulated point is seeded from one pixel of the artwork, so the resting
 * arrangement of points *is* the logo — same silhouette, same chrome, same red
 * bleed — rather than an approximation of it.
 *
 * The artwork is first resampled so that the number of opaque pixels matches
 * the number of points almost exactly. That matters: sampling a 1.3-megapixel
 * source with a third as many points is a subsample, and subsampling a
 * high-contrast chrome render produces speckle. Letting the browser downscale
 * first filters the frequencies we cannot represent, so the reconstruction is
 * clean and each point genuinely owns one pixel.
 */

export interface MercurySeed {
  /** Points per side of the square simulation textures. */
  size: number;
  count: number;
  /** Source artwork aspect ratio (width / height). */
  aspect: number;
  /** RGBA32F: home x, y, z, and the support level at which this point lets go. */
  home: Float32Array;
  /** RGBA8: the pixel's own colour, alpha carries its opacity weight. */
  colour: Uint8Array;
  /** RGBA32F: mass, cohesion, damping, per-point random. */
  attributes: Float32Array;
  /** Half-height of the artwork in world units. */
  halfHeight: number;
  /** Width in pixels of the resampled artwork the points were taken from. */
  sampledWidth: number;
  /** World-space size of one sampled pixel — the natural splat scale. */
  pixelWorldSize: number;
}

export interface SeedOptions {
  /** Points per side of the simulation texture. */
  size: number;
  /** World-space height the artwork occupies. */
  worldHeight?: number;
  /** How far points are scattered through depth, in world units. */
  thickness?: number;
  /** Alpha below this is treated as empty space. */
  alphaCutoff?: number;
}

/** Deterministic PRNG so a reload reproduces the same emblem exactly. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromImageData(data: ImageData, options: SeedOptions): MercurySeed {
  const { size, worldHeight = 2, thickness = 0.075, alphaCutoff = 24 } = options;
  const { width, height, data: px } = data;
  const count = size * size;
  const aspect = width / height;
  const halfHeight = worldHeight / 2;
  const halfWidth = halfHeight * aspect;

  const solid: number[] = [];
  for (let i = 0, n = width * height; i < n; i++) {
    if (px[i * 4 + 3] >= alphaCutoff) solid.push(i);
  }
  if (solid.length === 0) throw new Error('Mercury artwork contains no opaque pixels');

  const home = new Float32Array(count * 4);
  const colour = new Uint8Array(count * 4);
  const attributes = new Float32Array(count * 4);
  const rand = mulberry32(0x8bad_f00d);

  const stride = solid.length / count;

  for (let i = 0; i < count; i++) {
    // Stratified pick across the pixel list. When the resample has done its job
    // the stride is near 1 and this is effectively a one-to-one mapping.
    const pick = Math.min(solid.length - 1, Math.floor((i + rand()) * stride));
    const p = solid[pick];
    const sx = p % width;
    const sy = (p / width) | 0;

    const u = (sx + 0.5) / width;
    const v = (sy + 0.5) / height;
    const x = (u - 0.5) * 2 * halfWidth;
    const y = (0.5 - v) * 2 * halfHeight;

    // Depth: a thin slab, fattest through the middle so the emblem reads as a
    // cast object rather than a flat sheet once it catches the light.
    const bell = Math.sqrt(Math.max(0, 1 - (rand() * 2 - 1) ** 2));
    const z = (rand() * 2 - 1) * thickness * 0.5 * (0.35 + 0.65 * bell);

    // Height through the artwork, 0 at the lowest drip, 1 at the top edge.
    const ny = 1 - v;

    // Support release. The mass low down — the drips already hanging off the
    // letters — gives way first; the tops of the letters hold on longest, so
    // the emblem fails from underneath and slumps rather than sliding away.
    //
    // Height alone makes every point at a given height let go at once, and the
    // resulting sheet tears into evenly spaced strands that read as a bead
    // curtain rather than as running metal. A low-frequency term across the
    // width gives the failure somewhere uneven to start, so the streams gather
    // where the artwork happens to be weak instead of on a regular pitch.
    const weakness =
      0.1 * Math.sin(u * 17.3 + 1.7) * Math.cos(v * 9.1 + 0.4) +
      0.07 * Math.sin(u * 41.7 + 2.9) +
      0.05 * Math.cos(u * 6.1 - 0.8);
    const noise = (rand() - 0.5) * 0.14;
    const release = Math.min(0.97, Math.max(0.04, 0.9 - ny * 0.7 + weakness + noise));

    home[i * 4] = x;
    home[i * 4 + 1] = y;
    home[i * 4 + 2] = z;
    home[i * 4 + 3] = release;

    const o = p * 4;
    colour[i * 4] = px[o];
    colour[i * 4 + 1] = px[o + 1];
    colour[i * 4 + 2] = px[o + 2];
    colour[i * 4 + 3] = px[o + 3];

    attributes[i * 4] = 0.82 + rand() * 0.36; // mass
    attributes[i * 4 + 1] = 0.8 + rand() * 0.4; // cohesion
    attributes[i * 4 + 2] = 0.86 + rand() * 0.1; // damping
    attributes[i * 4 + 3] = rand(); // per-point random
  }

  return {
    size,
    count,
    aspect,
    home,
    colour,
    attributes,
    halfHeight,
    sampledWidth: width,
    pixelWorldSize: (2 * halfWidth) / width,
  };
}

/**
 * Loads the artwork and reads its pixels back, resampled so that its opaque
 * pixel count lands close to the number of points being seeded.
 */
export async function loadMercurySeed(src: string, options: SeedOptions): Promise<MercurySeed> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.decoding = 'async';
  image.src = src;
  await image.decode();

  const { naturalWidth: w, naturalHeight: h } = image;
  const count = options.size * options.size;

  const measure = (cw: number, chh: number) => {
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = chh;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2D canvas unavailable for mercury seeding');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, cw, chh);
    return ctx.getImageData(0, 0, cw, chh);
  };

  // Opaque fraction of the artwork, measured cheaply on a small proxy.
  const proxy = measure(Math.max(1, Math.round(w / 8)), Math.max(1, Math.round(h / 8)));
  let opaque = 0;
  for (let i = 0; i < proxy.data.length; i += 4) {
    if (proxy.data[i + 3] >= (options.alphaCutoff ?? 24)) opaque++;
  }
  const fraction = Math.max(0.02, opaque / (proxy.width * proxy.height));

  // Scale so opaque pixels ≈ point count, never upscaling past the source.
  const scale = Math.min(1, Math.sqrt(count / (fraction * w * h)));
  const sw = Math.max(16, Math.round(w * scale));
  const sh = Math.max(16, Math.round(h * scale));

  return seedFromImageData(measure(sw, sh), options);
}
