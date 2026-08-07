/**
 * Verified business facts only.
 *
 * Anything the dealership has not published is `null` here, and every consumer
 * is written to omit the block rather than fill it with a placeholder. No
 * invented address, phone number, opening hours, awards or reviews.
 */

export const BUSINESS = {
  name: 'Ballyrichard Motors',
  shortName: 'B.R.M.',
  town: 'Arklow',
  county: 'Co. Wicklow',
  country: 'Ireland',
  /** As stated on the dealership's DoneDeal profile. */
  viewing: 'Viewing by appointment',
  /** Independent dealer, per the DoneDeal profile. */
  dealerType: 'Independent dealer',
  instagram: 'https://www.instagram.com/ballyrichardmotors/',
  donedeal: 'https://www.donedeal.ie/dealer/ballyrichard-motors',

  /** Not published on the sources available for this build. */
  addressLine: null as string | null,
  eircode: null as string | null,
  phone: null as string | null,
  email: null as string | null,
  openingHours: null as { day: string; hours: string }[] | null,
} as const;

/**
 * Services the dealership demonstrably offers, evidenced by its own listings
 * (warranties, history checks, delivery and indicative finance figures all
 * appear on published ads). Deliberately worded so nothing is promised beyond
 * what the listings themselves state.
 */
export const SERVICES = [
  {
    title: 'Finance',
    body: 'Indicative monthly figures are published on many of our listings. Terms depend on the vehicle and your circumstances — ask us and we will talk you through what is available.',
  },
  {
    title: 'Warranty',
    body: 'A warranty is included with selected vehicles. The listing for each car states whether one applies.',
  },
  {
    title: 'History checked',
    body: 'Selected vehicles are advertised as history checked. Ask about the specific car you are interested in.',
  },
  {
    title: 'Delivery',
    body: 'Delivery is offered on selected vehicles. Availability and cost depend on distance.',
  },
] as const;

/**
 * `short` is used on narrow screens, where the full label set does not fit the
 * bar and wrapping it would push the emblem off the first viewport.
 */
export const NAV = [
  { label: 'Stock', short: 'Stock', href: '#stock' },
  { label: 'Sell Your Car', short: 'Sell', href: '#sell' },
  { label: 'Finance', short: 'Finance', href: '#finance' },
  { label: 'Visit', short: 'Visit', href: '#visit' },
  { label: 'Contact', short: 'Contact', href: '#contact' },
] as const;
