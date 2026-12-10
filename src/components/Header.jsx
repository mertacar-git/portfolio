import React from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

const routes = [
  ['/', 'Ana sayfa'],
  ['/portfolio', 'Projeler'],
  ['/about', 'Hakkımda'],
  ['/blog', 'Blog'],
  ['/contact', 'İletişim'],
];

export default function Header() {
  return (
    <header className="site-masthead">
      <div className="site-masthead__inner">
        <NavLink to="/" className="site-wordmark">
          <span aria-hidden="true">MA</span>Mert Açar
        </NavLink>
        <nav aria-label="Ana gezinme">
          {routes.map(([href, label]) => (
            <NavLink key={href} to={href} end={href === '/'}>{label}</NavLink>
          ))}
        </nav>
        <a className="site-masthead__github" href="https://github.com/mertacar-git">GitHub <ArrowUpRight size={15} aria-hidden="true" /></a>
      </div>
    </header>
  );
}
