import { blogPosts } from './blogPosts';

test('publishes the engineering articles and Release Replay case study with stable links and references', () => {
  expect(blogPosts).toHaveLength(11);
  expect(new Set(blogPosts.map(post => post.id)).size).toBe(11);
  expect(blogPosts.filter(post => post.category === 'Aviation')).toHaveLength(5);
  expect(blogPosts.filter(post => post.category === 'Software')).toHaveLength(6);
  expect(blogPosts[0].id).toBe('release-replay-case-study');
  for (const post of blogPosts) {
    expect(post.content.trim().split(/\s+/).length).toBeGreaterThan(120);
    expect(post.sections).toHaveLength(3);
    expect(post.sources.every(source => source.url.startsWith('https://'))).toBe(true);
  }
});
