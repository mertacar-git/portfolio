import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <span>© {new Date().getFullYear()} Mert Açar</span>
        <nav aria-label="Footer navigation">
          <a href="https://github.com/mertacar-git">GitHub</a>
          <a href="https://mertacar-git.github.io/space-lab/">Moon Operations Lab</a>
          <Link to="/contact">Contact</Link>
        </nav>
      </div>
    </footer>
  );
}
