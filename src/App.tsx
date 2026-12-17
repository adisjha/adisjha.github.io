import React, {useState, useEffect} from "react";
import ProjectsSection from "./components/ProjectsSection";
import ResearchSection from "./components/ResearchSection";
import ContactSection from "./components/ContactSection";
import { VisitCounter, ParticleMode } from "./components/Fun";
import plasmaLight from './assets/images/two-stream-plasma-light.png';
import plasmaDark from './assets/images/two-stream-plasma-dark.png';
import './index.scss';

const LAST_MODIFIED = 'December 14, 2026';

function App() {
  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const isReload = navigation?.type === 'reload';
    if (isReload && window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
    if (window.location.hash) return;
    const resetScroll = () => window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    resetScroll();
    const frame = requestAnimationFrame(resetScroll);
    window.addEventListener('load', resetScroll, { once: true });
    window.addEventListener('pageshow', resetScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('load', resetScroll);
      window.removeEventListener('pageshow', resetScroll);
    };
  }, []);
  const [mode, setMode] = useState<"dark" | "light">(() => localStorage.getItem('theme') === 'dark' ? 'dark' : 'light');
  useEffect(() => { localStorage.setItem('theme', mode); document.documentElement.style.colorScheme = mode; document.documentElement.dataset.theme = mode; }, [mode]);
  const plasma = mode === 'light' ? plasmaLight : plasmaDark;
  return <div className={`homepage ${mode}-mode`} id="top">
    <header className="masthead">
      <h1>Adi Jha</h1>
      <p>Aerospace &amp; Electrical Engineering &middot; UIUC</p>
    </header>
    <nav className="navbar" aria-label="Site">
      <ul>
        <li><a href="#top">Home</a></li>
        <li><a href="#research">Research</a></li>
        <li><a href="#publications">Publications</a></li>
        <li><a href="/documents/adi-jha-cv.pdf">CV</a></li>
        <li><a href="#projects">Projects</a></li>
        <li><a href="#contact">Contact</a></li>
      </ul>
      <div className="theme-toggle" role="group" aria-label="Color theme">
        <button type="button" aria-pressed={mode === 'light'} onClick={() => setMode('light')}>light</button>
        <span aria-hidden="true">&middot;</span>
        <button type="button" aria-pressed={mode === 'dark'} onClick={() => setMode('dark')}>dark</button>
      </div>
    </nav>
    <div className="page-body">
      <aside className="sidebar">
        <figure className="plasma-figure">
          <img className="plasma" src={plasma} width={2000} height={2000} alt="Two-stream plasma instability simulation with purple and cyan particle structures, simulated with EPIC" />
          <figcaption>Two-stream plasma instability, simulated with EPIC.</figcaption>
        </figure>
        <div className="box">
          <h2 className="box__title">Quick links</h2>
          <ul className="box__body">
            <li><a href="#research">Research</a></li>
            <li><a href="#publications">Publications &amp; preprints</a></li>
            <li><a href="/documents/adi-jha-cv.pdf">Curriculum vitae</a> [PDF]</li>
            <li><a href="#projects">Projects</a></li>
            <li><a href="#contact">Contact</a></li>
          </ul>
        </div>
      </aside>
      <main className="content">
        <section className="welcome" aria-label="Introduction">
          <p>Welcome to my personal page!</p>
          <p>I am a second-year undergraduate studying Aerospace and Electrical Engineering at the University of Illinois Urbana-Champaign. I was previously dual-enrolled at Princeton University, where I studied physics.</p>
          <p>I currently work with the Padovan Group at the New Jersey Institute of Technology. Broadly, I'm interested in operator-theoretic analysis and reduced-order modeling of fluids and plasmas. Specifically, I'm interested in studying energy transfer mechanisms in said systems. </p>
        </section>
        <ResearchSection mode={mode}/>
        <ProjectsSection mode={mode} thumbnail={plasma}/>
        <ContactSection mode={mode}/>
      </main>
    </div>
    <footer className="site-footer">
      <VisitCounter />
      <p>&copy; 2026 Adi Jha &middot; Last modified {LAST_MODIFIED} &middot; <a href="#top">Back to top</a></p>
    </footer>
    <ParticleMode />
  </div>;
}
export default App;
