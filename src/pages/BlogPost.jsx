import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { blogPosts } from '../data/blogPosts';

export default function BlogPost() {
  const { id } = useParams();
  const post = blogPosts.find(article => article.id === id);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  return (
    <article className="site-section site-article">
      <Link className="site-article__back" to="/blog"><ArrowLeft size={17} aria-hidden="true" /> All articles</Link>
      {post ? <>
        <header className="site-page-heading">
          <p className="site-journal-meta">{post.category} <span>{post.readTime} min read</span></p>
          <h1>{post.title}</h1>
          <p>{post.excerpt}</p>
        </header>
        {post.sections.map(([heading, body]) => (
          <section key={heading}><h2>{heading}</h2><p>{body}</p></section>
        ))}
        <section className="site-article__sources">
          <h2>References</h2>
          <ul>{post.sources.map(source => <li key={source.url}><a href={source.url}>{source.title}</a></li>)}</ul>
        </section>
      </> : <div className="site-page-heading"><h1>Article not found</h1><p>Browse the journal for the current collection.</p></div>}
    </article>
  );
}
