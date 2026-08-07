'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  FEATURED,
  VEHICLES,
  formatKm,
  formatPrice,
  vehicleFullName,
  type Vehicle,
} from '@/lib/stock';
import { BUSINESS } from '@/lib/business';
import MercuryTrail from './MercuryTrail';

/** Spec rows, built only from fields this particular listing actually has. */
function specs(v: Vehicle) {
  const rows: { label: string; value: string }[] = [{ label: 'Year', value: String(v.year) }];
  if (v.km !== undefined) rows.push({ label: 'Odometer', value: formatKm(v.km) });
  rows.push({ label: 'Fuel', value: v.fuel });
  if (v.engine !== undefined) rows.push({ label: 'Engine', value: `${v.engine.toFixed(1)}L` });
  if (v.trim) rows.push({ label: 'Trim', value: v.trim });
  return rows;
}

function Feature({ vehicle, direction }: { vehicle: Vehicle; direction: number }) {
  const reduced = useReducedMotion();
  const shift = reduced ? 0 : direction * 48;

  return (
    <motion.article
      key={vehicle.id}
      className="feature"
      initial={{ opacity: 0, x: shift }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -shift }}
      transition={{ duration: reduced ? 0 : 0.55, ease: [0.22, 0.61, 0.36, 1] }}
    >
      <div className="feature__plate">
        {vehicle.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="feature__photo"
            src={vehicle.photo.src}
            alt={vehicle.photo.alt}
            loading="lazy"
            decoding="async"
          />
        ) : (
          /*
            No dealership photography has been supplied for this build. Rather
            than substitute a stock or generated car — which would misrepresent
            what is actually on the forecourt — the plate carries the vehicle's
            own numbers. Setting `photo` on the listing swaps this out.
          */
          <div className="feature__plateless" aria-hidden>
            <span className="feature__year">{vehicle.year}</span>
            <span className="feature__marque">{vehicle.make}</span>
          </div>
        )}
        <span className="feature__pool" aria-hidden />
      </div>

      <div className="feature__body">
        <p className="label feature__eyebrow">
          {vehicle.year} · {vehicle.fuel}
        </p>
        <h3 className="feature__name">
          {/* The two lines are separate blocks visually but must read as one
              name — without the space they announce as "KiaSportage". */}
          <span className="feature__make">{vehicle.make}</span>{' '}
          <span className="feature__model">{vehicle.model}</span>
        </h3>
        {vehicle.trim && <p className="feature__trim">{vehicle.trim}</p>}

        <p className="feature__price">
          {formatPrice(vehicle.price)}
          {vehicle.wasPrice !== undefined && (
            <span className="feature__was">
              was <s>{formatPrice(vehicle.wasPrice)}</s>
            </span>
          )}
        </p>

        <dl className="feature__specs">
          {specs(vehicle).map((row) => (
            <div key={row.label} className="feature__spec">
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>

        {vehicle.notes && vehicle.notes.length > 0 && (
          <ul className="feature__notes">
            {vehicle.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}

        {vehicle.financeFrom !== undefined && (
          <p className="feature__finance">
            Finance from{' '}
            <strong>
              {formatPrice(vehicle.financeFrom)}
              <span aria-hidden>/mo</span>
              <span className="visually-hidden"> per month</span>
            </strong>{' '}
            as advertised. Terms depend on the vehicle and your circumstances.
          </p>
        )}

        <a className="button" href="#contact">
          Enquire about this {vehicle.make}
        </a>
      </div>
    </motion.article>
  );
}

export default function Stock() {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const liveRef = useRef<HTMLParagraphElement>(null);
  const headingId = useId();

  const go = useCallback((delta: number) => {
    setDirection(delta);
    setIndex((current) => (current + delta + FEATURED.length) % FEATURED.length);
  }, []);

  // Left/right arrows move through the featured run when it has focus.
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      go(-1);
    }
  };

  const current = FEATURED[index];

  useEffect(() => {
    if (liveRef.current) liveRef.current.textContent = vehicleFullName(current);
  }, [current]);

  return (
    <section id="stock" className="stock" aria-labelledby={headingId}>
      {/*
        The trail belongs to this section rather than to the whole page. Running
        it the full height put liquid behind paragraphs and small print, where
        even at low opacity it eats the contrast the copy depends on. Here it
        threads the gap between the featured composition and its details, and
        continues down between the archive cards — which is what it is for.
      */}
      <MercuryTrail />
      <div className="shell">
        <header className="stock__head">
          <h2 id={headingId} className="section-title">
            Selected stock
          </h2>
          <p className="stock__count">
            {VEHICLES.length} vehicles · {BUSINESS.viewing.toLowerCase()}
          </p>
        </header>
      </div>

      <div
        className="stock__feature-area shell"
        onKeyDown={onKeyDown}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label="Featured vehicles"
      >
        <AnimatePresence mode="wait" initial={false}>
          <Feature key={current.id} vehicle={current} direction={direction} />
        </AnimatePresence>

        <div className="stock__controls">
          <button type="button" className="stepper" onClick={() => go(-1)} aria-label="Previous vehicle">
            <span aria-hidden>←</span>
          </button>
          <p className="stock__position" aria-hidden>
            <span>{String(index + 1).padStart(2, '0')}</span>
            <span className="stock__slash">/</span>
            <span>{String(FEATURED.length).padStart(2, '0')}</span>
          </p>
          <button type="button" className="stepper" onClick={() => go(1)} aria-label="Next vehicle">
            <span aria-hidden>→</span>
          </button>
        </div>
        <p ref={liveRef} className="visually-hidden" aria-live="polite" />
      </div>

      <div className="shell">
        <h3 className="archive__title label">Full stock</h3>
        <ul className="archive">
          {VEHICLES.map((v) => (
            <li key={v.id} className="card">
              <p className="card__name">
                <span className="card__year">{v.year}</span> {v.make} {v.model}
              </p>
              {v.trim && <p className="card__trim">{v.trim}</p>}
              <p className="card__price">{formatPrice(v.price)}</p>
              <p className="card__meta">
                {[v.km !== undefined ? formatKm(v.km) : null, v.fuel, v.engine ? `${v.engine.toFixed(1)}L` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </li>
          ))}
        </ul>
        <p className="archive__note">
          Stock as listed on{' '}
          <a className="link" href={BUSINESS.donedeal} target="_blank" rel="noreferrer noopener">
            DoneDeal
          </a>
          . Availability changes — please confirm before travelling.
        </p>
      </div>
    </section>
  );
}
