import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import './ProjectShowcase.css';

const projects = [
  {
    name: 'SectorFlow',
    category: 'Airspace simulation',
    description: 'Replay archived New York departures and weather, then compare two airport slot policies.',
    href: process.env.PUBLIC_URL + '/sectorflow/history.html',
  },
  {
    name: 'TURNAROUND',
    category: 'Airport operations',
    description: 'Recover a disrupted departure wave with gate assignments, apron playback, and plan comparisons.',
    href: process.env.PUBLIC_URL + '/turnaround/',
  },
  {
    name: 'FLW VECTOR',
    category: 'Flight operations',
    description: 'SITL missions, telemetry recordings, and reproducible flight experiments.',
    href: 'https://mertacar-git.github.io/mission-control/',
  },
  {
    name: 'OrbitWatch',
    category: 'Orbital analysis',
    description: 'Satellite ground tracks and observer horizon events.',
    href: 'https://mertacar-git.github.io/orbitwatch/',
  },
  {
    name: 'Aero Telemetry Protocol',
    category: 'Data protocols',
    description: 'Cross-language binary telemetry and stream recovery in Python and C++.',
    href: 'https://mertacar-git.github.io/aero-telemetry-protocol/',
  },
];

export default function ProjectShowcase({ name }) {
  return (
    <section className="project-showcase" aria-labelledby="showcase-title">
      <div className="project-showcase__layout">
        <div className="project-showcase__intro">
          <p className="project-showcase__eyebrow">{name}</p>
          <h1 id="showcase-title">Software for complex systems.</h1>
          <p>I build simulation, data, and software systems you can explore through working demos and technical notes.</p>
          <div className="project-showcase__links">
            <Link className="project-showcase__primary" to="/portfolio">Explore projects <ArrowRight size={18} aria-hidden="true" /></Link>
            <a href="https://mertacar-git.github.io/space-lab/">Moon Operations Lab <ArrowUpRight size={18} aria-hidden="true" /></a>
          </div>
        </div>
        <a className="project-showcase__feature" href="https://mertacar-git.github.io/space-lab/farshore/grid.html">
          <img src={process.env.PUBLIC_URL + '/images/farshore-terrain.webp'} alt="Top-down FARSHORE replay showing lunar terrain, a lander, and a power feeder" width="800" height="552" />
          <div className="project-showcase__feature-copy">
            <p className="project-showcase__eyebrow">Lunar power simulation</p>
            <h2>FARSHORE <ArrowUpRight size={24} aria-hidden="true" /></h2>
            <p>Replay the same cable failure on two routes and see which layout keeps the habitat powered.</p>
          </div>
        </a>
        <div className="project-showcase__projects">
          {projects.map(project => (
            <a key={project.name} href={project.href}>
              <span className="project-showcase__eyebrow">{project.category}</span>
              <strong>{project.name} <ArrowUpRight size={17} aria-hidden="true" /></strong>
              <span>{project.description}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
