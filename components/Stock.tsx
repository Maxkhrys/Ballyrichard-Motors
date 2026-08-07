'use client';

import Image from 'next/image';
import { useEffect, useId, useRef } from 'react';
import { VEHICLES, formatKm, formatPrice } from '@/lib/stock';
import { BUSINESS } from '@/lib/business';

const FEATURED_AUDI = [
  {
    id: 'audi-r8',
    year: '2022',
    model: 'R8',
    trim: 'V10 Performance quattro',
    image: '/cars/audi-r8.webp',
    alt: 'Concept dealer photograph of a grey Audi R8 V10 Performance',
  },
  {
    id: 'audi-rs6',
    year: '2022',
    model: 'RS6 Avant',
    trim: 'quattro · RS specification',
    image: '/cars/audi-rs6.webp',
    alt: 'Concept dealer photograph of a black Audi RS6 Avant',
  },
  {
    id: 'audi-rs3',
    year: '2023',
    model: 'RS3 Sportback',
    trim: 'quattro · Black optic',
    image: '/cars/audi-rs3.webp',
    alt: 'Concept dealer photograph of a grey Audi RS3 Sportback',
  },
] as const;

const FEATURED_TIMING = [
  { borderStart: 0.44, borderEnd: 0.76, imageStart: 0.76, imageEnd: 0.88 },
  { borderStart: 0.16, borderEnd: 0.42, imageStart: 0.42, imageEnd: 0.54 },
  { borderStart: 0.44, borderEnd: 0.76, imageStart: 0.76, imageEnd: 0.88 },
] as const;

