import { blogPosts } from './blogPosts';

test('publishes five aviation and five software articles with stable links and references', () => {
  expect(blogPosts).toHaveLength(10);
  expect(new Set(blogPosts.map(post => post.id)).size).toBe(10);
  expect(blogPosts.filter(post => post.category === 'Aviation')).toHaveLength(5);
  expect(blogPosts.filter(post => post.category === 'Software')).toHaveLength(5);
  for (const post of blogPosts) {
    expect(post.content.trim().split(/\s+/).length).toBeGreaterThan(120);
    expect(post.sections).toHaveLength(3);
    expect(post.sources.every(source => source.url.startsWith('https://'))).toBe(true);
  }
});
