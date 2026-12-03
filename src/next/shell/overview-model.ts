import type { LogRow, NightReportGroup, WorklistEntry } from '@/types/index';
import { severityCounts } from './night-model';
import { splitRows } from './run-model';

export const RECENT_RUNS = 8;

export const RECENT_COMMITS = 6;

export interface OverviewWork {
  running: LogRow[];
  questions: LogRow[];
  recent: LogRow[];
  inReview: WorklistEntry[];
  inProgress: WorklistEntry[];
}

export function overviewWork(rows: LogRow[], worklist: readonly WorklistEntry[]): OverviewWork {
  const { waiting, feed } = splitRows(rows);
  return {
    running: feed.filter((row) => row.source.kind === 'running'),
    questions: waiting,
    recent: feed.filter((row) => row.source.kind !== 'running').slice(0, RECENT_RUNS),
    inReview: worklist.filter((entry) => entry.status === 'review'),
    inProgress: worklist.filter((entry) => entry.status === 'in-progress'),
  };
}

export function findingsLine(group: NightReportGroup | undefined): string | null {
  if (!group || group.findings.length === 0) return null;
  const total = group.findings.length;
  const severe = severityCounts(group.findings)
    .filter(({ severity }) => severity !== 'normal')
    .map(({ severity, count }) => `${count} ${severity}`);
  return [`${total} ${total === 1 ? 'finding' : 'findings'}`, ...severe].join(' · ');
}
