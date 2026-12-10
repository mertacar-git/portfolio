import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

export default function About() {
  return (
    <section className="site-section site-about" aria-labelledby="about-title">
      <header className="site-page-heading">
        <h1 id="about-title">About Mert Açar</h1>
        <p>I build software for exploring how engineering systems behave, from flight telemetry and orbital data to simulations of lunar infrastructure.</p>
      </header>
      <div className="site-project-grid">
        <article className="site-project-card"><h2>Simulation and analysis</h2><p>I use models and recorded data to explore specific questions: how a delayed flight propagates, how a relay changes delivery, or how a power network responds to a cable failure.</p></article>
        <article className="site-project-card"><h2>Software systems</h2><p>I work on telemetry protocols, event-driven systems, data tools and interfaces that make complex results easier to inspect.</p></article>
        <article className="site-project-card"><h2>Reproducible work</h2><p>My projects pair runnable examples with documented assumptions, reference cases and tests so readers can trace where a result comes from.</p></article>
      </div>
      <div className="site-about__links">
        <Link to="/portfolio">Explore projects <ArrowUpRight size={17} aria-hidden="true" /></Link>
        <Link to="/blog">Read the engineering notes <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </div>
    </section>
  );
}
