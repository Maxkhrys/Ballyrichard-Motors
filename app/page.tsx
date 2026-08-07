import Hero from '@/components/Hero';
import MercuryTrail from '@/components/MercuryTrail';
import Nav from '@/components/Nav';
import Stock from '@/components/Stock';
import { Contact, Finance, Footer, Sell, Visit } from '@/components/Sections';

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#stock">
        Skip to stock
      </a>
      <Nav />
      <main id="main">
        <Hero />
        {/*
          Everything below the hero shares one stacking context with the trail
          behind it, so the liquid runs continuously through the page without
          ever coming between the reader and the content.
        */}
        <div className="after-hero">
          <MercuryTrail />
          <div className="after-hero__content">
            <Stock />
            <Sell />
            <Finance />
            <Visit />
            <Contact />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
