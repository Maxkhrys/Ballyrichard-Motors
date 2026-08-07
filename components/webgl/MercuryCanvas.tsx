'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import MercuryScene, { type Quality } from './mercury/MercuryScene';
import { narrative } from '@/lib/narrative';

/** Device pixel ratio ceilings. Beyond this the fluid pass stops paying off. */
const DPR_CAP = { desktop: 1.5, mobile: 1.25 };

function detectQuality(): Quality {
  if (typeof navigator === 'undefined') return 'medium';
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;

  if (memory <= 2 || cores <= 2) return 'low';
  if (coarse || memory <= 4 || cores <= 4) return 'medium';
  return 'high';
}

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    const ctx =
      canvas.getContext('webgl2') ??
      canvas.getContext('webgl') ??
      canvas.getContext('experimental-webgl');
    return Boolean(ctx);
  } catch {
    return false;
  }
}

interface Props {
  /** Called when the effect cannot run, so the host can keep the static logo. */
  onUnavailable?: () => void;
  onReady?: () => void;
}

export default function MercuryCanvas({ onUnavailable, onReady }: Props) {
  const [failed, setFailed] = useState(false);
  const notified = useRef(false);

  /*
    Capability is read once, lazily, during the first render rather than in an
    effect. This component is only ever mounted client-side (its import is
    dynamic with SSR disabled), so the browser APIs are already there — and
    detecting in an effect would render once with the wrong answer and then
    immediately render again.
  */
  const [capability] = useState(() => {
    if (!hasWebGL()) return { supported: false, quality: 'medium' as Quality };
    // ?q=low|medium|high forces a tier, for testing on machines whose real
    // capability is not the one being checked.
    const forced = new URLSearchParams(window.location.search).get('q');
    const quality: Quality =
      forced === 'low' || forced === 'medium' || forced === 'high' ? forced : detectQuality();
    return { supported: true, quality };
  });

  // Held in a ref for the same reason as in MercuryScene: this callback is
  // handed to the scene, and a changing identity would recreate the simulation.
  const onUnavailableRef = useRef(onUnavailable);
  useEffect(() => {
    onUnavailableRef.current = onUnavailable;
  }, [onUnavailable]);

  const fail = useCallback(() => {
    setFailed(true);
    if (!notified.current) {
      notified.current = true;
      onUnavailableRef.current?.();
    }
  }, []);

  // When WebGL is missing there is no local state to change — the component
  // already renders nothing — so this only tells the host, which keeps its
  // static emblem in place. Runtime failures still go through fail().
  useEffect(() => {
    if (!capability.supported && !notified.current) {
      notified.current = true;
      onUnavailableRef.current?.();
    }
  }, [capability.supported]);

  // Pointer. Fine pointers only — on touch the material stays under gravity's
  // control alone, per the brief, and we never register the listeners at all.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const fine = window.matchMedia('(pointer: fine)');
    if (!fine.matches) return;

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
      narrative.pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      narrative.pointerY = -((event.clientY / window.innerHeight) * 2 - 1);
      narrative.pointerActive = true;
    };
    const onLeave = () => {
      narrative.pointerActive = false;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  // Document visibility.
  useEffect(() => {
    const onVisibility = () => {
      narrative.visible = document.visibilityState === 'visible';
    };
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const dprCap = useMemo(() => {
    if (typeof window === 'undefined') return DPR_CAP.mobile;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    return coarse ? DPR_CAP.mobile : DPR_CAP.desktop;
  }, []);

  if (!capability.supported || failed) return null;

  return (
    <Canvas
      aria-hidden
      className="mercury-canvas"
      dpr={[1, dprCap]}
      gl={{
        antialias: false,
        alpha: true,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        const canvas = gl.domElement;
        // Belt and braces alongside the stylesheet: the canvas is decorative
        // and must never take pointer events or appear in the accessibility
        // tree, whatever the wrapper ends up doing.
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.pointerEvents = 'none';
        const onLost = (event: Event) => {
          event.preventDefault();
          fail();
        };
        canvas.addEventListener('webglcontextlost', onLost);
      }}
      frameloop="always"
    >
      <MercuryScene quality={capability.quality} onReady={onReady} onError={fail} />
    </Canvas>
  );
}
