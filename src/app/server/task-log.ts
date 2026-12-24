import { access, appendFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { readTaskLog } from '@/core/parse';
import { isRunOutputExpired } from '@/core/run-rows';
import type {
  AgentId,
  PhaseRunRecord,
  RateLimitSnapshot,
  RunUsage,
  TaskKind,
  TaskLogEntry,
} from '@/types/index';
import { localFile, readMaybe, taskLogFile } from './helpers';

// Serialized: covers each completion's output-write + row-append, so an output sweep never sees one without the other.
let taskChain: Promise<unknown> = Promise.resolve();

// Records stay for good — stats, cost estimates and each idea's history read them.
async function pruneExpiredOutput(root: string): Promise<void> {
  const entries = readTaskLog(await readMaybe(localFile(root, 'tasks.log')));
  const keptIds = new Set(entries.filter((e) => !isRunOutputExpired(e)).map((e) => e.id));
  const dir = dirname(taskLogFile(root, 'x'));
  const files = await readdir(dir).catch(() => [] as string[]);
  await Promise.all(
    files
      .filter((f) => f.endsWith('.log') && !keptIds.has(f.slice(0, -4)))
      .map((f) => rm(join(dir, f), { force: true }).catch(() => {})),
  );
}

interface CompletedTask {
  id: string;
  taskKind: TaskKind;
  planId?: string;
  planTitle: string;
  agentId: AgentId;
  startedAt: string;
  lines: string[];
  errorReason?: string;
  runUsage?: RunUsage;
  phaseRuns?: PhaseRunRecord[];
  rateLimit?: RateLimitSnapshot;
  issueId?: string;
}

// Read-only helper runs (commit-message suggestion, capture-time overlap check) produce no
// lasting artifact — recording them would just dirty the tracked tasks.log on every use.
export const UNLOGGED_TASK_KINDS = new Set<TaskKind>(['commit-suggest', 'overlap-check']);

interface StartingTask {
  id: string;
  taskKind: TaskKind;
  planId?: string;
  planTitle: string;
  agentId: AgentId;
  startedAt: string;
}

// Written on registration so a crash mid-run still leaves a line behind.
// Best-effort: a log write failure must never take down the task it's recording.
export function logTaskStart(root: string, task: StartingTask): Promise<void> {
  if (UNLOGGED_TASK_KINDS.has(task.taskKind)) return Promise.resolve();
  const entry: TaskLogEntry = {
    id: task.id,
    taskKind: task.taskKind,
    planId: task.planId,
    planTitle: task.planTitle,
    agentId: task.agentId,
    startedAt: task.startedAt,
  };
  const run = taskChain.then(async () => {
    const path = localFile(root, 'tasks.log');
    try {
      await mkdir(dirname(path), { recursive: true });
      await appendFile(path, `${JSON.stringify(entry)}\n`, 'utf-8');
    } catch (err) {
      console.error(`papercamp: could not append task start ${task.id} to tasks.log:`, err);
    }
  });
  taskChain = run.catch(() => undefined);
  return run;
}

const INTERRUPTED_REASON = 'the server stopped while this task was running';

// Run once per boot: any entry with a start and no end was still running when
// the process that owned it died. Returns the pre-update entries to notify on.
export function reconcileInterruptedTasks(root: string, bootedAt: string): Promise<TaskLogEntry[]> {
  const run = taskChain.then(async () => {
    const raw = await readMaybe(localFile(root, 'tasks.log'));
    if (!raw) return [];
    const unfinished = readTaskLog(raw).filter((e) => !e.endedAt);
    if (unfinished.length === 0) return [];
    const updates: TaskLogEntry[] = unfinished.map((e) => ({
      ...e,
      endedAt: bootedAt,
      outcome: 'interrupted',
      reason: INTERRUPTED_REASON,
    }));
    try {
      const path = localFile(root, 'tasks.log');
      await mkdir(dirname(path), { recursive: true });
      await appendFile(path, updates.map((e) => `${JSON.stringify(e)}\n`).join(''), 'utf-8');
    } catch (err) {
      console.error('papercamp: could not append interrupted-task updates to tasks.log:', err);
      return [];
    }
    return unfinished;
  });
  taskChain = run.catch(() => undefined);
  return run;
}

// Per-task, so lines land in order without serialising every run behind every other.
const outputChains = new Map<string, Promise<void>>();

/** Appends one streamed line to the run's output file as it happens, so the full log
 *  survives a restart and can be tailed while the run is still going. Best-effort. */
export function appendTaskOutput(
  root: string,
  task: { id: string; taskKind: TaskKind },
  line: string,
): Promise<void> {
  if (UNLOGGED_TASK_KINDS.has(task.taskKind)) return Promise.resolve();
  const file = taskLogFile(root, task.id);
  const next = (outputChains.get(task.id) ?? Promise.resolve())
    .then(async () => {
      await mkdir(dirname(file), { recursive: true });
      await appendFile(file, `${line}\n`, 'utf-8');
    })
    .catch((err) => {
      console.error(`papercamp: could not append task output for ${task.id}:`, err);
    });
  outputChains.set(task.id, next);
  return next;
}

const fileExists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

// Best-effort: a log write failure must never take down the task it's recording.
export function logTaskCompletion(
  root: string,
  task: CompletedTask,
  outcome: 'done' | 'error' | 'superseded',
): Promise<void> {
  if (UNLOGGED_TASK_KINDS.has(task.taskKind)) return Promise.resolve();
  const run = taskChain.then(async () => {
    const entry: TaskLogEntry = {
      id: task.id,
      taskKind: task.taskKind,
      planId: task.planId,
      planTitle: task.planTitle,
      agentId: task.agentId,
      startedAt: task.startedAt,
      endedAt: new Date().toISOString(),
      outcome,
      ...(task.errorReason ? { reason: task.errorReason } : {}),
      ...(task.runUsage ? { usage: task.runUsage } : {}),
      ...(task.phaseRuns?.length ? { phaseRuns: task.phaseRuns } : {}),
      ...(task.rateLimit ? { rateLimit: task.rateLimit } : {}),
      ...(task.issueId ? { issueId: task.issueId } : {}),
    };
    // Output file before the row: a visible row with no output file reads as "No output recorded".
    const file = taskLogFile(root, task.id);
    await outputChains.get(task.id);
    outputChains.delete(task.id);
    try {
      await mkdir(dirname(file), { recursive: true });
      // A streamed file is the whole run; the in-memory lines are only its tail.
      if (!(await fileExists(file))) await writeFile(file, task.lines.join('\n'), 'utf-8');
    } catch (err) {
      console.error(`papercamp: could not write task output for ${task.id}:`, err);
      return;
    }
    await appendFile(localFile(root, 'tasks.log'), `${JSON.stringify(entry)}\n`, 'utf-8').catch(
      (err) => {
        console.error(`papercamp: could not append task ${task.id} to tasks.log:`, err);
      },
    );
    await pruneExpiredOutput(root).catch((err) => {
      console.error('papercamp: could not prune expired run output:', err);
    });
  });
  taskChain = run.catch(() => undefined);
  return run;
}
