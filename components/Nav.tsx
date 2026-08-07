import { BUSINESS, NAV } from '@/lib/business';

export default function Nav() {
  return (
    <nav className="nav" aria-label="Primary">
      <a className="nav__mark" href="#main" aria-label={`${BUSINESS.name}, home`}>
        <b>B</b>
        <i aria-hidden />
        <b>R</b>
        <i aria-hidden />
        <b>M</b>
      </a>
      <ul className="nav__links">
        {NAV.map((item) => (
          <li key={item.href}>
            {/*
              The accessible name comes from aria-label so it stays the full
              wording at every width. The two spans are presentational only —
              CSS shows whichever fits, and a `display: none` label would
              otherwise take the link's name away with it on narrow screens.
            */}
            <a className="nav__link" href={item.href} aria-label={item.label}>
              <span className="nav__label nav__label--long" aria-hidden>
                {item.label}
              </span>
              <span className="nav__label nav__label--short" aria-hidden>
                {item.short}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
