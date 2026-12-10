import { aviationArticles } from './aviationArticles';
import { softwareArticles } from './softwareArticles';

const toPosts = (articles, category) => articles.map(([id, title, excerpt, sections, sourceTitle, url]) => {
  const content = sections.map(([heading, body]) => '## ' + heading + '\n\n' + body).join('\n\n');
  const readTime = Math.ceil((content.match(/\S+/g)?.length || 0) / 180);
  return { id, title, excerpt, content, sections, sources: [{ title: sourceTitle, url }],
    category, date: '2026-12-10', author: 'Mert Açar', tags: [], featured: false, readTime };
});

export const blogPosts = [...toPosts(aviationArticles, 'Aviation'), ...toPosts(softwareArticles, 'Software')];
