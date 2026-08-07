import { BUSINESS, SERVICES } from '@/lib/business';

/**
 * The business sections.
 *
 * Every claim here is either something the dealership publishes on its own
 * listings or a plain statement of fact. Where a detail has not been supplied —
 * address, phone, opening hours — the block is omitted rather than filled in,
 * and `lib/business.ts` is the single place to add it.
 */

export function Sell() {
  return (
    <section id="sell" className="band" aria-labelledby="sell-title">
      <div className="shell band__inner">
        <p className="label">Sell your car</p>
        <h2 id="sell-title" className="section-title">
          We buy as well as sell
        </h2>
        <p className="prose">
          If you are moving your car on, bring it to us. Tell us what you have — make, model, year,
          mileage and its history — and we will come back to you with a straight answer. There is no
          obligation and no charge for a valuation.
        </p>
        <a className="button" href="#contact">
          Tell us about your car
        </a>
      </div>
    </section>
  );
}

export function Finance() {
  return (
    <section id="finance" className="band band--split" aria-labelledby="finance-title">
      <div className="shell band__inner">
        <p className="label">Finance &amp; cover</p>
        <h2 id="finance-title" className="section-title">
          What comes with the car
        </h2>
        <ul className="services">
          {SERVICES.map((service) => (
            <li key={service.title} className="service">
              <h3 className="service__title">{service.title}</h3>
              <p className="service__body">{service.body}</p>
            </li>
          ))}
        </ul>
        <p className="fineprint">
          Monthly figures shown on individual vehicles are the indicative amounts published with
          those listings. They are not an offer of finance, and the terms available to you depend on
          the vehicle and your circumstances.
        </p>
      </div>
    </section>
  );
}

export function Visit() {
  const { addressLine, eircode, openingHours } = BUSINESS;
  return (
    <section id="visit" className="band" aria-labelledby="visit-title">
      <div className="shell band__inner">
        <p className="label">Visit</p>
        <h2 id="visit-title" className="section-title">
          {BUSINESS.town}, {BUSINESS.county}
        </h2>
        <p className="prose">
          {BUSINESS.name} is an independent dealership in {BUSINESS.town}. {BUSINESS.viewing} — get in
          touch and we will arrange a time that suits you.
        </p>

        {(addressLine || eircode) && (
          <address className="address">
            {addressLine}
            {eircode && <span className="address__eircode">{eircode}</span>}
          </address>
        )}

        {openingHours ? (
          <dl className="hours">
            {openingHours.map((entry) => (
              <div key={entry.day} className="hours__row">
                <dt>{entry.day}</dt>
                <dd>{entry.hours}</dd>
              </div>
            ))}
          </dl>
        ) : (
          /*
            No fixed opening hours are published, so rather than inventing a
            timetable this explains how viewing actually works.
          */
          <ol className="steps">
            <li className="step">
              <span className="step__index" aria-hidden>
                01
              </span>
              <p className="step__body">
                Find the car in our stock, or on our{' '}
                <a className="link" href={BUSINESS.donedeal} target="_blank" rel="noreferrer noopener">
                  DoneDeal listings
                </a>
                .
              </p>
            </li>
            <li className="step">
              <span className="step__index" aria-hidden>
                02
              </span>
              <p className="step__body">
                Message us with the vehicle and a time that suits, and we will confirm where and when
                to come.
              </p>
            </li>
            <li className="step">
              <span className="step__index" aria-hidden>
                03
              </span>
              <p className="step__body">
                See it, drive it, ask whatever you want about its history before you decide.
              </p>
            </li>
          </ol>
        )}
      </div>
    </section>
  );
}

export function Contact() {
  const { phone, email, instagram, donedeal } = BUSINESS;
  return (
    <section id="contact" className="band band--contact" aria-labelledby="contact-title">
      <div className="shell band__inner">
        <p className="label">Contact</p>
        <h2 id="contact-title" className="section-title">
          Get in touch
        </h2>

        <ul className="contact">
          {phone && (
            <li>
              <a className="contact__link" href={`tel:${phone.replace(/\s+/g, '')}`}>
                <span className="label">Phone</span>
                <span className="contact__value">{phone}</span>
              </a>
            </li>
          )}
          {email && (
            <li>
              <a className="contact__link" href={`mailto:${email}`}>
                <span className="label">Email</span>
                <span className="contact__value">{email}</span>
              </a>
            </li>
          )}
          <li>
            <a
              className="contact__link"
              href={donedeal}
              target="_blank"
              rel="noreferrer noopener"
            >
              <span className="label">Stock</span>
              <span className="contact__value">DoneDeal listings</span>
            </a>
          </li>
          <li>
            <a
              className="contact__link"
              href={instagram}
              target="_blank"
              rel="noreferrer noopener"
            >
              <span className="label">Instagram</span>
              <span className="contact__value">@ballyrichardmotors</span>
            </a>
          </li>
        </ul>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="shell footer__inner">
        <p className="footer__mark">
          <b>B.R.M.</b>
          <span>{BUSINESS.name}</span>
        </p>
        <p className="footer__place">
          {BUSINESS.town}, {BUSINESS.county}, {BUSINESS.country}
        </p>
        <p className="footer__note">{BUSINESS.dealerType} · {BUSINESS.viewing}</p>
      </div>
    </footer>
  );
}
