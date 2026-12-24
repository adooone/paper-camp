import { describe, expect, it, vi } from 'vitest';
import type { NightSuggestionEntry, TaskLogEntry } from '@/types/index';
import {
  dismissFixedFindings,
  findingFixReason,
  findingIssueId,
  findingsCoveredBy,
  findingsIssueId,
  isUnhandledDone,
} from './use-finding-fix-task';

const finding = (overrides: Partial<NightSuggestionEntry> = {}): NightSuggestionEntry => ({
  date: '2026-09-18',
  check: 'tests',
  chunk: 'src/app',
  file: 'src/app/features/plans/hooks/use-finding-fix-task.ts',
  line: 12,
  commit: 'f1780a0e12345',
  severity: 'normal',
  message: 'untested behavior change',
  ...overrides,
});

describe('findingIssueId', () => {
  it('keys on date, check, file, and line', () => {
    expect(findingIssueId(finding())).toBe(
      'night-finding:2026-09-18-tests-src/app/features/plans/hooks/use-finding-fix-task.ts-12',
    );
  });
});

describe('findingsIssueId', () => {
  it('uses the single finding id for one finding', () => {
    expect(findingsIssueId([finding()])).toBe(findingIssueId(finding()));
  });

  it('prefixes the chunk id with the date for multiple findings', () => {
    expect(findingsIssueId([finding(), finding({ file: 'other.ts', line: 3 })])).toBe(
      'night-chunk:2026-09-18-src/app',
    );
  });
});

describe('findingFixReason', () => {
  it('includes the file:line location and truncated commit', () => {
    const reason = findingFixReason(finding());
    expect(reason).toContain('src/app/features/plans/hooks/use-finding-fix-task.ts:12');
    expect(reason).toContain('commit f1780a0');
    expect(reason).toContain('check in `src/app`');
  });

  it('omits the line when the finding has none', () => {
    const reason = findingFixReason(finding({ line: null }));
    expect(reason).toContain('src/app/features/plans/hooks/use-finding-fix-task.ts (commit');
  });
});

describe('isUnhandledDone', () => {
  const entry = (outcome: string) => ({ id: 'run-1', outcome }) as TaskLogEntry;

  it('accepts a done outcome once', () => {
    expect(isUnhandledDone(entry('done'), null)).toBe(true);
    expect(isUnhandledDone(entry('done'), 'run-1')).toBe(false);
  });

  it('ignores a missing or failed outcome', () => {
    expect(isUnhandledDone(undefined, null)).toBe(false);
    expect(isUnhandledDone(entry('error'), null)).toBe(false);
  });
});

describe('findingsCoveredBy', () => {
  it('leaves out findings from nights after the run', () => {
    const fixed = finding();
    const later = finding({ date: '2026-09-25', file: 'later.ts' });
    expect(findingsCoveredBy([fixed, later], { startedAt: '2026-09-18T09:00:00.000Z' })).toEqual([
      fixed,
    ]);
  });
});

describe('dismissFixedFindings', () => {
  const entry = (file: string): NightSuggestionEntry => ({
    date: '2026-09-10',
    check: 'bugs',
    chunk: 'src/core',
    file,
    line: 1,
    commit: 'abc1234',
    severity: 'high',
    message: 'Off-by-one.',
  });
  const spies = () => ({ toast: vi.fn(), goHome: vi.fn() });

  it('goes home after dismissing a single finding', async () => {
    const dismiss = vi.fn(async () => {});
    const deps = spies();
    await dismissFixedFindings([entry('a.ts')], { dismiss, ...deps });
    expect(dismiss).toHaveBeenCalledWith(entry('a.ts'));
    expect(deps.goHome).toHaveBeenCalledOnce();
    expect(deps.toast).not.toHaveBeenCalled();
  });

  it('dismisses a chunk one finding at a time and stays on the page', async () => {
    let inFlight = 0;
    let peak = 0;
    const dismiss = vi.fn(async () => {
      peak = Math.max(peak, ++inFlight);
      await Promise.resolve();
      inFlight--;
    });
    const deps = spies();
    await dismissFixedFindings([entry('a.ts'), entry('b.ts'), entry('c.ts')], { dismiss, ...deps });
    expect(dismiss).toHaveBeenCalledTimes(3);
    expect(peak).toBe(1);
    expect(deps.goHome).not.toHaveBeenCalled();
  });

  it('reports a failure, still dismisses the rest, and never rejects', async () => {
    const dismiss = vi.fn(async (finding: NightSuggestionEntry) => {
      if (finding.file === 'a.ts') throw new Error('offline');
    });
    const deps = spies();
    await dismissFixedFindings([entry('a.ts'), entry('b.ts')], { dismiss, ...deps });
    expect(dismiss).toHaveBeenCalledTimes(2);
    expect(deps.toast).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'offline', variant: 'error' }),
    );
  });

  it('does not go home when the only dismissal failed', async () => {
    const deps = spies();
    await dismissFixedFindings([entry('a.ts')], {
      dismiss: async () => {
        throw new Error('offline');
      },
      ...deps,
    });
    expect(deps.goHome).not.toHaveBeenCalled();
    expect(deps.toast).toHaveBeenCalledOnce();
  });
});
