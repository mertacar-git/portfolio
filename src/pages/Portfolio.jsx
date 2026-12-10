import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Github } from 'lucide-react';
import { storageService } from '../services/storageService';
import { projects as defaultProjects } from '../data/projects';
import { analytics } from '../utils/dataManager';

const farshore = {
  id: 'farshore-live',
  title: 'FARSHORE',
  description: 'Ay yüzeyinde ortak bir kablo arızasını iki güzergâh altında karşılaştıran 3B güç ağı simülasyonu.',
  category: 'space',
  technologies: ['Three.js', 'JavaScript'],
  liveUrl: 'https://mertacar-git.github.io/space-lab/farshore/grid.html',
};
const categoryNames = { all: 'Tümü', web: 'Web', mobile: 'Mobil', desktop: 'Masaüstü', space: 'Uzay', other: 'Diğer' };

export default function Portfolio() {
  const [projects, setProjects] = useState(defaultProjects);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [technology, setTechnology] = useState('');

  useEffect(() => {
    analytics.incrementPageView('portfolio');
    analytics.trackUniqueVisitor();
    const saved = storageService.getData('projects');
    if (Array.isArray(saved) && saved.length > 0) setProjects(saved);
  }, []);

  const entries = [farshore, ...projects.filter(project => project.title?.toLowerCase() !== 'farshore')];
  const categories = ['all', ...new Set(entries.map(project => project.category).filter(Boolean))];
  const technologies = [...new Set(entries.flatMap(project => project.technologies || []))].sort();
  const term = query.trim().toLocaleLowerCase('tr');
  const filtered = entries.filter(project =>
    (category === 'all' || project.category === category) &&
    (!technology || project.technologies?.includes(technology)) &&
    [project.title, project.description, ...(project.technologies || [])]
      .some(value => String(value || '').toLocaleLowerCase('tr').includes(term))
  );

  return (
    <section className="site-section" aria-labelledby="project-list-title">
      <div className="site-page-heading">
        <h1 id="project-list-title">Projeler</h1>
        <p>Canlı demolar, kaynak kod ve mühendislik deneyleri.</p>
      </div>
      <div className="site-project-filters">
        <label>Proje ara<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label>Kategori<select value={category} onChange={event => setCategory(event.target.value)}>
          {categories.map(key => <option key={key} value={key}>{categoryNames[key] || key}</option>)}
        </select></label>
        <label>Teknoloji<select value={technology} onChange={event => setTechnology(event.target.value)}>
          <option value="">Tümü</option>
          {technologies.map(name => <option key={name} value={name}>{name}</option>)}
        </select></label>
      </div>
      <div className="site-project-grid">
        {filtered.map(project => (
          <article className="site-project-card" key={project.id}>
            <h2>{project.title}</h2>
            <p>{project.description}</p>
            <ul aria-label="Teknolojiler">
              {project.technologies?.slice(0, 4).map(name => <li key={name}>{name}</li>)}
            </ul>
            <div className="site-project-card__links">
              {project.liveUrl && <a href={project.liveUrl}>Demo <ArrowUpRight size={16} aria-hidden="true" /></a>}
              {project.githubUrl && <a href={project.githubUrl}>Kaynak kod <Github size={16} aria-hidden="true" /></a>}
            </div>
          </article>
        ))}
      </div>
      {filtered.length === 0 && <p className="site-empty" role="status">Bu filtrelerle eşleşen proje bulunamadı.</p>}
    </section>
  );
}
