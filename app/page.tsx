import Hero from '@/components/Hero';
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
        <div className="after-hero">
          <Stock />
          <Sell />
          <Finance />
          <Visit />
          <Contact />
        </div>
      </main>
      <Footer />
    </>
  );
}
