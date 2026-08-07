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

function MercuryFrame({ index }: { index: number }) {
  const gradient = `mercury-frame-gradient-${index}`;
  const turbulence = `mercury-frame-turbulence-${index}`;
  const start = 0.25 + index * 0.08;
  const end = 0.74 + index * 0.07;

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
      <rect
        className="mercury-frame__ghost"
        x="10"
        y="10"
        width="980"
        height="980"
        rx="18"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        className="mercury-frame__body"
        data-mercury-path
        data-start={start}
        data-end={end}
        x="10"
        y="10"
        width="980"
        height="980"
        rx="18"
        pathLength="1"
        stroke={`url(#${gradient})`}
        filter={`url(#${turbulence})`}
        vectorEffect="non-scaling-stroke"
      />
      <rect
        className="mercury-frame__shine"
        data-mercury-path
        data-start={start + 0.05}
        data-end={end + 0.03}
        x="10"
        y="10"
        width="980"
        height="980"
        rx="18"
        pathLength="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function MercuryFeed() {
  return (
    <svg
      className="mercury-feed"
      viewBox="0 0 1200 190"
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
        <filter id="mercury-feed-warp" x="-12%" y="-12%" width="124%" height="124%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.045"
            numOctaves="2"
            seed="12"
            result="flow"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="flow"
            scale="5"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <g
        fill="none"
        stroke="url(#mercury-feed-gradient)"
        strokeLinecap="round"
        filter="url(#mercury-feed-warp)"
      >
        <path
          className="mercury-feed__spine"
          data-mercury-path
          data-start="0"
          data-end="0.26"
          pathLength="1"
          d="M600 0 C 598 30, 615 47, 602 75"
        />
        <path
          className="mercury-feed__branch"
          data-mercury-path
          data-start="0.13"
          data-end="0.47"
          pathLength="1"
          d="M602 70 C 530 105, 320 113, 196 190"
        />
        <path
          className="mercury-feed__branch mercury-feed__branch--centre"
          data-mercury-path
          data-start="0.15"
          data-end="0.52"
          pathLength="1"
          d="M602 70 C 593 112, 607 142, 600 190"
        />
        <path
          className="mercury-feed__branch"
          data-mercury-path
          data-start="0.17"
          data-end="0.57"
          pathLength="1"
          d="M602 70 C 684 104, 888 116, 1004 190"
        />
      </g>
      <g className="mercury-feed__drops" fill="url(#mercury-feed-gradient)">
        <circle data-mercury-opacity data-start="0.35" data-end="0.55" cx="196" cy="186" r="7" />
        <circle data-mercury-opacity data-start="0.40" data-end="0.60" cx="600" cy="185" r="8" />
        <circle data-mercury-opacity data-start="0.45" data-end="0.65" cx="1004" cy="186" r="7" />
      </g>
    </svg>
  );
}

function FeaturedAudiFormation() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const paths = Array.from(root.querySelectorAll<SVGGeometryElement>('[data-mercury-path]'));
    const opacityNodes = Array.from(root.querySelectorAll<SVGElement>('[data-mercury-opacity]'));
    let frame = 0;

    const localProgress = (progress: number, node: SVGElement) => {
      const start = Number(node.dataset.start ?? 0);
      const end = Number(node.dataset.end ?? 1);
      return Math.min(1, Math.max(0, (progress - start) / Math.max(0.001, end - start)));
    };

    const measure = () => {
      frame = 0;
      const rect = root.getBoundingClientRect();
      const startLine = window.innerHeight * 0.92;
      const finishLine = window.innerHeight * 0.24;
      const raw = motionQuery.matches
        ? 1
        : Math.min(1, Math.max(0, (startLine - rect.top) / (startLine - finishLine)));
      const progress = raw * raw * (3 - 2 * raw);

      paths.forEach((path) => {
        const local = localProgress(progress, path);
        path.style.strokeDashoffset = String(1 - local);
      });
      opacityNodes.forEach((node) => {
        node.style.opacity = String(localProgress(progress, node));
      });
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motionQuery.addEventListener('change', schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      motionQuery.removeEventListener('change', schedule);
    };
  }, []);

  return (
    <div ref={rootRef} className="featured-formation">
      <MercuryFeed />
      <div className="featured-grid">
        {FEATURED_AUDI.map((vehicle, index) => (
          <article key={vehicle.id} className="mercury-card">
            <MercuryFrame index={index} />
            <div className="mercury-card__media">
              <Image
                className="mercury-card__image"
                src={vehicle.image}
                alt={vehicle.alt}
                fill
                sizes="(max-width: 44rem) 92vw, (max-width: 70rem) 46vw, 31vw"
                priority={index === 0}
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
        ))}
      </div>
    </div>
  );
}

export default function Stock() {
  const headingId = useId();

  return (
    <section id="stock" className="stock" aria-labelledby={headingId}>
      <div className="shell">
        <header className="stock__head">
          <h2 id={headingId} className="section-title">
            Featured metal
          </h2>
          <p className="stock__count">
            3 featured Audis · {VEHICLES.length} current listings
          </p>
        </header>

        <FeaturedAudiFormation />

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
