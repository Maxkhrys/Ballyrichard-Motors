import * as THREE from 'three';
import type { SimulationTuning } from './Simulation';
/**
 * Splat radius at rest, as a multiple of one sampled artwork pixel.
 *
 * This is the number that decides whether the resting emblem reads as the
 * artwork or as a cloud of dots, and it is set by overlap rather than by size.
 * At one point per artwork pixel a radius near 1 leaves each splat covering
 * barely more than a pixel, so coverage is wildly uneven — measured thickness
 * ran from 0.29 at the median to clipping at the 90th percentile. Around 3.6
 * every screen pixel receives roughly ten overlapping splats, which averages
 * into a smooth surface while blurring the artwork by well under half a percent
 * of its width.
 */
const REST_RADIUS_FACTOR = 3.6;

/**
 * Maps scroll progress onto the physics.
 *
 * Everything here is a pure function of progress, which is what makes the
 * narrative reversible: scrolling back up restores the same support value, the
 * same stiffness, the same floor, and the mass climbs home under the same
 * forces that pulled it down. There is no separate "rebuild" animation and no
 * state that only moves one way.
 */

/** Piecewise-linear ramp through keyframes, with smooth easing between them. */
function ramp(p: number, stops: [number, number][]) {
  if (p <= stops[0][0]) return stops[0][1];
  const last = stops[stops.length - 1];
  if (p >= last[0]) return last[1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [x0, y0] = stops[i];
    const [x1, y1] = stops[i + 1];
    if (p >= x0 && p <= x1) {
      const t = (p - x0) / (x1 - x0);
      const e = t * t * (3 - 2 * t);
      return y0 + (y1 - y0) * e;
    }
  }
  return last[1];
}

export interface ChoreographyInput {
  progress: number;
  pointer: THREE.Vector2;
  pointerStrength: number;
  /** World size of one sampled artwork pixel; the natural splat scale. */
  pixelWorldSize: number;
}

const pointerScratch = new THREE.Vector2();

