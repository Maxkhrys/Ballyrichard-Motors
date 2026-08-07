'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { narrative, setNarrativeProgress, subscribeStage } from '@/lib/narrative';
import { BUSINESS } from '@/lib/business';

const MercuryCanvas = dynamic(() => import('./webgl/MercuryCanvas'), { ssr: false });

export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const [webglReady, setWebglReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [stage, setStage] = useState(0);

  // Reduced motion. The emblem stays whole and the page scrolls normally.
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReduced(query.matches);
      narrative.reducedMotion = query.matches;
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, []);

  // Native scroll into normalised progress. Reads happen inside rAF so we never
  // force layout during the scroll event itself.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    let frame = 0;
    const measure = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      const travel = rect.height - window.innerHeight;
      if (travel <= 0) {
        setNarrativeProgress(0);
        return;
      }
      setNarrativeProgress(-rect.top / travel);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);

    const observer = new IntersectionObserver(
      ([entry]) => {
        narrative.inView = entry.isIntersecting;
      },
      { rootMargin: '10% 0px' }
    );
    observer.observe(section);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeStage(setStage);
    return () => {
      unsubscribe();
    };
  }, []);

  const showStatic = reduced || webglFailed || !webglReady;

  return (
    <section ref={sectionRef} className="hero" aria-labelledby="hero-title">
      <div className="hero__stage">
        {/*
          The static emblem is present from the first paint and simply stays put
          if the effect never starts. Nothing here waits on WebGL, so there is no
          loader and never an empty screen.
        */}
        <Image
          src="/brm-mercury.webp"
          alt={`${BUSINESS.name} — B.R.M.`}
          className={`hero__emblem${showStatic ? '' : ' hero__emblem--handed-over'}`}
          width={1200}
          height={483}
          priority
          sizes="(max-width: 48rem) 92vw, 82vw"
        />
        {!reduced && (
          <MercuryCanvas
            onReady={() => setWebglReady(true)}
            onUnavailable={() => setWebglFailed(true)}
          />
        )}

        {/*
          The edge copy lives inside the sticky stage, not in a sibling of it.
          A separate zero-height sticky element pins to the foot of the 300vh
          hero once it has been scrolled through, which puts this text a full
          viewport lower — on top of the stock section.
        */}
        <div className="hero__frame">
          <h1 id="hero-title" className="hero__mark">
            {BUSINESS.name}
          </h1>
          <p className="hero__place">
            {BUSINESS.town}
            <span className="hero__rule" aria-hidden />
            {BUSINESS.county}
          </p>
          <p className="hero__selected">Selected vehicles</p>
          <p className={`hero__scroll${stage > 0 ? ' hero__scroll--gone' : ''}`}>
            <span>Scroll</span>
            <span className="hero__scroll-line" aria-hidden />
          </p>
        </div>
      </div>
    </section>
  );
}
