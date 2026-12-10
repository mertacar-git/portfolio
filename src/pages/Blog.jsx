import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { blogPosts } from '../data/blogPosts';

const categories = ['All', 'Aviation', 'Software'];

export default function Blog() {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const posts = blogPosts.filter(post =>
    (category === 'All' || post.category === category) &&
    [post.title, post.excerpt, post.content].some(value => value.toLowerCase().includes(term))
  );

  return (
    <section className="site-section" aria-labelledby="journal-title">
      <header className="site-page-heading site-journal-heading">
        <h1 id="journal-title">Engineering notes</h1>
        <p>Experiments and technical essays on aviation and software systems.</p>
      </header>
      <div className="site-journal-controls">
        <div role="group" aria-label="Article category">
          {categories.map(name => <button key={name} type="button" aria-pressed={name === category}
            onClick={() => setCategory(name)}>{name}</button>)}
        </div>
        <label>Search articles <input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      </div>
      <div className="site-journal-grid">
        {posts.map(post => (
          <article key={post.id} className="site-journal-card" data-category={post.category}>
            <Link to={'/blog/' + post.id}>
              <p className="site-journal-meta">{post.category} <span>{post.readTime} min read</span></p>
              <h2>{post.title}</h2>
              <p>{post.excerpt}</p>
              <ArrowUpRight size={19} aria-hidden="true" />
            </Link>
          </article>
        ))}
      </div>
      {posts.length === 0 && <p className="site-empty" role="status">No articles match your search.</p>}
    </section>
  );
}
