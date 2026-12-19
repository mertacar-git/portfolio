import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Github } from 'lucide-react';
import { storageService } from '../services/storageService';
import { projects as defaultProjects } from '../data/projects';
import { analytics } from '../utils/dataManager';

const farshore = {
  id: 'farshore-live',
  title: 'FARSHORE',
  description: 'A 3D lunar power network simulation comparing two cable routes through the same failure.',
  category: 'space',
  technologies: ['Three.js', 'JavaScript'],
  liveUrl: 'https://mertacar-git.github.io/space-lab/farshore/grid.html',
};
const turnaround = {
  id: 'turnaround-live',
  title: 'TURNAROUND',
  description: 'Run a fictional airport shift, recover from a gate closure, and compare the results on a synchronized apron and timeline.',
  category: 'Airport operations',
  technologies: ['JavaScript', 'Canvas', 'Web Workers'],
  liveUrl: process.env.PUBLIC_URL + '/turnaround/',
};
const sectorflow = {
  id: 'sectorflow-live',
  title: 'SectorFlow',
  description: 'Replay New York flight records and archived METARs alongside a comparison of airport departure-slot policies.',
  category: 'Airspace simulation',
  technologies: ['JavaScript', 'Canvas', 'Web Workers'],
  liveUrl: process.env.PUBLIC_URL + '/sectorflow/history.html',
};
const categoryNames = { all: 'All', mobile: 'Mobile', desktop: 'Desktop', space: 'Space', other: 'Other' };
const releaseReplay = {
  id: 'release-replay',
  title: 'Release Replay',
  description: 'Catch changes in documented CLI behavior before shipping an npm release.',
  category: 'Developer tools',
  technologies: ['Node.js', 'GitHub Actions'],
  githubUrl: 'https://github.com/mertacar-git/release-replay',
  article: '/blog/release-replay-case-study',
};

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

  const entries = [releaseReplay, sectorflow, turnaround, farshore, ...projects.filter(project => project &&
    !['release replay', 'sectorflow', 'turnaround', 'farshore'].includes(project.title?.toLowerCase()) && !['web', 'Web Uygulaması'].includes(project.category))];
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
        <h1 id="project-list-title">Projects</h1>
        <p>Live demos, source code, and engineering experiments.</p>
      </div>
      <div className="site-project-filters">
        <label>Search projects<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label>Category<select value={category} onChange={event => setCategory(event.target.value)}>
          {categories.map(key => <option key={key} value={key}>{categoryNames[key] || key}</option>)}
        </select></label>
        <label>Technology<select value={technology} onChange={event => setTechnology(event.target.value)}>
          <option value="">All</option>
          {technologies.map(name => <option key={name} value={name}>{name}</option>)}
        </select></label>
      </div>
      <div className="site-project-grid">
        {filtered.map(project => (
          <article className="site-project-card" key={project.id}>
            <h2>{project.title}</h2>
            <p>{project.description}</p>
            <ul aria-label="Technologyler">
              {project.technologies?.slice(0, 4).map(name => <li key={name}>{name}</li>)}
            </ul>
            <div className="site-project-card__links">
              {project.liveUrl && <a href={project.liveUrl}>Demo <ArrowUpRight size={16} aria-hidden="true" /></a>}
              {project.githubUrl && <a href={project.githubUrl}>Source code <Github size={16} aria-hidden="true" /></a>}
              {project.id === releaseReplay.id && <Link to={releaseReplay.article}>Case study <ArrowUpRight size={16} aria-hidden="true" /></Link>}
            </div>
          </article>
        ))}
      </div>
      {filtered.length === 0 && <p className="site-empty" role="status">No projects match these filters.</p>}
    </section>
  );
}
