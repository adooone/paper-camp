import { describe, expect, it } from 'vitest';
import {
  contentsOf,
  isMarkdownDoc,
  partsToShow,
  readDoc,
  releaseDates,
  releaseMarkdown,
  resolveDocLink,
  resultsLine,
  searchDocs,
  snippetAround,
} from './docs-model';

const guide = {
  name: 'USAGE.md',
  content: [
    '# Using `it`',
    '',
    '[![badge](x)](y)',
    '',
    'Paper camp keeps',
    'ideas on **paper**.',
    '',
    '## Setup',
    'Run [the tool](https://hidden.example).',
    '```bash',
    '# not a heading',
    '```',
    '### On a Mac?',
    'Brew.',
    '## Setup',
    'Again.',
  ].join('\n'),
};
const licence = { name: 'LICENSE', content: 'MIT License\n\n# Copyright' };

describe('readDoc', () => {
  it('takes the title and lead out and splits the rest by heading', () => {
    const doc = readDoc(guide);
    expect([doc.title, doc.lead]).toEqual(['Using it', 'Paper camp keeps ideas on paper.']);
    expect(doc.parts.map(({ id, title, level, parent }) => [id, title, level, parent])).toEqual([
      ['', '', 0, null],
      ['setup', 'Setup', 2, null],
      ['on-a-mac', 'On a Mac?', 3, 'Setup'],
      ['setup-1', 'Setup', 2, null],
    ]);
    expect(doc.parts[1]?.text).toContain('# not a heading');
  });

  it('keeps a plain file whole', () => {
    const doc = readDoc(licence);
    expect([doc.title, doc.lead, doc.parts.length]).toEqual(['LICENSE', 'MIT License', 1]);
  });

  it('gives every part the link addresses listed at the end of the file', () => {
    const doc = readDoc({ name: 'A.md', content: '# A\n## B\n[x][1]\n## C\n\n[1]: https://x.y' });
    expect(doc.parts[0]?.text).toBe('[x][1]\n\n[1]: https://x.y');
  });
});

describe('a long doc', () => {
  const content = Array.from({ length: 30 }, (_, n) => `## V${n}\n### Fixes\n${'x'.repeat(5000)}`);
  const doc = readDoc({ name: 'CHANGELOG.md', content: content.join('\n') });

  it('lists only its main sections', () => {
    expect(contentsOf(doc)).toHaveLength(30);
    expect(contentsOf(readDoc(guide)).map((part) => part.id)).toEqual([
      'setup',
      'on-a-mac',
      'setup-1',
    ]);
  });

  it('draws a page at a time, always past the section asked for', () => {
    expect(partsToShow(doc.parts, 0)).toBeLessThan(20);
    expect(partsToShow(doc.parts, 40)).toBeGreaterThan(40);
    expect(partsToShow(doc.parts, 59)).toBe(60);
  });
});

describe('resolveDocLink', () => {
  it('tells pages here from the web and from files it cannot show', () => {
    const names = ['README.md'];
    expect(resolveDocLink('https://x.y', names)).toEqual({ kind: 'web' });
    expect(resolveDocLink('mailto:a@b.c', names)).toEqual({ kind: 'web' });
    expect(resolveDocLink('#setup', names)).toEqual({ kind: 'section', id: 'setup' });
    expect(resolveDocLink('./README.md#hub', names)).toEqual({
      kind: 'doc',
      name: 'README.md',
      id: 'hub',
    });
    expect(resolveDocLink('docs/MCP.md', names)).toEqual({ kind: 'elsewhere' });
  });
});

describe('searchDocs', () => {
  const docs = [guide, licence].map(readDoc);

  it('finds sections by what a reader sees, case-insensitively', () => {
    expect(searchDocs(docs, 'BREW')).toEqual([
      {
        name: 'USAGE.md',
        title: 'Using it',
        hits: [{ id: 'on-a-mac', section: 'Setup › On a Mac?', snippet: 'Brew.' }],
      },
    ]);
    expect(searchDocs(docs, 'hidden.example')).toEqual([]);
    expect(searchDocs(docs, '   ')).toEqual([]);
  });

  it('still finds a doc by its name alone', () => {
    expect(searchDocs(docs, 'usage')[0]?.hits).toEqual([
      { id: '', section: 'Using it', snippet: 'Paper camp keeps ideas on paper.' },
    ]);
  });

  it('trims the snippet around the hit with ellipses', () => {
    const text = `${'a'.repeat(100)}needle${'b'.repeat(100)}`;
    expect(snippetAround(text, 'needle')).toBe(`…${'a'.repeat(40)}needle${'b'.repeat(40)}…`);
    expect(snippetAround('short needle here', 'needle')).toBe('short needle here');
    expect(snippetAround('x'.repeat(300), 'nope')).toHaveLength(120);
  });

  it('counts sections, not docs', () => {
    expect(resultsLine(searchDocs(docs, 'setup'), ' setup ')).toBe('2 results for "setup"');
    expect(resultsLine(searchDocs(docs, 'brew'), 'brew')).toBe('1 result for "brew"');
  });
});

describe('releases', () => {
  it('reads each date from the changelog heading', () => {
    const content = '## [0.2.0](https://x/a...b) (2026-08-21)\n## 0.1.0 (2026-08-01)\n## Notes';
    expect([...releaseDates([{ name: 'CHANGELOG.md', content }])]).toEqual([
      ['v0.2.0', '2026-08-21T12:00:00'],
      ['v0.1.0', '2026-08-01T12:00:00'],
    ]);
    expect(releaseDates([]).size).toBe(0);
  });

  it('recognises markdown docs', () => {
    expect(isMarkdownDoc('A.md')).toBe(true);
    expect(isMarkdownDoc('config.json')).toBe(false);
  });

  it('writes a release as one markdown list per section', () => {
    expect(
      releaseMarkdown([
        {
          label: 'Features',
          ideas: [
            { id: 'IDEA-1', title: 'One' },
            { id: null, title: 'Two' },
          ],
        },
      ] as never),
    ).toBe('### Features\n\n- **One** (IDEA-1)\n- Two');
  });
});
