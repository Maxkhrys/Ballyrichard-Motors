/**
 * Real Ballyrichard Motors stock, transcribed from the dealership's live
 * DoneDeal listings (donedeal.ie/dealer/ballyrichard-motors).
 *
 * Nothing in this file is invented. Every price, odometer reading, engine size
 * and note comes from a published listing. Fields the dealership does not
 * publish are left undefined rather than guessed, and the UI is built to render
 * a vehicle with any of them missing.
 *
 * `photo` is deliberately optional and currently unset: the dealership's own
 * photography has not been supplied for this build, and inventing or
 * substituting car imagery would misrepresent the stock. The featured layout
 * renders a typographic composition until real photographs are dropped in.
 */

export type Fuel = 'Diesel' | 'Petrol' | 'Diesel Hybrid';

export interface Vehicle {
  /** Stable slug used for anchors and keys. */
  id: string;
  year: number;
  make: string;
  model: string;
  /** Trim or variant exactly as listed, when the listing names one. */
  trim?: string;
  /** Asking price in euro. */
  price: number;
  /** Previous asking price, only where the listing shows a reduction. */
  wasPrice?: number;
  /** Odometer in kilometres, where published. */
  km?: number;
  fuel: Fuel;
  /** Engine capacity in litres, where published. */
  engine?: number;
  /** Short notes taken verbatim in substance from the listing. */
  notes?: string[];
  /** Indicative monthly finance figure as published on the listing. */
  financeFrom?: number;
  /** Dealership photography — supply real images here. */
  photo?: { src: string; alt: string };
}

