import { describe, expect, it } from 'vitest';
import type { NightHealthMap, NightSuggestionEntry } from '@/types/index';
import {
  byChunk,
  filterFindings,
  findingLocation,
  foundEarlier,
  severityCounts,
  shiftFigures,
} from './night-model';

const finding = (overrides: Partial<NightSuggestionEntry> = {}): NightSuggestionEntry => ({
  date: '2026-09-10',
  check: 'bugs',
  chunk: 'src/core',
  file: 'src/core/a.ts',
  line: 12,
  commit: 'abc1234',
  severity: 'high',
  message: 'Off-by-one in the turn counter.',
  ...overrides,
});

describe('night model', () => {
  it('counts the severities present, most severe first', () => {
    expect(
      severityCounts([
        finding({ severity: 'high' }),
        finding({ severity: 'critical', file: 'b.ts' }),
        finding({ severity: 'high', file: 'c.ts' }),
      ]),
    ).toEqual([
      { severity: 'critical', count: 1 },
      { severity: 'high', count: 2 },
    ]);
  });

  it('groups findings by chunk, keeping the most severe finding first in each', () => {
    const groups = byChunk([
      finding({ chunk: 'src/app', file: 'z.ts', severity: 'normal' }),
      finding({ chunk: 'src/core', file: 'b.ts', severity: 'normal' }),
      finding({ chunk: 'src/core', file: 'a.ts', severity: 'critical' }),
    ]);
    expect(groups.map((group) => group.chunk)).toEqual(['src/core', 'src/app']);
    expect(groups[0].findings.map((entry) => entry.file)).toEqual(['a.ts', 'b.ts']);
  });

  it('filters by both, counts what the other leaves, and drops a filter that ran dry', () => {
    const findings = [
      finding({ severity: 'critical', check: 'security' }),
      finding({ severity: 'normal', check: 'security' }),
      finding({ severity: 'normal', check: 'tests' }),
    ];
    const both = filterFindings(findings, { severity: 'normal', check: 'security' });
    expect(both.shown).toEqual([findings[1]]);
    expect(both.severities.map((option) => [option.id, option.count])).toEqual([
      ['critical', 1],
      ['normal', 1],
    ]);
    expect(both.checks.map((option) => [option.id, option.count])).toEqual([
      ['security', 1],
      ['tests', 1],
    ]);
    const dry = filterFindings(findings, { severity: 'high', check: 'docs' });
    expect([dry.severity, dry.check, dry.shown.length]).toEqual([null, null, 3]);
  });

  it('locates a finding inside its area, and dates one an earlier review left', () => {
    expect(findingLocation(finding())).toBe('a.ts:12');
    expect(findingLocation(finding({ line: null, file: 'docs/a.md' }))).toBe('docs/a.md');
    expect(foundEarlier(finding(), '2026-09-10')).toBeNull();
    expect(foundEarlier(finding({ date: '2020-09-10' }), '2026-09-10')).toContain('2020');
  });

  it('takes the last review from the areas, and shows passes only when some were recorded', () => {
    const health = {
      generatedAt: '',
      chunks: [{ lastReviewedAt: '2019-01-05T12:00:00Z' }, { lastReviewedAt: null }],
    } as unknown as NightHealthMap;
    const off = { enabled: false, pausedUntil: null };
    expect(shiftFigures(off, undefined, health).map(({ value }) => value)).toEqual([
      'Off for this project',
      expect.stringContaining('2019'),
    ]);
    expect(shiftFigures(null, undefined, undefined)).toEqual([
      { label: 'Last review', value: 'never' },
    ]);
    const report = { date: '2026-09-10', passCount: 3, costUsd: 1.234, findings: [] };
    expect(shiftFigures(null, report, undefined).slice(1)).toEqual([
      { label: 'Passes', value: '3' },
      { label: 'Cost', value: '$1.23' },
    ]);
  });
});
