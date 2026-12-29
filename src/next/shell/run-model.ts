import { formatDuration, formatTokens, shortModel } from '@/core/phase-run';
import { DEFAULT_LOG_FILTERS, filterLogRows } from '@/core/run-filters';
import { usageForEntry } from '@/core/run-rows';
import {
  AGENT_LABELS,
  type AgentTaskState,
  type LogRow,
  type LogRowOutcome,
  type LogRowType,
  type TaskLogEntry,
} from '@/types/index';
import type { Figure } from '../queue/figures-panel';
import type { SideFilterOption } from '../ui/side-filter';
import type { StampMeaning } from '../ui/stamp';
import { formatDate, periodHeading } from './dates';
import { formatCost } from './queue-model';

export type StatusFilter = 'all' | LogRowOutcome;

export const STATUS_FILTERS: readonly { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Waiting' },
  { id: 'running', label: 'Running' },
  { id: 'error', label: 'Failed' },
  { id: 'done', label: 'Done' },
];

const KIND_LABELS: Partial<Record<LogRowType, string>> = {
  'pr-review': 'PR review',
};

export const kindLabel = (kind: LogRowType): string =>
  KIND_LABELS[kind] ?? kind.replaceAll('-', ' ');

const capitalised = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export interface LogFilterState {
  status: StatusFilter;
  kind: LogRowType | null;
}

export const EMPTY_FILTERS: LogFilterState = { status: 'all', kind: null };

const outcomesFor = (status: StatusFilter): LogRowOutcome[] => {
  if (status === 'all') return [];
  return status === 'error' ? ['error', 'interrupted'] : [status];
};

export function applyFilters(rows: LogRow[], filters: LogFilterState): LogRow[] {
  return filterLogRows(rows, {
    ...DEFAULT_LOG_FILTERS,
    outcomes: outcomesFor(filters.status),
    types: filters.kind ? [filters.kind] : [],
  });
}

