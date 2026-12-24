import { describe, expect, it } from 'vitest';
import type { LogRow, NightReportGroup, WorklistEntry } from '@/types/index';
import { changesLine, findingsLine, overviewWork } from './overview-model';

const row = (id: string, kind: string, outcome: string): LogRow =>
  ({ id, outcome, source: { kind } }) as unknown as LogRow;

const entry = (id: string, status: string): WorklistEntry =>
  ({ id, status }) as unknown as WorklistEntry;

describe('overviewWork', () => {
  it('separates what runs from what waits', () => {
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
    expect(work.inReview.map(({ id }) => id)).toEqual(['IDEA-1']);
    expect(work.inProgress.map(({ id }) => id)).toEqual(['IDEA-2']);
  });
});

describe('looking back', () => {
  it('lists the five newest finished ideas and task runs, and nothing else', () => {
    const finished = Array.from({ length: 7 }, (_, index) => ({
      ...entry(`IDEA-${index + 1}`, 'done'),
      created: `2026-12-0${index + 1}`,
    }));
    const runs = Array.from({ length: 7 }, (_, index) => row(`t${index}`, 'task', 'done'));
    const work = overviewWork(
      [row('n', 'reply', 'done'), ...runs],
      [...finished, entry('IDEA-9', 'dropped')],
    );
    expect(work.finished.map(({ id }) => id)).toEqual([
      'IDEA-7',
      'IDEA-6',
      'IDEA-5',
      'IDEA-4',
      'IDEA-3',
    ]);
    expect(work.recentRuns.map(({ id }) => id)).toEqual(['t0', 't1', 't2', 't3', 't4']);
  });

  it('words the changed file count', () => {
    expect([0, 1, 4].map(changesLine)).toEqual(['no changes', '1 changed file', '4 changed files']);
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