export const VEHICLES: Vehicle[] = [
  {
    id: 'kia-sportage-2021',
    year: 2021,
    make: 'Kia',
    model: 'Sportage',
    trim: 'K3 1.6 MHEV',
    price: 22950,
    km: 117000,
    fuel: 'Diesel Hybrid',
    engine: 1.6,
  },
  {
    id: 'ford-focus-2021',
    year: 2021,
    make: 'Ford',
    model: 'Focus',
    trim: 'ST-Line 1.5 TDCi',
    price: 20950,
    km: 87000,
    fuel: 'Diesel',
    engine: 1.5,
  },
  {
    id: 'ford-kuga-2021',
    year: 2021,
    make: 'Ford',
    model: 'Kuga',
    trim: 'ST-Line X',
    price: 20950,
    km: 196000,
    fuel: 'Diesel',
    engine: 1.5,
    notes: ['Warranty included'],
    financeFrom: 427,
  },
  {
    id: 'hyundai-santa-fe-2019',
    year: 2019,
    make: 'Hyundai',
    model: 'Santa Fe',
    trim: 'Executive Plus 4WD',
    price: 19950,
    km: 190000,
    fuel: 'Diesel',
    engine: 2.2,
  },
  {
    id: 'vw-passat-2018-highline',
    year: 2018,
    make: 'Volkswagen',
    model: 'Passat',
    trim: 'Highline',
    price: 16950,
    km: 157000,
    fuel: 'Diesel',
    engine: 1.6,
    notes: ['New NCT'],
    financeFrom: 352,
  },
  {
    id: 'vw-transporter-2019-a',
    year: 2019,
    make: 'Volkswagen',
    model: 'Transporter',
    price: 15950,
    km: 207000,
    fuel: 'Diesel',
    engine: 2.0,
  },
  {
    id: 'vw-transporter-2019-b',
    year: 2019,
    make: 'Volkswagen',
    model: 'Transporter',
    price: 15950,
    km: 202000,
    fuel: 'Diesel',
    engine: 2.0,
  },
  {
    id: 'bmw-640d-2013',
    year: 2013,
    make: 'BMW',
    model: '640d',
    trim: 'M Sport',
    price: 14950,
    km: 170000,
    fuel: 'Diesel',
    engine: 3.0,
    notes: ['New NCT', 'Warranty included'],
    financeFrom: 310,
  },
  {
    id: 'bmw-4-series-2016',
    year: 2016,
    make: 'BMW',
    model: '4 Series',
    trim: 'M Sport Gran Coupé',
    price: 12450,
    km: 308993,
    fuel: 'Diesel',
    engine: 2.0,
  },
  {
    id: 'bmw-520d-2017',
    year: 2017,
    make: 'BMW',
    model: '520d',
    price: 12250,
    km: 298090,
    fuel: 'Diesel',
  },
  {
    id: 'vw-golf-2016-lounge',
    year: 2016,
    make: 'Volkswagen',
    model: 'Golf',
    trim: 'Lounge 1.6 TDI',
    price: 11950,
    km: 212000,
    fuel: 'Diesel',
    engine: 1.6,
  },
  {
    id: 'toyota-chr-2018',
    year: 2018,
    make: 'Toyota',
    model: 'C-HR',
    trim: '1.2',
    price: 10950,
    km: 271000,
    fuel: 'Petrol',
    engine: 1.2,
  },
  {
    id: 'vw-golf-2015-auto',
    year: 2015,
    make: 'Volkswagen',
    model: 'Golf',
    trim: '1.6 TDI Automatic',
    price: 9950,
    km: 245000,
    fuel: 'Diesel',
    engine: 1.6,
  },
  {
    id: 'audi-a6-2015',
    year: 2015,
    make: 'Audi',
    model: 'A6',
    trim: 'S tronic',
    price: 8950,
    km: 235000,
    fuel: 'Diesel',
    engine: 2.0,
  },
  {
    id: 'vw-golf-gti-2009',
    year: 2009,
    make: 'Volkswagen',
    model: 'Golf GTI',
    price: 7950,
    wasPrice: 8950,
    km: 218000,
    fuel: 'Petrol',
    engine: 2.0,
    notes: ['New NCT to 11-2026'],
    financeFrom: 167,
  },
  {
    id: 'vw-passat-2016',
    year: 2016,
    make: 'Volkswagen',
    model: 'Passat',
    trim: 'Comfortline',
    price: 7450,
    km: 294000,
    fuel: 'Diesel',
  },
  {
    id: 'kia-picanto-2015',
    year: 2015,
    make: 'Kia',
    model: 'Picanto',
    price: 7250,
    km: 71000,
    fuel: 'Petrol',
    engine: 1.0,
    notes: ['One owner', 'Warranty included'],
    financeFrom: 153,
  },
  {
    id: 'nissan-qashqai-2015',
    year: 2015,
    make: 'Nissan',
    model: 'Qashqai',
    trim: 'SVE',
    price: 6950,
    km: 245000,
    fuel: 'Diesel',
  },
  {
    id: 'subaru-forester-2006',
    year: 2006,
    make: 'Subaru',
    model: 'Forester',
    trim: 'XT 2.5 Turbo',
    price: 6950,
    km: 225000,
    fuel: 'Petrol',
    engine: 2.5,
  },
  {
    id: 'renault-captur-2014',
    year: 2014,
    make: 'Renault',
    model: 'Captur',
    price: 6450,
    km: 169000,
    fuel: 'Diesel',
    engine: 1.5,
  },
  {
    id: 'nissan-juke-2014',
    year: 2014,
    make: 'Nissan',
    model: 'Juke',
    trim: 'SVE 1.2',
    price: 5950,
    km: 191511,
    fuel: 'Petrol',
    engine: 1.2,
  },
  {
    id: 'seat-alhambra-2011',
    year: 2011,
    make: 'SEAT',
    model: 'Alhambra',
    trim: '2.0 TDI',
    price: 4950,
    km: 230000,
    fuel: 'Diesel',
    engine: 2.0,
  },
  {
    id: 'bmw-3-series-2010',
    year: 2010,
    make: 'BMW',
    model: '3 Series',
    trim: 'M Sport',
    price: 4950,
    km: 273588,
    fuel: 'Diesel',
    engine: 2.0,
  },
  {
    id: 'vw-jetta-2016',
    year: 2016,
    make: 'Volkswagen',
    model: 'Jetta',
    price: 4950,
    fuel: 'Diesel',
    engine: 2.0,
  },
  {
    id: 'mercedes-e-class-2010',
    year: 2010,
    make: 'Mercedes-Benz',
    model: 'E-Class',
    price: 4950,
    wasPrice: 5950,
    km: 220000,
    fuel: 'Diesel',
    engine: 2.1,
    notes: ['Warranty included', 'History checked'],
  },
  {
    id: 'kia-rio-2014',
    year: 2014,
    make: 'Kia',
    model: 'Rio',
    price: 4950,
    km: 253000,
    fuel: 'Diesel',
    engine: 1.1,
    notes: ['Warranty included', 'History checked'],
  },
  {
    id: 'renault-megane-2012',
    year: 2012,
    make: 'Renault',
    model: 'Mégane',
    trim: 'GT Line',
    price: 2950,
    km: 275000,
    fuel: 'Diesel',
  },
  {
    id: 'vw-golf-2013',
    year: 2013,
    make: 'Volkswagen',
    model: 'Golf',
    trim: '1.6 TDI',
    price: 2950,
    km: 402335,
    fuel: 'Diesel',
    engine: 1.6,
  },
];

/** The vehicles given the large editorial treatment, in running order. */
export const FEATURED_IDS = [
  'kia-sportage-2021',
  'bmw-640d-2013',
  'ford-focus-2021',
  'vw-golf-gti-2009',
  'hyundai-santa-fe-2019',
] as const;

export const FEATURED: Vehicle[] = FEATURED_IDS.map((id) => {
  const found = VEHICLES.find((v) => v.id === id);
  if (!found) throw new Error(`Featured vehicle "${id}" is not in stock`);
  return found;
});

export const vehicleName = (v: Vehicle) => `${v.make} ${v.model}`;

export const vehicleFullName = (v: Vehicle) =>
  [v.year, v.make, v.model, v.trim].filter(Boolean).join(' ');

const euro = new Intl.NumberFormat('en-IE', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

const decimal = new Intl.NumberFormat('en-IE');

export const formatPrice = (n: number) => euro.format(n);
export const formatKm = (n: number) => `${decimal.format(n)} km`;

/** Price bounds across live stock, used for the archive filter labels. */
export const PRICE_RANGE = {
  min: Math.min(...VEHICLES.map((v) => v.price)),
  max: Math.max(...VEHICLES.map((v) => v.price)),
};
