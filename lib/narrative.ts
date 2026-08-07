'use client';

/**
 * The bridge between native scrolling and the simulation.
 *
 * Deliberately a plain module-level object rather than React state: the
 * simulation reads it every frame, and pushing sixty state updates a second
 * through React would cost far more than the physics does. Components that
 * genuinely need to re-render subscribe instead, and only for coarse changes.
 */

export interface NarrativeState {
  /** Raw scroll progress through the hero, 0 to 1. */
  target: number;
  /** Eased progress actually fed to the simulation. */
  smoothed: number;
  /** Pointer in normalised device coordinates, -1 to 1. */
  pointerX: number;
  pointerY: number;
  /** Spring-smoothed pointer, so the metal never snaps to the cursor. */
  pointerSmoothX: number;
  pointerSmoothY: number;
  pointerVelX: number;
  pointerVelY: number;
  /** Whether a fine pointer is present and has moved. */
  pointerActive: boolean;
  /** Hero is intersecting the viewport. */
  inView: boolean;
  /** Document is visible. */
  visible: boolean;
  /** User asked for reduced motion. */
  reducedMotion: boolean;
}

export const narrative: NarrativeState = {
  target: 0,
  smoothed: 0,
  pointerX: 0,
  pointerY: 0,
  pointerSmoothX: 0,
  pointerSmoothY: 0,
  pointerVelX: 0,
  pointerVelY: 0,
  pointerActive: false,
  inView: true,
  visible: true,
  reducedMotion: false,
};

const listeners = new Set<(stage: number) => void>();
let lastStage = -1;

/** Coarse stage index, published so DOM can react without per-frame renders. */
export const STAGE_BOUNDS = [0, 0.12, 0.24, 0.42, 0.62, 0.82, 1.0001] as const;

export function stageFor(progress: number) {
  for (let i = STAGE_BOUNDS.length - 1; i >= 0; i--) {
    if (progress >= STAGE_BOUNDS[i]) return i;
  }
  return 0;
}

export function subscribeStage(fn: (stage: number) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function publishStage(progress: number) {
  const stage = stageFor(progress);
  if (stage !== lastStage) {
    lastStage = stage;
    listeners.forEach((fn) => fn(stage));
  }
}

/**
 * Advances the eased progress and pointer spring. Called once per frame from
 * the render loop so easing stays tied to real elapsed time.
 */
export function advanceNarrative(dt: number) {
  const s = narrative;

  // Critically damped approach to the scroll target. Fast enough to feel
  // directly connected to the wheel, slow enough to strip out scroll jitter.
  const k = 1 - Math.exp(-dt * 11);
  s.smoothed += (s.target - s.smoothed) * k;
  if (Math.abs(s.target - s.smoothed) < 1e-5) s.smoothed = s.target;

  // Pointer spring. Heavier than the scroll easing — the material should lag
  // the cursor noticeably, the way something dense would.
  const stiffness = 90;
  const damping = 16;
  const ax = (s.pointerX - s.pointerSmoothX) * stiffness - s.pointerVelX * damping;
  const ay = (s.pointerY - s.pointerSmoothY) * stiffness - s.pointerVelY * damping;
  s.pointerVelX += ax * dt;
  s.pointerVelY += ay * dt;
  s.pointerSmoothX += s.pointerVelX * dt;
  s.pointerSmoothY += s.pointerVelY * dt;

  publishStage(s.smoothed);
}

export function setNarrativeProgress(value: number) {
  narrative.target = Math.min(1, Math.max(0, value));
}
