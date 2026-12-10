import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import './ProjectShowcase.css';

const projects = [
  {
    name: 'FLW VECTOR',
    category: 'Uçuş operasyonları',
    description: 'SITL görevleri, telemetri kayıtları ve tekrarlanabilir uçuş deneyleri.',
    href: 'https://mertacar-git.github.io/mission-control/',
  },
  {
    name: 'OrbitWatch',
    category: 'Yörünge analizi',
    description: 'Uydu yer izleri ve gözlemciye göre ufuk geçişleri.',
    href: 'https://mertacar-git.github.io/orbitwatch/',
  },
  {
    name: 'Aero Telemetry Protocol',
    category: 'Veri protokolleri',
    description: 'Python ve C++ arasında uyumlu ikili telemetri ve akış kurtarma.',
    href: 'https://mertacar-git.github.io/aero-telemetry-protocol/',
  },
];

export default function ProjectShowcase({ name }) {
  return (
    <section className="project-showcase" aria-labelledby="showcase-title">
      <div className="project-showcase__layout">
        <div className="project-showcase__intro">
          <p className="project-showcase__eyebrow">{name}</p>
          <h1 id="showcase-title">Havacılık ve uzay için yazılım.</h1>
          <p>Uçuş telemetrisi, yörünge analizi ve Ay operasyonları için tarayıcıda deneyebileceğin araçlar geliştiriyorum.</p>
          <div className="project-showcase__links">
            <Link className="project-showcase__primary" to="/portfolio">Projeleri gör <ArrowRight size={18} aria-hidden="true" /></Link>
            <a href="https://mertacar-git.github.io/space-lab/">Ay operasyonları laboratuvarı <ArrowUpRight size={18} aria-hidden="true" /></a>
          </div>
        </div>
        <a className="project-showcase__feature" href="https://mertacar-git.github.io/space-lab/farshore/grid.html">
          <img src={process.env.PUBLIC_URL + '/images/farshore-terrain.webp'} alt="FARSHORE görev kaydında Ay arazisi, iniş aracı ve güç hattının üstten görünümü" width="800" height="552" />
          <div className="project-showcase__feature-copy">
            <p className="project-showcase__eyebrow">Ay güç ağı simülasyonu</p>
            <h2>FARSHORE <ArrowUpRight size={24} aria-hidden="true" /></h2>
            <p>Aynı kablo arızasını iki güzergâhta oynat. Üssün hangi yerleşimde enerjisini koruduğunu izle.</p>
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
