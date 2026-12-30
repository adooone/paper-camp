import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProjectStats } from '@/types/index';
import { StatsPage } from './stats-page';

const mocks = vi.hoisted(() => ({ screen: {} as unknown }));

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }));
vi.mock('../hooks/use-stats-screen', () => ({ useStatsScreen: () => mocks.screen }));
vi.mock('../hooks/use-project-name', () => ({ useProjectName: () => 'paper-camp' }));

const empty: ProjectStats = {
  generatedAt: '2026-11-22T10:00:00.000Z',
  comments: { commentLines: 1, sourceLines: 79736, ratio: 0.03 },
  testLines: 900,
  testCoveragePct: null,
  entitiesByStatus: { done: 5 },
  openQuestions: 0,
  decisions: 0,
  tasksPerWeek: [],
  usagePerWeek: [],
  medianPhaseDurationMs: null,
  mostExpensiveIdeas: [],
  capacity: null,
  nightHealth: { generatedAt: '', chunks: [] },
};

const render = (stats: ProjectStats | null, load = 'ready') => {
  mocks.screen = { load, stats, reload: () => {} };
  return renderToStaticMarkup(<StatsPage />);
};

beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-10-14T10:00:00Z') }));
afterEach(() => void vi.useRealTimers());

describe('StatsPage', () => {
  it('keeps a new project short, without empty sections', () => {
    const html = render(empty);
    expect(html).toContain('No agent has run in this project yet.');
    expect(html).not.toContain('Most expensive ideas');
    expect(html).not.toContain('Code health');
  });

  it('writes each week out and opens an expensive idea', () => {
    const html = render({
      ...empty,
      tasksPerWeek: [{ week: '2026-W40', count: 3, failedCount: 1 }],
      mostExpensiveIdeas: [
        {
          planId: 'IDEA-7',
          planTitle: 'A desk',
          inputTokens: 1500,
          outputTokens: 500,
          durationMs: 60_000,
        },
      ],
    });
    expect(html).toContain('3 runs');
    expect(html).toContain('1 failed');
    expect(html).toContain('aria-label="Open IDEA-7"');
    expect(html).toContain('2k tokens · 1m');
  });

  it('says when the numbers could not be read', () => {
    expect(render(null, 'unreachable')).toContain('load stats.');
  });
});