/** The kinds the log really holds under this status, most common first; the chosen one stays. */
export function kindCounts(rows: LogRow[], { status, kind }: LogFilterState): SideFilterOption[] {
  const counts = new Map<LogRowType, number>(kind ? [[kind, 0]] : []);
  for (const { type } of applyFilters(rows, { status, kind: null })) {
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  return [...counts]
    .map(([id, count]) => ({ id, label: capitalised(kindLabel(id)), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

const COUNTED: readonly StatusFilter[] = ['open', 'running', 'error'];

/** The status tabs, counting only the ones that ask for a look. */
export const statusSegments = (rows: LogRow[], kind: LogRowType | null) =>
  STATUS_FILTERS.map(({ id, label }) => {
    const count = COUNTED.includes(id) ? applyFilters(rows, { status: id, kind }).length : 0;
    return { id, label, count: count > 0 ? count : undefined };
  });

export interface LogPeriod {
  heading: string;
  rows: LogRow[];
}

export function byPeriod(rows: LogRow[], now = new Date()): LogPeriod[] {
  const periods: LogPeriod[] = [];
  for (const row of rows) {
    const heading = periodHeading(row.timestamp, now);
    const last = periods.at(-1);
    if (last?.heading === heading) last.rows.push(row);
    else periods.push({ heading, rows: [row] });
  }
  return periods;
}

const EMPTY_STATUS: Record<StatusFilter, string> = {
  all: 'Nothing matches',
  open: 'Nothing is waiting on you',
  running: 'Nothing is running',
  error: 'No failed runs',
  done: 'Nothing finished yet',
  superseded: 'Nothing matches',
  interrupted: 'Nothing matches',
};

export const emptyTitle = ({ status, kind }: LogFilterState): string =>
  kind ? 'Nothing matches' : EMPTY_STATUS[status];

export function splitRows(rows: LogRow[]): { waiting: LogRow[]; feed: LogRow[] } {
  return {
    waiting: rows.filter((row) => row.outcome === 'open'),
    feed: rows.filter((row) => row.outcome !== 'open'),
  };
}

export const outcomeLabel: Record<LogRowOutcome, string> = {
  done: 'done',
  error: 'failed',
  superseded: 'superseded',
  running: 'running',
  open: 'open',
  interrupted: 'interrupted',
};

export const outcomeMeaning: Record<LogRowOutcome, StampMeaning> = {
  done: 'done',
  error: 'failed',
  superseded: 'parked',
  running: 'running',
  open: 'parked',
  interrupted: 'failed',
};

const SILENT: readonly StampMeaning[] = ['idle', 'done'];

export const earnsStamp = (meaning: StampMeaning): boolean => !SILENT.includes(meaning);

export const rowTitle = (row: LogRow): string => row.entityTitle ?? row.title;

const DETAIL_CHARS = 160;

/** One plain line of an agent's markdown. */
const plainLine = (text: string): string =>
  text
    .replace(/[`*]|^#+\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, DETAIL_CHARS);

/** What a row says beyond its title: the words of a reply, or the facts of a run. */
export function rowDetail(row: LogRow): string {
  const { source } = row;
  if (source.kind === 'reply') return plainLine(source.notification.text);
  if (source.kind === 'question') return plainLine(source.question.text);
  if (source.kind === 'task' && source.entry.reason && row.outcome !== 'done') {
    return `${kindLabel(row.type)} · ${plainLine(source.entry.reason)}`;
  }
  return [
    kindLabel(row.type),
    row.durationMs == null ? null : formatDuration(row.durationMs),
    row.costUsd == null ? null : formatCost(row.costUsd),
  ]
    .filter(Boolean)
    .join(' · ');
}

export const isLive = (task: AgentTaskState): boolean =>
  task.status === 'starting' || task.status === 'running' || task.status === 'stopping';

export const taskEntityId = (task: AgentTaskState): string | undefined =>
  task.planId ?? task.ideaId;

export function liveTaskFor(row: LogRow, tasks: AgentTaskState[]): AgentTaskState | null {
  if (row.source.kind !== 'running') return null;
  const { task } = row.source;
  return tasks.find(({ id }) => id === task.id) ?? task;
}

/** The run now going on the idea a finished row was about. */
export function laterRunFor(row: LogRow, tasks: AgentTaskState[]): AgentTaskState | null {
  if (row.source.kind !== 'task' || !row.entityId) return null;
  return tasks.find((task) => taskEntityId(task) === row.entityId && isLive(task)) ?? null;
}

export function discussTarget(row: LogRow, live: AgentTaskState | null): string | undefined {
  if (row.source.kind === 'question') return row.source.question.entityId;
  return live?.errorKind === 'question' ? taskEntityId(live) : undefined;
}

export function entryMetrics(entry: TaskLogEntry): Figure[] {
  const usage = usageForEntry(entry);
  return [
    { label: 'started', value: formatDate(entry.startedAt) },
    { label: 'ended', value: formatDate(entry.endedAt) || '—' },
    { label: 'duration', value: usage ? formatDuration(usage.durationMs) : '—' },
    { label: 'turns', value: usage ? String(usage.numTurns) : '—' },
    { label: 'tokens', value: usage ? formatTokens(usage.inputTokens + usage.outputTokens) : '—' },
    { label: 'cost', value: formatCost(usage?.costUsd ?? null) },
  ];
}

export function parkedFor(ageDays: number): string {
  return Number.isFinite(ageDays) ? `${ageDays}d` : 'a while';
}

/** The facts beside an opened entry on a wide screen. */
export function entryFigures(row: LogRow): Figure[] {
  const { source } = row;
  const figures: Figure[] = [{ label: 'Kind', value: capitalised(kindLabel(row.type)) }];
  if (row.agentId) figures.push({ label: 'Agent', value: AGENT_LABELS[row.agentId] });
  if (source.kind === 'task') {
    const model = usageForEntry(source.entry)?.model;
    if (model) figures.push({ label: 'Model', value: shortModel(model) });
    for (const { label, value } of entryMetrics(source.entry)) {
      if (value !== '—') figures.push({ label: capitalised(label), value });
    }
  }
  if (source.kind === 'running') {
    figures.push({ label: 'Started', value: formatDate(source.task.startedAt) });
    if (source.task.phaseIndex != null) {
      figures.push({ label: 'Phase', value: String(source.task.phaseIndex + 1) });
    }
  }
  if (source.kind === 'reply') {
    figures.push({ label: 'Received', value: formatDate(source.notification.date) });
  }
  if (source.kind === 'question') {
    if (source.question.date) {
      figures.push({ label: 'Asked', value: formatDate(source.question.date) });
    }
    figures.push({ label: 'Waiting', value: parkedFor(source.question.ageDays) });
  }
  return figures;
}
