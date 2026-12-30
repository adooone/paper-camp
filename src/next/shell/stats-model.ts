import { formatDuration, formatTokens } from '@/core/phase-run';
import { WEEKS_SHOWN } from '@/core/stats-window';
import type { ChunkHealth, EntityStatus, ProjectStats } from '@/types/index';
import type { Figure } from '../queue/figures-panel';
import type { StampMeaning } from '../ui/stamp';
import { formatWhen } from './dates';

const STATUS_ORDER: EntityStatus[] = [
  'open',
  'idea',
  'planned',
  'in-progress',
  'review',
  'done',
  'dropped',
];

const STATUS_LABEL: Record<EntityStatus, string> = {
  open: 'Open',
  idea: 'Idea',
  planned: 'Planned',
  'in-progress': 'In progress',
  review: 'Review',
  done: 'Done',
  dropped: 'Dropped',
};

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const count = (value: number): string => value.toLocaleString();

const percent = (value: number): string => `${Math.round(value)}%`;

const minutes = (value: number): string => formatDuration(value * 60_000);

const sum = <T>(items: T[], of: (item: T) => number): number =>
  items.reduce((total, item) => total + of(item), 0);

export const healthMeaning = (score: number): StampMeaning => {
  if (score >= 67) return 'failed';
  if (score >= 34) return 'parked';
  return 'done';
};

/** Monday noon UTC of an ISO week such as `2026-W48`: the fourth of January is always in week 1. */
export function weekStart(week: string): number {
  const [year = 0, number = 1] = week.split('-W').map(Number);
  const fourth = new Date(Date.UTC(year, 0, 4, 12));
  const sinceMonday = (fourth.getUTCDay() || 7) - 1;
  return fourth.getTime() - (sinceMonday * WEEK_MS) / 7 + (number - 1) * WEEK_MS;
}

export interface WeekBar {
  key: string;
  label: string;
  runs: number;
  failed: number;
  share: number;
  detail: string;
}

/** Up to the last twelve weeks, the ones without a run included, newest first. */
export function weekBars(
  { tasksPerWeek, usagePerWeek }: ProjectStats,
  now = Date.now(),
): WeekBar[] {
  const runs = new Map(tasksPerWeek.map((week) => [weekStart(week.week), week]));
  const usage = new Map(usagePerWeek.map((week) => [weekStart(week.week), week]));
  if (runs.size === 0) return [];
  const starts: number[] = [];
  const first = Math.min(...runs.keys());
  const last = Math.max(...runs.keys());
  // Noon on Monday, so a Monday morning still belongs to the week it opens.
  for (let at = first; at <= Math.max(last, now + WEEK_MS / 14); at += WEEK_MS) starts.push(at);
  const shown = starts.slice(-WEEKS_SHOWN).reverse();
  const most = Math.max(1, ...shown.map((at) => runs.get(at)?.count ?? 0));
  return shown.map((at) => {
    const week = runs.get(at);
    const used = usage.get(at);
    const tokens = used ? used.inputTokens + used.outputTokens : 0;
    return {
      key: String(at),
      label: formatWhen(new Date(at).toISOString()),
      runs: week?.count ?? 0,
      failed: week?.failedCount ?? 0,
      share: (week?.count ?? 0) / most,
      detail: [
        used?.agentMinutes ? minutes(used.agentMinutes) : null,
        tokens > 0 ? `${formatTokens(tokens)} tokens` : null,
      ]
        .filter(Boolean)
        .join(' · '),
    };
  });
}

export function agentFigures(stats: ProjectStats): Figure[] {
  const { tasksPerWeek, usagePerWeek, medianPhaseDurationMs } = stats;
  const runs = sum(tasksPerWeek, (week) => week.count);
  if (runs === 0) return [];
  const failed = sum(tasksPerWeek, (week) => week.failedCount);
  const time = sum(usagePerWeek, (week) => week.agentMinutes);
  const cost = sum(usagePerWeek, (week) => week.costUsd);
  return [
    { label: 'Runs', value: count(runs) },
    ...(failed > 0 ? [{ label: 'Failed', value: count(failed) }] : []),
    ...(time > 0 ? [{ label: 'Agent time', value: minutes(time) }] : []),
    ...(cost > 0 ? [{ label: 'Cost', value: `$${cost.toFixed(2)}` }] : []),
    ...(medianPhaseDurationMs === null
      ? []
      : [{ label: 'Typical phase', value: formatDuration(medianPhaseDurationMs) }]),
  ];
}

export const ideaFigures = (stats: ProjectStats): Figure[] => [
  ...STATUS_ORDER.flatMap((status) => {
    const total = stats.entitiesByStatus[status];
    return total ? [{ label: STATUS_LABEL[status], value: count(total) }] : [];
  }),
  { label: 'Open questions', value: count(stats.openQuestions) },
  { label: 'Decisions', value: count(stats.decisions) },
];

export const codeFigures = (stats: ProjectStats): Figure[] => [
  { label: 'Source lines', value: count(stats.comments.sourceLines) },
  { label: 'Test lines', value: count(stats.testLines) },
  { label: 'Comments', value: percent(stats.comments.ratio * 100) },
  {
    label: 'Test coverage',
    value: stats.testCoveragePct === null ? 'not measured' : percent(stats.testCoveragePct),
  },
];

/** Coverage is only as fresh as the last report, which nothing here renews. */
export function coverageNote({ testCoveragePct, testCoverageAt }: ProjectStats): string | null {
  if (testCoveragePct === null) return 'Coverage appears after a test run that writes a report.';
  return testCoverageAt ? `Coverage was measured ${formatWhen(testCoverageAt)}.` : null;
}

export const reviewedLine = (chunk: ChunkHealth): string =>
  chunk.lastReviewedAt ? `reviewed ${formatWhen(chunk.lastReviewedAt)}` : 'never reviewed';

export function chunkSignals(chunk: ChunkHealth): string {
  const { churnCommits, lines, coveragePct } = chunk.signals;
  return [
    `${churnCommits} ${churnCommits === 1 ? 'commit' : 'commits'} in 30 days`,
    `${count(lines)} lines`,
    coveragePct === null ? 'coverage unknown' : `${percent(coveragePct)} covered`,
    reviewedLine(chunk),
  ].join(' · ');
}

export const costLine = ({
  inputTokens,
  outputTokens,
  durationMs,
}: ProjectStats['mostExpensiveIdeas'][number]): string =>
  `${formatTokens(inputTokens + outputTokens)} tokens · ${formatDuration(durationMs)}`;
