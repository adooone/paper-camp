import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanStatus, WorklistEntry } from '@/types/index';
import { ideaGroups, subjectCounts, tabCounts } from '../shell/ideas-model';
import { IdeasPage } from './ideas-page';

const useIdeasScreen = vi.hoisted(() => vi.fn());

vi.mock('../hooks/use-ideas-screen', () => ({ useIdeasScreen }));
vi.mock('./idea-column', () => ({ IdeaColumn: () => null }));
vi.mock('@/app/hooks/use-media-query', () => ({ useMediaQuery: () => true }));
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => () => {},
  useParams: () => ({}),
}));

const entries = (count: number, status: PlanStatus): WorklistEntry[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `IDEA-${index + 1}`,
    title: `Idea ${index + 1}`,
    status,
    tags: [],
    created: '2026-11-01',
    needs: [],
    phasesDone: 0,
    phasesTotal: 0,
    active: false,
  }));

const renderPage = (list: WorklistEntry[], query = '', subject: string | null = null) => {
  useIdeasScreen.mockReturnValue({
    projectName: 'demo',
    load: 'ready',
    entries: list,
    groups: ideaGroups(list, 'done'),
    counts: tabCounts(list),
    tab: 'done',
    query,
    subjects: subjectCounts(list, 'done', subject),
    subject,
    limitOf: () => 30,
    isOpen: (status: PlanStatus) => status !== 'dropped',
  });
  return renderToStaticMarkup(<IdeasPage />);
};

const rowCount = (html: string): number => html.match(/aria-label="Open Idea/g)?.length ?? 0;

describe('IdeasPage', () => {
  beforeEach(() => useIdeasScreen.mockReset());

  it('offers search and a new idea', () => {
    const html = renderPage([]);
    expect(html).toContain('aria-label="Search ideas"');
    expect(html).toContain('New idea');
  });

  it('shows one page of a long group and says how many are left', () => {
    const html = renderPage(entries(42, 'done'));
    expect(rowCount(html)).toBe(30);
    expect(html).toContain('Show more (12)');
  });

  it('shows a short group whole', () => {
    const html = renderPage(entries(30, 'done'));
    expect(rowCount(html)).toBe(30);
    expect(html).not.toContain('Show more');
  });

  it('opens the folded dropped group while searching', () => {
    expect(rowCount(renderPage(entries(2, 'dropped')))).toBe(0);
    expect(rowCount(renderPage(entries(2, 'dropped'), 'idea'))).toBe(2);
  });

  it('lists subjects by use and marks the chosen one', () => {
    const [first, second, third] = entries(3, 'done');
    const list = [
      { ...first, subject: 'Testing' },
      { ...second, subject: 'App UI' },
      { ...third, subject: 'App UI' },
    ];
    const html = renderPage(list, '', 'Testing');
    expect(html.indexOf('App UI')).toBeLessThan(html.indexOf('Testing'));
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });

  it('leaves the subject filter out when no idea has one', () => {
    expect(renderPage(entries(2, 'done'))).not.toContain('Filter by subject');
  });
});

describe('subjectCounts', () => {
  it('counts only the open tab, puts ideas without a subject last and keeps the chosen one', () => {
    const [first, second, third] = entries(3, 'done');
    const [planned] = entries(1, 'planned');
    const list = [first, second, { ...third, subject: 'App UI' }, { ...planned, subject: 'Docs' }];
    expect(subjectCounts(list, 'done', 'Docs')).toEqual([
      { subject: 'App UI', count: 1 },
      { subject: 'Docs', count: 0 },
      { subject: '', count: 2 },
    ]);
  });
});
