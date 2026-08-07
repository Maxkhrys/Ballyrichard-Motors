import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import { BUSINESS } from '@/lib/business';
import './globals.css';

/**
 * Archivo: a grotesque with squared-off counters and strong tabular figures.
 * Mechanical rather than fashionable, and its width axis gives the condensed
 * cut the vehicle names want without pulling in a second family.
 *
 * Provisional — swap for a licensed DIN-lineage face when the foundry question
 * is settled.
 */
const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  display: 'swap',
  variable: '--font-archivo',
});

export const metadata: Metadata = {
  title: `${BUSINESS.name} — Used cars, ${BUSINESS.town}, ${BUSINESS.county}`,
  description: `Independent used car dealership in ${BUSINESS.town}, ${BUSINESS.county}. Selected stock, viewing by appointment.`,
  icons: {
    icon: [{ url: '/icon.png', type: 'image/png', sizes: '180x180' }],
    apple: [{ url: '/icon.png', sizes: '180x180' }],
  },
  openGraph: {
    title: `${BUSINESS.name}`,
    description: `Independent used car dealership in ${BUSINESS.town}, ${BUSINESS.county}.`,
    locale: 'en_IE',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#08090a',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IE" className={archivo.variable}>
      <body>{children}</body>
    </html>
  );
}