export function choreograph(input: ChoreographyInput): SimulationTuning {
  const p = input.progress;

  // The structural force. Holds flat through the opening, eases off as the
  // emblem starts to sag, then drops away quickly through the collapse.
  const support = ramp(p, [
    [0.0, 1.0],
    [0.1, 1.0],
    [0.16, 0.9],
    [0.27, 0.34],
    [0.4, 0.06],
    [0.54, 0.0],
    [1.0, 0.0],
  ]);

  // Weight increases as the emblem lets go, so the fall accelerates into the
  // lower stages rather than drifting.
  const gravity = ramp(p, [
    [0.0, 2.4],
    [0.16, 3.4],
    [0.27, 8.2],
    [0.4, 9.0],
    [0.54, 7.0],
    [0.78, 4.6],
    [1.0, 6.2],
  ]);

  // Stiffness of the return-to-shape spring. High while assembled so the resting
  // emblem is genuinely rigid, not merely slow.
  const stiffness = ramp(p, [
    [0.0, 150],
    [0.16, 138],
    [0.27, 78],
    [0.4, 64],
    [1.0, 70],
  ]);

  // Cohesion takes over from structure. This is what gathers the falling mass
  // into thick streams, lets droplets pinch off, and pulls stragglers back in.
  const cohesion = ramp(p, [
    [0.0, 0.35],
    [0.16, 0.65],
    [0.27, 1.55],
    [0.4, 1.8],
    [0.62, 1.65],
    [0.82, 1.5],
    [1.0, 1.25],
  ]);

  // Raising the target density through the puddle stage makes the landed mass
  // resist packing, which is what spreads it wide and shallow. Kept modest:
  // pushed hard it stops reading as a puddle and starts reading as a rug.
  const targetDensity = ramp(p, [
    [0.0, 0.9],
    [0.42, 1.0],
    [0.62, 1.12],
    [0.82, 1.18],
    [1.0, 1.0],
  ]);

  // The surface the mass lands on, held down near the foot of the viewport so
  // the emblem has a real distance to fall — with the floor tucked just under
  // the letters there is nowhere to go and the collapse reads as a slump rather
  // than a fall. It drops away at the very end so the puddle drains into trails.
  const floorY = ramp(p, [
    [0.0, -1.95],
    [0.82, -1.95],
    [1.0, -3.2],
  ]);

  // Lateral push on landing. Enough to widen the pool, not enough to fling it
  // past the emblem's own width.
  const spread = ramp(p, [
    [0.0, 0.0],
    [0.62, 0.45],
    [0.82, 0.6],
    [1.0, 0.1],
  ]);

  // Inward pull. Rises through the pooling stage so the landed mass gathers and
  // then narrows into trails, instead of sheeting past the edges of the frame.
  const gather = ramp(p, [
    [0.0, 0.0],
    [0.42, 0.12],
    [0.62, 0.3],
    [0.82, 0.85],
    [1.0, 2.8],
  ]);

  // Drag. Falling metal keeps its momentum; pooled metal must not, or the
  // pressure term and the density grid resonate into ridges.
  const damping = ramp(p, [
    [0.0, 1.0],
    [0.27, 0.998],
    [0.4, 0.991],
    [0.62, 0.973],
    [0.82, 0.97],
    [1.0, 0.985],
  ]);

  // Velocity averaging. Off while the emblem is intact — it would only fight
  // the structural spring — then raised through the fall and held high once the
  // mass is pooling, which is where clumping would otherwise take hold.
  const xsph = ramp(p, [
    [0.0, 0.0],
    [0.16, 0.05],
    [0.27, 0.28],
    [0.4, 0.5],
    [0.62, 0.56],
    [0.82, 0.5],
    [1.0, 0.35],
  ]);

  // Surface motion. Small but never zero — the metal is alive at rest.
  const restFlow = ramp(p, [
    [0.0, 0.05],
    [0.12, 0.06],
    [0.24, 0.1],
    [1.0, 0.12],
  ]);

  const flow = ramp(p, [
    [0.0, 0.18],
    [0.16, 0.28],
    [0.27, 1.05],
    [0.4, 1.2],
    [0.62, 0.82],
    [0.82, 0.4],
    [1.0, 0.25],
  ]);

  // Splat radius, in multiples of one sampled artwork pixel. Tight at rest so
  // each point paints close to its own pixel and the wordmark stays crisp;
  // widening smoothly as the body becomes fluid so points fuse into one mass.
  const radiusRest = REST_RADIUS_FACTOR * input.pixelWorldSize;
  const looseFactor = ramp(p, [
    [0.0, 4.6],
    [0.16, 6.4],
    [0.27, 9.5],
    [0.4, 11.0],
    [0.62, 10.5],
    [1.0, 9.8],
  ]);
  const radiusLoose = looseFactor * input.pixelWorldSize;

  // Surface threshold. Flat, because each point now normalises its own
  // contribution against the kernel it draws with, so "1.0" means the same
  // coverage for a crisp logo, a falling stream and a shallow puddle alike.
  // The small lift through the collapse simply firms up the edge of the metal.
  const thresholdLo = ramp(p, [
    [0.0, 0.3],
    [0.42, 0.34],
    [1.0, 0.36],
  ]);
  const thresholdHi = ramp(p, [
    [0.0, 0.78],
    [0.42, 0.86],
    [1.0, 0.9],
  ]);

  // Screen-space smoothing radius. Zero while the emblem is intact so the
  // artwork is passed through untouched, then widening as the mass spreads and
  // its points move apart — which is exactly when coverage would otherwise
  // fragment into separate beads.
  const fluidBlur = ramp(p, [
    [0.0, 0.0],
    [0.1, 0.0],
    [0.16, 1.0],
    [0.27, 2.5],
    [0.4, 4.0],
    [0.62, 4.0],
    [1.0, 3.5],
  ]);

  const normalStrength = ramp(p, [
    [0.0, 0.9],
    [0.27, 1.8],
    [0.4, 2.2],
    [1.0, 2.05],
  ]);

  // Pointer reaction only makes sense while the emblem still holds a shape to
  // disturb; once it is falling, gravity should own the motion.
  const pointerFalloff = ramp(p, [
    [0.0, 1.0],
    [0.24, 0.85],
    [0.42, 0.15],
    [0.62, 0.0],
    [1.0, 0.0],
  ]);

  return {
    support,
    stiffness,
    gravity,
    cohesion,
    targetDensity,
    maxSpeed: 7.4,
    floorY,
    floorStiffness: 130,
    floorDamping: 0.22,
    spread,
    gather,
    restFlow,
    flow,
    damping,
    xsph,
    pointer: pointerScratch.copy(input.pointer),
    pointerStrength: input.pointerStrength * pointerFalloff,
    radiusRest,
    radiusLoose,
    thresholdLo,
    thresholdHi,
    normalStrength,
    fluidBlur,
    thicknessScale: 1,
  };
}
