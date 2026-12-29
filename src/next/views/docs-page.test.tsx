import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readDoc, searchDocs } from '../shell/docs-model';
import { DocsPage } from './docs-page';

const mocks = vi.hoisted(() => ({
  screen: {} as unknown,
  wide: true,
  doc: undefined as string | undefined,
  releases: false,
  hash: '',
}));

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => () => {},
  useParams: () => ({ doc: mocks.doc }),
  useMatchRoute: () => () => (mocks.releases ? {} : false),
  useRouterState: () => mocks.hash,
}));
vi.mock('@/app/hooks/use-media-query', () => ({ useMediaQuery: () => mocks.wide }));
vi.mock('../hooks/use-docs-screen', () => ({ useDocsScreen: () => mocks.screen }));
vi.mock('../hooks/use-project-name', () => ({ useProjectName: () => 'paper-camp' }));
vi.mock('@/app/features/docs/hooks/use-release-notes', () => ({
  useReleaseNotes: () => ({
    status: 'ready',
    sections: [{ label: 'Features', ideas: [{ id: 'IDEA-7', title: 'A desk' }] }],
  }),
}));

const docs = [
  readDoc({
    name: 'README.md',
    content:
      '# Paper Camp\n\nA calm desk.\n\n## Start\nSee [usage](USAGE.md), [tools](docs/MCP.md) and [site](https://x.y).',
  }),
  readDoc({ name: 'USAGE.md', content: '# Using it\n\nSlowly.' }),
];
const versions = Array.from({ length: 15 }, (_, index) => `v0.${15 - index}.0`);

const render = (screen: object = {}) => {
  mocks.screen = {
    load: 'ready',
    docs,
    releasesLoad: 'ready',
    releaseVersions: versions,
    releaseDates: new Map([['v0.15.0', '2020-03-04T12:00:00']]),
    query: '',
    matches: [],
    ...screen,
  };
  return renderToStaticMarkup(<DocsPage />);
};

beforeEach(() => {
  Object.assign(mocks, { wide: true, doc: undefined, releases: false, hash: '' });
});

describe('the docs list', () => {
  it('names each doc by its title and first words, with the latest releases beside it', () => {
    const html = render();
    expect(html).toContain('Paper Camp');
    expect(html).toContain('A calm desk.');
    expect(html).toContain('README.md');
    expect(html).toContain('2020');
    expect(html).toContain('Open release v0.10.0');
    expect(html).not.toContain('Open release v0.9.0');
    expect(html).toContain('All 15 releases');
  });

  it('keeps one releases row on a phone', () => {
    mocks.wide = false;
    const html = render();
    expect(html).toContain('15 so far, newest first');
    expect(html).not.toContain('Open release');
  });

  it('shows the sections a search finds in place of the docs', () => {
    const html = render({ query: 'usage', matches: searchDocs(docs, 'usage') });
    expect(html).toContain('Open Start in README.md');
    expect(html).not.toContain('In this repository');
  });

  it('says when the docs could not be read', () => {
    expect(render({ load: 'unreachable', docs: [] })).toContain('load the docs.');
  });
});

describe('an opened doc', () => {
  it('prints its title once and lists its contents and the other docs', () => {
    mocks.doc = 'README.md';
    const html = render();
    expect(html.match(/>Paper Camp</g)).toHaveLength(2);
    expect(html).toContain('On this page');
    expect(html).toContain('Using it');
    expect(html).toContain('id="start"');
  });

  it('links only to what can be opened', () => {
    mocks.doc = 'README.md';
    const html = render();
    expect(html).toMatch(/<button[^>]*>usage<\/button>/);
    expect(html).toContain('<span title="docs/MCP.md">tools</span>');
    expect(html).toContain('<a href="https://x.y" target="_blank"');
  });
});

describe('the releases', () => {
  it('starts at the version asked for and links its ideas', () => {
    Object.assign(mocks, { releases: true, hash: 'v0.13.0' });
    const html = render();
    expect(html).toContain('Back to the newest (2 newer)');
    expect(html).not.toContain('aria-label="v0.15.0"');
    expect(html).toContain('aria-label="v0.13.0"');
    expect(html).toContain('Show older releases (3)');
    expect(html).toMatch(/<button[^>]*>IDEA-7<\/button>/);
  });
});
