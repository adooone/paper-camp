import { spawn } from 'node:child_process';
import { lstat, readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type {
  CommentStats,
  EntityEntry,
  EntityStatus,
  IdeaCost,
  ProjectStats,
  RunUsage,
  TaskLogEntry,
  TasksPerWeek,
  UsagePerWeek,
} from '../types/index';
import { readCapacity } from './capacity';
import { localFile, readCorpus } from './corpus';
import { computeNightHealthMap } from './night-health';
import { readTaskLog } from './parse';

async function walk(dir: string): Promise<string[]> {
  const names = await readdir(dir).catch(() => []);
  const files: string[] = [];
  for (const name of names) {
    const path = join(dir, name);
    const info = await lstat(path).catch(() => null);
    if (!info) continue;
    if (info.isDirectory()) files.push(...(await walk(path)));
    else if (info.isFile()) files.push(path);
  }
  return files;
}

async function countTestLines(root: string): Promise<number> {
  const files = (await walk(join(root, 'src'))).filter((f) => /\.test\.tsx?$/.test(f));
  let total = 0;
  for (const file of files) {
    total += (await readFile(file, 'utf-8')).split('\n').length;
  }
  return total;
}

const COMMENT_STATS_TIMEOUT_MS = 10_000;
const ZERO_COMMENT_STATS: CommentStats = { commentLines: 0, sourceLines: 0, ratio: 0 };

// comment-stats.mjs already walks src/ excluding *.test.ts(x); shelling out to it
// keeps this route and the standalone script reporting the same number.
function runCommentStats(root: string): Promise<CommentStats> {
  return new Promise((resolve) => {
    const proc = spawn(process.execPath, [join(root, 'scripts', 'comment-stats.mjs'), '--json'], {
      cwd: root,
      timeout: COMMENT_STATS_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    let stdout = '';
    proc.stdout?.on('data', (d: Buffer) => {
      stdout += d.toString();
    });
    proc.on('close', () => {
      if (!stdout) return resolve(ZERO_COMMENT_STATS);
      try {
        const { commentLines, sourceLines } = JSON.parse(stdout);
        resolve({ commentLines, sourceLines, ratio: sourceLines ? commentLines / sourceLines : 0 });
      } catch {
        resolve(ZERO_COMMENT_STATS);
      }
    });
    proc.on('error', () => resolve(ZERO_COMMENT_STATS));
  });
}

export async function readTestCoverage(
  root: string,
): Promise<{ pct: number | null; at: string | null }> {
  const path = join(root, 'coverage', 'coverage-summary.json');
  try {
    const { total } = JSON.parse(await readFile(path, 'utf-8'));
    const pct = total?.lines?.pct ?? null;
    return { pct, at: pct === null ? null : (await stat(path)).mtime.toISOString() };
  } catch {
    return { pct: null, at: null };
  }
}

export function countEntitiesByStatus(
  entities: EntityEntry[],
): Partial<Record<EntityStatus, number>> {
  const counts: Partial<Record<EntityStatus, number>> = {};
  for (const { status } of entities) {
    if (!status) continue;
    counts[status] = (counts[status] ?? 0) + 1;
  }
  return counts;
}

export function countThreadNotes(entities: EntityEntry[]): {
  openQuestions: number;
  decisions: number;
} {
  let openQuestions = 0;
  let decisions = 0;
  for (const { thread = [] } of entities) {
    for (const message of thread) {
      if (message.kind === 'question' && (message.state ?? 'open') === 'open') openQuestions++;
      if (message.kind === 'decision') decisions++;
    }
  }
  return { openQuestions, decisions };
}

/** ISO 8601 week, via the standard "shift to the week's Thursday" algorithm — ties
 * activity to a calendar week regardless of which day it started on. */
export function isoWeekKey(dateStr: string): string {
  const date = new Date(dateStr);
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  target.setUTCDate(target.getUTCDate() + 4 - (target.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const week = Math.ceil((1 + (target.getTime() - yearStart.getTime()) / 86400000) / 7);
  return `${target.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

const FAILED_OUTCOMES: TaskLogEntry['outcome'][] = ['error', 'interrupted'];

export function tasksPerWeek(entries: TaskLogEntry[]): TasksPerWeek[] {
  const counts = new Map<string, { count: number; failedCount: number }>();
  for (const { startedAt, outcome } of entries) {
    const week = isoWeekKey(startedAt);
    const bucket = counts.get(week) ?? { count: 0, failedCount: 0 };
    bucket.count += 1;
    if (FAILED_OUTCOMES.includes(outcome)) bucket.failedCount += 1;
    counts.set(week, bucket);
  }
  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, bucket]) => ({ week, ...bucket }));
}

function entryTokens(entry: TaskLogEntry): {
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
} {
  let inputTokens = 0;
  let outputTokens = 0;
  let costUsd = 0;
  const add = (usage: RunUsage) => {
    inputTokens += usage.inputTokens;
    outputTokens += usage.outputTokens;
    costUsd += usage.costUsd;
  };
  if (entry.phaseRuns?.length) for (const p of entry.phaseRuns) add(p.usage);
  else if (entry.usage) add(entry.usage);
  return { inputTokens, outputTokens, costUsd };
}

function taskWallClockMs(entry: TaskLogEntry): number {
  const started = Date.parse(entry.startedAt);
  const ended = entry.endedAt ? Date.parse(entry.endedAt) : Number.NaN;
  if (Number.isNaN(started) || Number.isNaN(ended)) return 0;
  return Math.max(0, ended - started);
}

export function usagePerWeek(entries: TaskLogEntry[]): UsagePerWeek[] {
  const buckets = new Map<
    string,
    { agentMs: number; inputTokens: number; outputTokens: number; costUsd: number }
  >();
  for (const entry of entries) {
    if (Number.isNaN(Date.parse(entry.startedAt))) continue;
    const week = isoWeekKey(entry.startedAt);
    const bucket = buckets.get(week) ?? { agentMs: 0, inputTokens: 0, outputTokens: 0, costUsd: 0 };
    const { inputTokens, outputTokens, costUsd } = entryTokens(entry);
    bucket.agentMs += taskWallClockMs(entry);
    bucket.inputTokens += inputTokens;
    bucket.outputTokens += outputTokens;
    bucket.costUsd += costUsd;
    buckets.set(week, bucket);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, b]) => ({
      week,
      agentMinutes: Math.round(b.agentMs / 60000),
      inputTokens: b.inputTokens,
      outputTokens: b.outputTokens,
      costUsd: b.costUsd,
    }));
}

export function medianPhaseDurationMs(entries: TaskLogEntry[]): number | null {
  const durations: number[] = [];
  for (const entry of entries) {
    if (entry.phaseRuns?.length) {
      for (const p of entry.phaseRuns) if (p.kind === 'phase') durations.push(p.usage.durationMs);
    } else if (entry.taskKind === 'phase' && entry.usage) {
      durations.push(entry.usage.durationMs);
    }
  }
  if (durations.length === 0) return null;
  durations.sort((a, b) => a - b);
  const mid = Math.floor(durations.length / 2);
  return durations.length % 2 === 0 ? (durations[mid - 1] + durations[mid]) / 2 : durations[mid];
}

/** The per-phase cost a batch preview estimates a queued idea's remaining phases
 * against — `undefined` until at least one phase has reported a cost. */
export function medianPhaseCostUsd(entries: TaskLogEntry[]): number | undefined {
  const costs: number[] = [];
  for (const entry of entries) {
    if (entry.phaseRuns?.length) {
      for (const p of entry.phaseRuns) if (p.kind === 'phase') costs.push(p.usage.costUsd);
    } else if (entry.taskKind === 'phase' && entry.usage) {
      costs.push(entry.usage.costUsd);
    }
  }
  if (costs.length === 0) return undefined;
  costs.sort((a, b) => a - b);
  const mid = Math.floor(costs.length / 2);
  return costs.length % 2 === 0 ? (costs[mid - 1] + costs[mid]) / 2 : costs[mid];
}

export function mostExpensiveIdeas(entries: TaskLogEntry[], limit = 5): IdeaCost[] {
  const byId = new Map<string, IdeaCost>();
  for (const entry of entries) {
    if (!entry.planId) continue;
    const { inputTokens, outputTokens } = entryTokens(entry);
    if (inputTokens === 0 && outputTokens === 0) continue;
    const cost = byId.get(entry.planId) ?? {
      planId: entry.planId,
      planTitle: entry.planTitle,
      inputTokens: 0,
      outputTokens: 0,
      durationMs: 0,
    };
    cost.planTitle = entry.planTitle;
    cost.inputTokens += inputTokens;
    cost.outputTokens += outputTokens;
    cost.durationMs += taskWallClockMs(entry);
    byId.set(entry.planId, cost);
  }
  return [...byId.values()]
    .sort((a, b) => b.inputTokens + b.outputTokens - (a.inputTokens + a.outputTokens))
    .slice(0, limit);
}

export async function computeProjectStats(root: string): Promise<ProjectStats> {
  const [comments, testLines, coverage, { entries }, taskLogRaw, nightHealth, capacity] =
    await Promise.all([
      runCommentStats(root),
      countTestLines(root),
      readTestCoverage(root),
      readCorpus(root, { live: true }),
      readFile(localFile(root, 'tasks.log'), 'utf-8').catch(() => ''),
      computeNightHealthMap(root),
      readCapacity(),
    ]);
  const { openQuestions, decisions } = countThreadNotes(entries);
  const taskLog = readTaskLog(taskLogRaw);
  return {
    generatedAt: new Date().toISOString(),
    comments,
    testLines,
    testCoveragePct: coverage.pct,
    testCoverageAt: coverage.at,
    entitiesByStatus: countEntitiesByStatus(entries),
    openQuestions,
    decisions,
    tasksPerWeek: tasksPerWeek(taskLog),
    usagePerWeek: usagePerWeek(taskLog),
    medianPhaseDurationMs: medianPhaseDurationMs(taskLog),
    mostExpensiveIdeas: mostExpensiveIdeas(taskLog),
    capacity,
    nightHealth,
  };
}