function MercuryFrame({ index, start, end }: { index: number; start: number; end: number }) {
  const gradient = `mercury-frame-gradient-${index}`;
  const turbulence = `mercury-frame-turbulence-${index}`;
  const framePath =
    index === 0
      ? 'M990 10 H26 Q10 10 10 26 V974 Q10 990 26 990 H974 Q990 990 990 974 V26 Q990 10 974 10'
      : index === 2
        ? 'M10 10 H974 Q990 10 990 26 V974 Q990 990 974 990 H26 Q10 990 10 974 V26 Q10 10 26 10'
        : 'M500 10 H974 Q990 10 990 26 V974 Q990 990 974 990 H26 Q10 990 10 974 V26 Q10 10 26 10 H500';

  return (
    <svg
      className="mercury-frame"
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#17191c" />
          <stop offset="15%" stopColor="#f8fafb" />
          <stop offset="28%" stopColor="#555c63" />
          <stop offset="48%" stopColor="#d8dde1" />
          <stop offset="67%" stopColor="#2a2e32" />
          <stop offset="84%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#7b050f" />
        </linearGradient>
        <filter id={turbulence} x="-12%" y="-12%" width="124%" height="124%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.008 0.026"
            numOctaves="2"
            seed={index + 7}
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="7"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <path
        className="mercury-frame__ghost"
        d={framePath}
        vectorEffect="non-scaling-stroke"
      />
      <path
        className="mercury-frame__body"
        data-mercury-path
        data-start={start}
        data-end={end}
        d={framePath}
        pathLength="1"
        stroke={`url(#${gradient})`}
        filter={`url(#${turbulence})`}
        vectorEffect="non-scaling-stroke"
      />
      <path
        className="mercury-frame__shine"
        data-mercury-path
        data-start={start + 0.025}
        data-end={end + 0.02}
        d={framePath}
        pathLength="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function MercuryHandoff() {
  return (
    <svg
      className="mercury-handoff"
      viewBox="0 0 1200 1000"
      preserveAspectRatio="none"
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id="mercury-feed-gradient" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1a1c1f" />
          <stop offset="22%" stopColor="#b8bec4" />
          <stop offset="42%" stopColor="#ffffff" />
          <stop offset="58%" stopColor="#5d646b" />
          <stop offset="82%" stopColor="#e9ecef" />
          <stop offset="100%" stopColor="#551018" />
        </linearGradient>
        <filter id="mercury-feed-warp" x="-15%" y="-4%" width="130%" height="108%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.018 0.006"
            numOctaves="3"
            seed="12"
            result="flow"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="flow"
            scale="12"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <g
        data-mercury-fade
        data-start="0.78"
        data-end="0.96"
        fill="none"
        stroke="url(#mercury-feed-gradient)"
        strokeLinecap="round"
        filter="url(#mercury-feed-warp)"
      >
        <path
          className="mercury-handoff__body"
          data-mercury-path
          data-start="0"
          data-end="0.18"
          pathLength="1"
          d="M600 -30 C 576 132, 623 246, 596 392 C 578 515, 619 646, 602 770 C 594 862, 608 928, 600 1000"
        />
        <path
          className="mercury-handoff__shine"
          data-mercury-path
          data-start="0.015"
          data-end="0.2"
          pathLength="1"
          d="M600 -30 C 576 132, 623 246, 596 392 C 578 515, 619 646, 602 770 C 594 862, 608 928, 600 1000"
        />
      </g>
    </svg>
  );
}

function MercuryBridges() {
  return (
    <svg className="mercury-bridges" viewBox="0 0 1200 24" preserveAspectRatio="none" aria-hidden focusable="false">
      <defs>
        <linearGradient id="mercury-bridge-gradient" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#555c63" />
          <stop offset="34%" stopColor="#f8fafb" />
          <stop offset="62%" stopColor="#858c92" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      <g
        data-mercury-fade
        data-start="0.8"
        data-end="0.96"
        fill="none"
        stroke="url(#mercury-bridge-gradient)"
        strokeLinecap="round"
      >
        <path data-mercury-path data-start="0.39" data-end="0.46" pathLength="1" d="M409 12 C400 5 392 19 383 12" />
        <path data-mercury-path data-start="0.39" data-end="0.46" pathLength="1" d="M791 12 C800 19 809 5 818 12" />
      </g>
    </svg>
  );
}

function FeaturedAudiFormation({ headingId }: { headingId: string }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const compactQuery = window.matchMedia('(max-width: 48rem)');
    const paths = Array.from(root.querySelectorAll<SVGGeometryElement>('[data-mercury-path]'));
    const fadeNodes = Array.from(root.querySelectorAll<SVGElement>('[data-mercury-fade]'));
    const mediaNodes = Array.from(root.querySelectorAll<HTMLElement>('[data-image-start]')).map((media) => ({
      media,
      image: media.querySelector<HTMLElement>('.mercury-card__image'),
      start: Number(media.dataset.imageStart ?? 0.8),
      end: Number(media.dataset.imageEnd ?? 0.92),
    }));
    let frame = 0;
    let active = true;

    const localProgress = (progress: number, node: SVGElement) => {
      const start = Number(node.dataset.start ?? 0);
      const end = Number(node.dataset.end ?? 1);
      return Math.min(1, Math.max(0, (progress - start) / Math.max(0.001, end - start)));
    };

    const measure = () => {
      frame = 0;
      const rect = root.getBoundingClientRect();
      const travel = Math.max(1, rect.height - window.innerHeight);
      const progress = motionQuery.matches || compactQuery.matches
        ? 1
        : Math.min(1, Math.max(0, -rect.top / travel));

      paths.forEach((path) => {
        const local = localProgress(progress, path);
        path.style.strokeDashoffset = String(1 - local);
        path.style.opacity = String(Math.min(1, local * 6));
      });
      fadeNodes.forEach((node) => {
        node.style.opacity = String(1 - localProgress(progress, node));
      });
      mediaNodes.forEach(({ media, image, start, end }) => {
        const raw = Math.min(1, Math.max(0, (progress - start) / Math.max(0.001, end - start)));
        const reveal = raw * raw * (3 - 2 * raw);
        media.style.opacity = String(reveal);
        if (image) image.style.transform = `scale(${1.025 - reveal * 0.025})`;
      });
    };

    const schedule = () => {
      if (active && !frame) frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motionQuery.addEventListener('change', schedule);
    compactQuery.addEventListener('change', schedule);
    const observer = new IntersectionObserver(
      ([entry]) => {
        active = entry.isIntersecting;
        if (active) schedule();
      },
      { rootMargin: '10% 0px' }
    );
    observer.observe(root);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      motionQuery.removeEventListener('change', schedule);
      compactQuery.removeEventListener('change', schedule);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={rootRef} className="featured-formation">
      <div className="featured-formation__stage">
        <div className="shell featured-formation__shell">
          <header className="stock__head">
            <h2 id={headingId} className="section-title">
              Featured metal
            </h2>
            <p className="stock__count">
              3 featured Audis · {VEHICLES.length} current listings
            </p>
          </header>

          <div className="featured-formation__canvas">
            <MercuryHandoff />
            <div className="featured-grid-wrap">
              <MercuryBridges />
              <div className="featured-grid">
                {FEATURED_AUDI.map((vehicle, index) => {
                  const timing = FEATURED_TIMING[index];
                  return (
                    <article key={vehicle.id} className="mercury-card">
                      <MercuryFrame index={index} start={timing.borderStart} end={timing.borderEnd} />
                      <div
                        className="mercury-card__media"
                        data-image-start={timing.imageStart}
                        data-image-end={timing.imageEnd}
                      >
                        <Image
                          className="mercury-card__image"
                          src={vehicle.image}
                          alt={vehicle.alt}
                          fill
                          sizes="(max-width: 48rem) 92vw, 31vw"
                          priority={index === 1}
                        />
                        <span className="mercury-card__number" aria-hidden>
                          0{index + 1}
                        </span>
                      </div>
                      <div className="mercury-card__body">
                        <p className="mercury-card__year">{vehicle.year} · Featured Audi</p>
                        <h3 className="mercury-card__name">
                          <span>Audi</span> {vehicle.model}
                        </h3>
                        <div className="mercury-card__foot">
                          <p>{vehicle.trim}</p>
                          <a href="#contact" aria-label={`Enquire about the Audi ${vehicle.model}`}>
                            Enquire <span aria-hidden>↗</span>
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Stock() {
  const headingId = useId();

  return (
    <section id="stock" className="stock" aria-labelledby={headingId}>
      <FeaturedAudiFormation headingId={headingId} />
      <div className="shell stock__archive">
        <div className="archive__head">
          <h3 className="archive__title">Full stock</h3>
          <p>{BUSINESS.viewing}</p>
        </div>
        <ul className="archive">
          {VEHICLES.map((vehicle, index) => (
            <li key={vehicle.id} className="card">
              <a
                className="card__link"
                href="#contact"
                aria-label={`Enquire about ${vehicle.year} ${vehicle.make} ${vehicle.model}`}
              >
                <span className="card__index" aria-hidden>
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <p className="card__name">
                    <span className="card__year">{vehicle.year}</span> {vehicle.make} {vehicle.model}
                  </p>
                  <p className="card__trim">{vehicle.trim ?? '\u00a0'}</p>
                </div>
                <p className="card__price">{formatPrice(vehicle.price)}</p>
                <p className="card__meta">
                  {[
                    vehicle.km !== undefined ? formatKm(vehicle.km) : null,
                    vehicle.fuel,
                    vehicle.engine ? `${vehicle.engine.toFixed(1)}L` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <span className="card__action" aria-hidden>
                  View <b>↗</b>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <p className="archive__note">
          Live stock is listed on{' '}
          <a className="link" href={BUSINESS.donedeal} target="_blank" rel="noreferrer noopener">
            DoneDeal
          </a>
          . Confirm availability before travelling.
        </p>
      </div>
    </section>
  );
}
