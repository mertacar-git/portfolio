import { aviationArticles } from './aviationArticles';
import { softwareArticles } from './softwareArticles';

const toPosts = (articles, category) => articles.map(([id, title, excerpt, sections, sourceTitle, url]) => {
  const content = sections.map(([heading, body]) => '## ' + heading + '\n\n' + body).join('\n\n');
  const readTime = Math.ceil((content.match(/\S+/g)?.length || 0) / 180);
  return { id, title, excerpt, content, sections, sources: [{ title: sourceTitle, url }],
    category, date: '2026-12-10', author: 'Mert Açar', tags: [], featured: false, readTime };
});

const [releaseReplay] = toPosts([[
  'release-replay-case-study',
  'Catching a CLI regression before release',
  'Release Replay compares two real npm archives and shows exactly which documented behavior changed.',
  [
    ['A successful command with broken output', 'The example inventory CLI documents a JSON field called items. Version 1.0.0 returns an array under that field. Version 1.1.0 still exits with code zero and returns valid JSON, but moves the array to a field called results. An automation that reads items loses the value it expects. The demo builds both package archives, runs the documented command, and reports the missing JSON field beside the line where the expectation was written.'],
    ['The package is the test input', 'Release Replay installs each archive in a separate temporary consumer project. It resolves the requested executable through the installed package manifest and passes the documented arguments directly to Node.js. A contract can specify an exit code, a text fragment, or expected top-level JSON fields. The tool compares the specified values exactly and allows additional top-level fields. Each invocation has a ten-second limit, and npm lifecycle hooks are disabled during installation.'],
    ['The baseline changes how failures are interpreted', 'When the baseline meets a contract and the candidate fails, the report identifies a regression. If the baseline also fails, the report identifies a broken baseline contract so the maintainer can investigate the expectation before attributing the failure to a change. The repository uses this approach on its own CLI help, downloading the published v0.1.0 archive and packing the proposed revision in GitHub Actions. The release demonstration exercises both passing and failing packages, and the test workflow runs on Ubuntu and Windows.'],
  ],
  'Release Replay source and terminal demo',
  'https://github.com/mertacar-git/release-replay',
]], 'Software');

releaseReplay.date = '2026-12-19';
releaseReplay.sources.push(
  { title: 'Passing and failing release demonstration', url: 'https://github.com/mertacar-git/release-replay/actions/runs/50501594425' },
  { title: 'Published CLI contract pull request', url: 'https://github.com/mertacar-git/release-replay/pull/1' }
);

export const blogPosts = [releaseReplay, ...toPosts(aviationArticles, 'Aviation'), ...toPosts(softwareArticles, 'Software')];
