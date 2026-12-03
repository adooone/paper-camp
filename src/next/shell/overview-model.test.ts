import { describe, expect, it } from 'vitest';
import type { LogRow, NightReportGroup, WorklistEntry } from '@/types/index';
import { findingsLine, overviewWork, RECENT_RUNS } from './overview-model';

const row = (id: string, kind: string, outcome: string): LogRow =>
  ({ id, outcome, source: { kind } }) as unknown as LogRow;

const entry = (id: string, status: string): WorklistEntry =>
  ({ id, status }) as unknown as WorklistEntry;

describe('overviewWork', () => {
  it('separates what runs, what waits and what ended', () => {
    const work = overviewWork(
      [
        row('q', 'question', 'open'),
        row('r', 'running', 'running'),
        row('d', 'task', 'done'),
        row('f', 'task', 'error'),
      ],
      [entry('IDEA-1', 'review'), entry('IDEA-2', 'in-progress'), entry('IDEA-3', 'idea')],
    );
    expect(work.questions.map(({ id }) => id)).toEqual(['q']);
    expect(work.running.map(({ id }) => id)).toEqual(['r']);
    expect(work.recent.map(({ id }) => id)).toEqual(['d', 'f']);
    expect(work.inReview.map(({ id }) => id)).toEqual(['IDEA-1']);
    expect(work.inProgress.map(({ id }) => id)).toEqual(['IDEA-2']);
  });

  it('keeps only the newest runs', () => {
    const rows = Array.from({ length: RECENT_RUNS + 3 }, (_, at) => row(`${at}`, 'task', 'done'));
    expect(overviewWork(rows, []).recent).toHaveLength(RECENT_RUNS);
  });
});

describe('findingsLine', () => {
  const group = (...severities: string[]): NightReportGroup =>
    ({ findings: severities.map((severity) => ({ severity })) }) as unknown as NightReportGroup;

  it('names the severe counts and stays silent with nothing open', () => {
    expect(findingsLine(group('normal', 'high', 'normal'))).toBe('3 findings · 1 high');
    expect(findingsLine(group('normal'))).toBe('1 finding');
    expect(findingsLine(group())).toBeNull();
    expect(findingsLine(undefined)).toBeNull();
  });
});
