import { describe, expect, it } from 'vitest';
import type { ChunkHealth, ProjectStats } from '@/types/index';
import {
  agentFigures,
  chunkSignals,
  codeFigures,
  coverageNote,
  healthMeaning,
  ideaFigures,
  weekBars,
  weekStart,
} from './stats-model';

const stats = (extra: Partial<ProjectStats> = {}): ProjectStats => ({
  generatedAt: '2026-11-22T10:00:00.000Z',
  comments: { commentLines: 12, sourceLines: 400, ratio: 0.03 },
  testLines: 900,
  testCoveragePct: 81.4,
  entitiesByStatus: { done: 5, idea: 2 },
  openQuestions: 1,
  decisions: 3,
  tasksPerWeek: [
    { week: '2026-W45', count: 4, failedCount: 1 },
    { week: '2026-W47', count: 2, failedCount: 0 },
  ],
  usagePerWeek: [
    { week: '2026-W45', agentMinutes: 90, inputTokens: 1000, outputTokens: 500, costUsd: 1.5 },
  ],
  medianPhaseDurationMs: null,
  mostExpensiveIdeas: [],
  capacity: null,
  nightHealth: { generatedAt: '2026-11-22T10:00:00.000Z', chunks: [] },
  ...extra,
});

const day = (at: number) => new Date(at).toISOString().slice(0, 10);

describe('weekBars', () => {
  it('finds the Monday of an ISO week, across years too', () => {
    expect(day(weekStart('2026-W48'))).toBe('2026-11-23');
    expect(day(weekStart('2026-W01'))).toBe('2025-12-29');
    expect(day(weekStart('2020-W53'))).toBe('2020-12-28');
  });

  it('keeps the weeks without runs, newest first, up to this one', () => {
    const bars = weekBars(stats(), Date.parse('2026-11-23T01:00:00Z'));
    expect(bars.map((bar) => bar.runs)).toEqual([0, 2, 0, 4]);
    expect(bars.map((bar) => bar.share)).toEqual([0, 0.5, 0, 1]);
    expect(bars[3]).toMatchObject({ failed: 1, detail: '1h30m · 1.5k tokens' });
  });

  it('stops at twelve weeks and draws nothing without a run', () => {
    expect(weekBars(stats(), Date.parse('2027-06-01T00:00:00Z'))).toHaveLength(12);
    expect(weekBars(stats({ tasksPerWeek: [] }))).toEqual([]);
  });
});

describe('figures', () => {
  it('orders the idea statuses and skips the empty ones', () => {
    expect(ideaFigures(stats()).map(({ label }) => label)).toEqual([
      'Idea',
      'Done',
      'Open questions',
      'Decisions',
    ]);
  });

  it('totals the runs, and leaves out what was never recorded', () => {
    expect(agentFigures(stats())).toEqual([
      { label: 'Runs', value: '6' },
      { label: 'Failed', value: '1' },
      { label: 'Agent time', value: '1h30m' },
      { label: 'Cost', value: '$1.50' },
    ]);
    expect(agentFigures(stats({ tasksPerWeek: [] }))).toEqual([]);
  });

  it('says how old the coverage is, or that there is none', () => {
    expect(codeFigures(stats()).at(-1)?.value).toBe('81%');
    expect(coverageNote(stats({ testCoverageAt: '2020-09-08T12:00:00Z' }))).toContain('2020');
    expect(coverageNote(stats())).toBeNull();
    const none = stats({ testCoveragePct: null });
    expect(codeFigures(none).at(-1)?.value).toBe('not measured');
    expect(coverageNote(none)).toContain('report');
  });

  it('grades and explains the code health score', () => {
    expect([10, 34, 80].map(healthMeaning)).toEqual(['done', 'parked', 'failed']);
    const chunk = {
      signals: { churnCommits: 1, lines: 191, coveragePct: null },
      lastReviewedAt: null,
    } as ChunkHealth;
    expect(chunkSignals(chunk)).toBe(
      '1 commit in 30 days · 191 lines · coverage unknown · never reviewed',
    );
  });
});
