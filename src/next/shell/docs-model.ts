import type { ReleaseNoteSection } from '@/types/index';

export interface RepoDoc {
  name: string;
  content: string;
}

/** A stretch of a doc under one heading. The text before the first heading has no title. */
export interface DocPart {
  id: string;
  title: string;
  level: number;
  parent: string | null;
  text: string;
  plain: string;
}

export interface ReadDoc {
  name: string;
  title: string;
  lead: string;
  parts: DocPart[];
}

export interface DocHit {
  id: string;
  section: string;
  snippet: string;
}

export interface DocMatch {
  name: string;
  title: string;
  hits: DocHit[];
}

const SNIPPET_LENGTH = 120;
const SNIPPET_CONTEXT = 40;
const HEADING = /^(#{1,3})\s+(.+?)\s*#*$/;
const FENCE = /^\s*(```|~~~)/;
const REFERENCE = /^\[[^\]]+\]:\s/;

export const isMarkdownDoc = (name: string): boolean => name.endsWith('.md');

export const plainText = (markdown: string): string =>
  markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(```|~~~).*$/gm, '')
    .replace(/^\s*([-*+>]|#{1,6})\s+/gm, '')
    .replace(/[*`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** The anchor GitHub gives a heading, so links written for it work here too. */
const slugOf = (title: string): string =>
  title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');

const leadOf = (text: string): string => {
  const paragraph = text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .find((block) => block !== '' && !/^(!?\[!?\[|!\[|<|\||```|~~~)/.test(block));
  return plainText(paragraph ?? '');
};

export function readDoc({ name, content }: RepoDoc): ReadDoc {
  if (!isMarkdownDoc(name)) {
    const plain = plainText(content);
    const part = { id: '', title: '', level: 0, parent: null, text: content, plain };
    return { name, title: name, lead: leadOf(content), parts: [part] };
  }
  const lines = content.split('\n');
  const references = lines.filter((line) => REFERENCE.test(line)).join('\n');
  const slugs = new Map<string, number>();
  const open: { title: string; level: number; lines: string[] }[] = [
    { title: '', level: 0, lines: [] },
  ];
  let title: string | null = null;
  let fenced = false;
  for (const line of lines) {
    if (FENCE.test(line)) fenced = !fenced;
    const heading = fenced ? null : HEADING.exec(line);
    if (!heading) open[open.length - 1]?.lines.push(line);
    else if (title === null && open.length === 1 && heading[1] === '#')
      title = plainText(heading[2] ?? '');
    else
      open.push({ title: plainText(heading[2] ?? ''), level: heading[1]?.length ?? 1, lines: [] });
  }
  let parent: string | null = null;
  const parts = open.map((section): DocPart => {
    if (section.level < 3) parent = section.title || null;
    const text = section.lines.join('\n').trim();
    const slug = slugOf(section.title);
    const seen = slugs.get(slug) ?? 0;
    slugs.set(slug, seen + 1);
    return {
      id: seen > 0 ? `${slug}-${seen}` : slug,
      title: section.title,
      level: section.level,
      parent: section.level === 3 ? parent : null,
      text: references ? `${text}\n\n${references}` : text,
      plain: plainText(text),
    };
  });
  return {
    name,
    title: title ?? name,
    lead: leadOf(parts.find((part) => leadOf(part.text) !== '')?.text ?? ''),
    parts: parts.filter((part) => part.title !== '' || part.plain !== ''),
  };
}

const CONTENTS_LIMIT = 40;

/** The headings to list beside a doc. A very long one keeps only its main sections. */
export function contentsOf({ parts }: ReadDoc): DocPart[] {
  const titled = parts.filter((part) => part.title !== '');
  return titled.length > CONTENTS_LIMIT ? titled.filter((part) => part.level < 3) : titled;
}

const PAGE_CHARS = 30_000;

/** How many parts to draw so that `from` is included and about a page of text follows it. */
export function partsToShow(parts: DocPart[], from: number): number {
  let chars = 0;
  let count = from;
  while (count < parts.length && chars < PAGE_CHARS) {
    chars += parts[count]?.text.length ?? 0;
    count += 1;
  }
  return count;
}

export type DocLink =
  | { kind: 'web' }
  | { kind: 'section'; id: string }
  | { kind: 'doc'; name: string; id: string }
  | { kind: 'elsewhere' };

export function resolveDocLink(href: string | undefined, names: string[]): DocLink {
  if (!href) return { kind: 'elsewhere' };
  if (/^([a-z][a-z\d+.-]*:|\/\/)/i.test(href)) return { kind: 'web' };
  const [path = '', id = ''] = href.split('#');
  if (path === '') return { kind: 'section', id };
  const name = path.replace(/^\.?\//, '');
  return names.includes(name) ? { kind: 'doc', name, id } : { kind: 'elsewhere' };
}

const contains = (text: string, query: string): boolean =>
  text.toLowerCase().includes(query.toLowerCase());

export function snippetAround(text: string, query: string): string {
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (at === -1) return text.slice(0, SNIPPET_LENGTH);
  const start = Math.max(0, at - SNIPPET_CONTEXT);
  const end = Math.min(text.length, at + query.length + SNIPPET_CONTEXT);
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
}

/** Searches what a reader sees, section by section, so link addresses never match. */
export function searchDocs(docs: ReadDoc[], query: string): DocMatch[] {
  const needle = query.trim();
  if (!needle) return [];
  return docs.flatMap(({ name, title, lead, parts }) => {
    const hits = parts
      .filter((part) => contains(part.title, needle) || contains(part.plain, needle))
      .map((part) => ({
        id: part.id,
        section: [part.parent, part.title || title].filter(Boolean).join(' › '),
        snippet: snippetAround(part.plain, needle),
      }));
    if (hits.length > 0) return [{ name, title, hits }];
    return contains(name, needle) || contains(title, needle)
      ? [{ name, title, hits: [{ id: '', section: title, snippet: lead }] }]
      : [];
  });
}

export const HITS_PER_DOC = 5;

export const resultsLine = (matches: DocMatch[], query: string): string => {
  const count = matches.reduce((total, match) => total + match.hits.length, 0);
  return `${count} ${count === 1 ? 'result' : 'results'} for "${query.trim()}"`;
};

export function releaseMarkdown(sections: ReleaseNoteSection[]): string {
  return sections
    .map(
      (section) =>
        `### ${section.label}\n\n${section.ideas
          .map((idea) => (idea.id ? `- **${idea.title}** (${idea.id})` : `- ${idea.title}`))
          .join('\n')}`,
    )
    .join('\n\n');
}

export const RELEASES_PAGE_SIZE = 10;
export const LATEST_RELEASES = 6;

/** The day each version shipped, from the changelog headings release-please writes. */
export function releaseDates(docs: RepoDoc[]): Map<string, string> {
  const changelog = docs.find((doc) => doc.name === 'CHANGELOG.md')?.content ?? '';
  const headings = changelog.matchAll(/^#{1,3}\s+\[?v?(\d[^\]\s]*)\]?.*\((\d{4}-\d\d-\d\d)\)/gm);
  return new Map([...headings].map((match) => [`v${match[1]}`, `${match[2]}T12:00:00`]));
}
