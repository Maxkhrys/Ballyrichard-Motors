'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { MercurySimulation } from './Simulation';
import { choreograph } from './choreography';
import { loadMercurySeed, type MercurySeed } from './seed';
import { advanceNarrative, narrative } from '@/lib/narrative';

export type Quality = 'high' | 'medium' | 'low';

/**
 * Points per side of the simulation texture. The high tier is chosen so the
 * resting emblem has roughly one point per screen pixel of artwork at a capped
 * device pixel ratio, which is what makes the logo read as itself rather than
 * as a reconstruction. Lower tiers seed from a correspondingly smaller resample,
 * so they stay clean — just softer.
 */
const SIM_SIZE: Record<Quality, number> = { high: 640, medium: 512, low: 384 };

/** Fraction of viewport width the wordmark spans. */
const FIT_WIDTH = { desktop: 0.82, narrow: 0.92 };

/**
 * Fixed physics step, and how many may run in one frame. The ceiling exists so
 * a slow frame cannot cascade into a longer frame; at four steps the simulation
 * can cover ~44ms per frame, which keeps it running at real speed down to about
 * 25fps before it starts to slow down rather than stutter.
 */
const FIXED_STEP = 1 / 90;
const MAX_STEPS = 4;

interface Props {
  quality: Quality;
  onReady?: () => void;
  onError?: (error: unknown) => void;
}

export default function MercuryScene({ quality, onReady, onError }: Props) {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);

  const [seed, setSeed] = useState<MercurySeed | null>(null);
  const simRef = useRef<MercurySimulation | null>(null);
  const accumulator = useRef(0);
  const clockTime = useRef(0);
  const pointerWorld = useRef(new THREE.Vector2(999, 999));

  // The camera lives in a ref and is only ever touched inside the frame loop.
  // Its frustum is reconfigured whenever the viewport changes, and neither a
  // memo nor state is the right home for a value that exists to be mutated.
  const cameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const appliedFraming = useRef('');

  // Callbacks are held in refs so that a parent re-render — which happens every
  // time the narrative crosses a stage boundary — cannot invalidate the effect
  // that owns the simulation. Depending on their identity would tear the
  // simulation down and reseed it mid-collapse, snapping the emblem back
  // together at exactly the moment it should be falling apart.
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
  }, [onReady, onError]);

  // --- seeding ------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    loadMercurySeed('/brm-mercury.png', { size: SIM_SIZE[quality] })
      .then((result) => {
        if (!cancelled) setSeed(result);
      })
      .catch((error) => {
        if (!cancelled) onErrorRef.current?.(error);
      });
    return () => {
      cancelled = true;
    };
  }, [quality]);

  // --- simulation lifecycle ------------------------------------------------
  useEffect(() => {
    if (!seed) return;
    let sim: MercurySimulation | null = null;
    try {
      sim = new MercurySimulation(gl, seed);
    } catch (error) {
      onErrorRef.current?.(error);
      return;
    }
    simRef.current = sim;
    if (process.env.NODE_ENV !== 'production') {
      (window as unknown as { __brm?: unknown }).__brm = {
        sim,
        gl,
        seed,
        /**
         * Runs the physics forward without waiting for real frames. Only used
         * by the capture scripts: software rendering delivers frames far too
         * slowly for the choreography to be judged in real time.
         */
        setProgress: (value: number) => {
          narrative.target = value;
          narrative.smoothed = value;
        },
        fastForward: (seconds: number) => {
          // Snap the eased progress to the scroll target so the state captured
          // is the one this scroll position settles at, not a point part-way
          // through the easing.
          narrative.smoothed = narrative.target;
          const steps = Math.round(seconds / FIXED_STEP);
          const tuning = choreograph({
            progress: narrative.smoothed,
            pointer: pointerWorld.current,
            pointerStrength: 0,
            pixelWorldSize: sim!.seed.pixelWorldSize,
          });
          for (let i = 0; i < steps; i++) {
            clockTime.current += FIXED_STEP;
            sim!.step(FIXED_STEP, clockTime.current, tuning);
          }
        },
      };
    }
    onReadyRef.current?.();
    return () => {
      sim?.dispose();
      simRef.current = null;
    };
  }, [seed, gl]);

  // --- camera framing ------------------------------------------------------
  const framing = useMemo(() => {
    const aspect = size.width / Math.max(1, size.height);
    const emblemWidth = 2 * (seed?.aspect ?? 2.42);
    const fit = aspect < 1 ? FIT_WIDTH.narrow : FIT_WIDTH.desktop;
    // World height the camera shows, chosen so the wordmark spans `fit` of the
    // viewport width. Never let it shrink below the point where the wordmark
    // would be clipped horizontally.
    const worldHeight = Math.max(emblemWidth / (aspect * fit), 2.6);
    // Keep the emblem clear of the fixed navigation while allowing it to own
    // the centre of the first screen. The earlier framing sat noticeably high.
    const centreY = aspect < 1 ? 0.0 : -0.14;
    return { aspect, worldHeight, centreY };
  }, [size.width, size.height, seed?.aspect]);

  // --- frame loop ----------------------------------------------------------
  useFrame((_state, delta) => {
    const sim = simRef.current;
    if (!sim) return;

    // Kept in the loop rather than an effect: the simulation is created
    // asynchronously once the artwork has loaded, so a size-keyed effect would
    // have already run and left the fluid target at its placeholder size.
    sim.setViewport(size.width, size.height, dpr);

    if (!cameraRef.current) {
      cameraRef.current = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
    }
    const camera = cameraRef.current;

    // Reframe only when the viewport actually changed.
    const framingKey = `${framing.aspect}|${framing.worldHeight}|${framing.centreY}`;
    if (appliedFraming.current !== framingKey) {
      appliedFraming.current = framingKey;
      const halfH = framing.worldHeight / 2;
      const halfW = halfH * framing.aspect;
      camera.left = -halfW;
      camera.right = halfW;
      camera.top = halfH;
      camera.bottom = -halfH;
      camera.position.set(0, framing.centreY, 5);
      camera.lookAt(0, framing.centreY, 0);
      camera.updateProjectionMatrix();
    }

    const dt = Math.min(delta, 1 / 20);
    advanceNarrative(dt);

    // The canvas only ever shows the hero narrative, so once the hero has left
    // the viewport there is nothing to draw and the simulation stops entirely.
    const paused = !narrative.visible || !narrative.inView || narrative.reducedMotion;

    // Always clear, so a paused frame leaves the canvas empty rather than
    // holding a stale image over the page.
    gl.setRenderTarget(null);
    gl.clear(true, true, true);
    if (paused) return;

    clockTime.current += dt;

    const { aspect, worldHeight, centreY } = framing;
    const halfH = worldHeight / 2;
    pointerWorld.current.set(
      narrative.pointerSmoothX * halfH * aspect,
      narrative.pointerSmoothY * halfH + centreY
    );

    const tuning = choreograph({
      progress: narrative.smoothed,
      pointer: pointerWorld.current,
      pointerStrength: narrative.pointerActive ? 0.9 : 0,
      pixelWorldSize: sim.seed.pixelWorldSize,
    });

    accumulator.current = Math.min(accumulator.current + dt, FIXED_STEP * MAX_STEPS);
    let steps = 0;
    while (accumulator.current >= FIXED_STEP && steps < MAX_STEPS) {
      sim.step(FIXED_STEP, clockTime.current, tuning);
      accumulator.current -= FIXED_STEP;
      steps++;
    }

    const pointScale = (size.height * dpr) / worldHeight;
    sim.draw(camera, pointScale, tuning);
  }, 1);

  return null;
}
