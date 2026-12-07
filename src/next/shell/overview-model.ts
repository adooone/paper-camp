import type { LogRow, NightReportGroup, WorklistEntry } from '@/types/index';
import { severityCounts } from './night-model';
import { splitRows } from './run-model';

export interface OverviewWork {
  running: LogRow[];
  questions: LogRow[];
  inReview: WorklistEntry[];
  inProgress: WorklistEntry[];
}

export function overviewWork(rows: LogRow[], worklist: readonly WorklistEntry[]): OverviewWork {
  const { waiting, feed } = splitRows(rows);
  return {
    running: feed.filter((row) => row.source.kind === 'running'),
    questions: waiting,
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
