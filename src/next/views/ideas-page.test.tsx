import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanStatus, WorklistEntry } from '@/types/index';
import { ideaGroups, tabCounts } from '../shell/ideas-model';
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

const renderPage = (list: WorklistEntry[], query = '') => {
  useIdeasScreen.mockReturnValue({
    projectName: 'demo',
    load: 'ready',
    entries: list,
    groups: ideaGroups(list, 'done'),
    counts: tabCounts(list),
    tab: 'done',
    query,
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
});
