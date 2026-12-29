import type { EntityStatus, PlanStatus, WorklistEntry } from '@/types/index';
import type { StampMeaning } from '../ui/stamp';

export type WorkTab = 'todo' | 'review' | 'done';

export const WORK_TABS: readonly WorkTab[] = ['todo', 'review', 'done'];

export const STATUS_ORDER: readonly PlanStatus[] = [
  'in-progress',
  'review',
  'planned',
  'idea',
  'done',
  'dropped',
];

export const GROUP_PAGE_SIZE = 30;

export const FOLDED_BY_DEFAULT: readonly PlanStatus[] = ['dropped'];

const TAB_STATUSES: Record<WorkTab, readonly PlanStatus[]> = {
  todo: ['in-progress', 'planned', 'idea'],
  review: ['review'],
  done: ['done', 'dropped'],
};

export const TAB_LABEL: Record<WorkTab, string> = {
  todo: 'To Do',
  review: 'Review',
  done: 'Done',
};

export const TAB_EMPTY: Record<WorkTab, string> = {
  todo: 'Nothing on the desk — draft an idea.',
  review: 'Nothing waiting for review.',
  done: 'Nothing finished yet.',
};

export const STATUS_HEADING: Record<PlanStatus, string> = {
  'in-progress': 'In progress',
  review: 'In review',
  planned: 'Planned',
  idea: 'Ideas',
  done: 'Done',
  dropped: 'Dropped',
};

export const STATUS_MEANING: Record<PlanStatus, StampMeaning> = {
  idea: 'parked',
  planned: 'parked',
  'in-progress': 'running',
  review: 'parked',
  done: 'done',
  dropped: 'failed',
};

export const STATUS_LABEL: Record<PlanStatus, string> = {
  idea: 'idea',
  planned: 'planned',
  'in-progress': 'in progress',
  review: 'review',
  done: 'done',
  dropped: 'dropped',
};

export interface IdeaGroup {
  status: PlanStatus;
  entries: WorklistEntry[];
}

export const statusOf = (entry: { status?: EntityStatus }): PlanStatus =>
  entry.status === undefined || entry.status === 'open' ? 'idea' : entry.status;

export const progressOf = (entry: WorklistEntry): string | null =>
  entry.phasesTotal === 0 ? null : `${entry.phasesDone} / ${entry.phasesTotal} phases`;

export const matchesQuery = (entry: WorklistEntry, query: string): boolean => {
  const needle = query.trim().toLowerCase();
  return entry.title.toLowerCase().includes(needle) || entry.id.toLowerCase().includes(needle);
};

export const NO_SUBJECT = '';

export interface SubjectCount {
  subject: string;
  count: number;
}

export const subjectLabel = (subject: string): string =>
  subject === NO_SUBJECT ? 'No subject' : subject;

export const matchesSubject = (entry: WorklistEntry, subject: string | null): boolean =>
  subject === null || (entry.subject ?? NO_SUBJECT) === subject;

/** Subjects in a tab, most used first. The chosen one stays listed so it can be cleared. */
export const subjectCounts = (
  entries: readonly WorklistEntry[],
  tab: WorkTab,
  chosen: string | null,
): SubjectCount[] => {
  const counts = new Map<string, number>(chosen === null ? [] : [[chosen, 0]]);
  for (const entry of entries) {
    if (!TAB_STATUSES[tab].includes(statusOf(entry))) continue;
    const subject = entry.subject ?? NO_SUBJECT;
    counts.set(subject, (counts.get(subject) ?? 0) + 1);
  }
  if (chosen === null && counts.size === 1 && counts.has(NO_SUBJECT)) return [];
  return [...counts]
    .map(([subject, count]) => ({ subject, count }))
    .sort(
      (a, b) =>
        Number(a.subject === NO_SUBJECT) - Number(b.subject === NO_SUBJECT) ||
        b.count - a.count ||
        a.subject.localeCompare(b.subject),
    );
};

const dayOf = (entry: WorklistEntry): string => entry.updated ?? entry.created;

/** Dates carry no time of day, so ids settle entries touched on the same day. */
export const newestFirst = (a: WorklistEntry, b: WorklistEntry): number =>
  dayOf(b).localeCompare(dayOf(a)) || b.id.localeCompare(a.id, 'en', { numeric: true });

export const ideaGroups = (entries: readonly WorklistEntry[], tab: WorkTab): IdeaGroup[] =>
  STATUS_ORDER.filter((status) => TAB_STATUSES[tab].includes(status)).flatMap((status) => {
    const inGroup = entries.filter((entry) => statusOf(entry) === status);
    return inGroup.length > 0 ? [{ status, entries: inGroup.sort(newestFirst) }] : [];
  });

export const tabCounts = (entries: readonly WorklistEntry[]): Record<WorkTab, number> => {
  const counts: Record<WorkTab, number> = { todo: 0, review: 0, done: 0 };
  for (const entry of entries) {
    const status = statusOf(entry);
    for (const tab of WORK_TABS) {
      if (TAB_STATUSES[tab].includes(status)) counts[tab] += 1;
    }
  }
  return counts;
};

/** The tab worth opening on: the first with something in it. */
export const firstFilledTab = (counts: Record<WorkTab, number> | null): WorkTab =>
  WORK_TABS.find((tab) => (counts?.[tab] ?? 0) > 0) ?? 'todo';

export const rowFacts = (entry: WorklistEntry, updated: string): string =>
  [progressOf(entry), updated].filter(Boolean).join(' · ');

const rankOf = (entry: WorklistEntry): number => entry.order ?? Number.POSITIVE_INFINITY;

export const boardTickets = (entries: readonly WorklistEntry[], boardId: string): WorklistEntry[] =>
  entries
    .filter((entry) => entry.kind === 'ticket' && entry.parent === boardId)
    .sort((a, b) => (rankOf(a) === rankOf(b) ? 0 : rankOf(a) - rankOf(b)));

export const isFoldable = (status: PlanStatus): boolean => FOLDED_BY_DEFAULT.includes(status);
