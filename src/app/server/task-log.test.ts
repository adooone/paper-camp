import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  appendTaskOutput,
  logTaskCompletion,
  logTaskStart,
  reconcileInterruptedTasks,
} from './task-log';

const DAY_MS = 24 * 60 * 60 * 1000;

function makeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'papercamp-tasklog-'));
  mkdirSync(join(root, 'papercamp', '.local', 'task-logs'), { recursive: true });
  return root;
}

function entry(id: string, endedAt: string) {
  return JSON.stringify({
    id,
    taskKind: 'phase',
    planTitle: 'Old run',
    agentId: 'claude-code',
    startedAt: endedAt,
    endedAt,
    outcome: 'done',
  });
}

function seed(root: string, rows: { id: string; daysAgo: number }[]): void {
  const lines = rows.map((r) =>
    entry(r.id, new Date(Date.now() - r.daysAgo * DAY_MS).toISOString()),
  );
  writeFileSync(join(root, 'papercamp', '.local', 'tasks.log'), `${lines.join('\n')}\n`, 'utf-8');
  for (const r of rows) {
    writeFileSync(join(root, 'papercamp', '.local', 'task-logs', `${r.id}.log`), 'output', 'utf-8');
  }
}

const ids = (root: string) =>
  readFileSync(join(root, 'papercamp', '.local', 'tasks.log'), 'utf-8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l).id as string);

const completed = (id: string) => ({
  id,
  taskKind: 'phase' as const,
  planTitle: 'New run',
  agentId: 'claude-code' as const,
  startedAt: new Date().toISOString(),
  lines: ['line one'],
});

describe('logTaskStart', () => {
  it('appends a started entry with no endedAt or outcome', async () => {
    const root = makeRoot();
    const id = '99999999-0000-0000-0000-000000000009';
    await logTaskStart(root, {
      id,
      taskKind: 'phase',
      planId: 'IDEA-1',
      planTitle: 'Test plan',
      agentId: 'claude-code',
      startedAt: '2026-09-08T10:00:00.000Z',
    });

    const raw = readFileSync(join(root, 'papercamp', '.local', 'tasks.log'), 'utf-8');
    const logged = raw
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .find((e) => e.id === id);
    expect(logged).toMatchObject({
      id,
      taskKind: 'phase',
      planId: 'IDEA-1',
      planTitle: 'Test plan',
      agentId: 'claude-code',
      startedAt: '2026-09-08T10:00:00.000Z',
    });
    expect(logged.endedAt).toBeUndefined();
    expect(logged.outcome).toBeUndefined();
  });

  it('skips unlogged task kinds', async () => {
    const root = makeRoot();
    await logTaskStart(root, {
      id: '99999999-0000-0000-0000-000000000010',
      taskKind: 'commit-suggest',
      planTitle: 'Suggest commit message',
      agentId: 'claude-code',
      startedAt: '2026-09-08T10:00:00.000Z',
    });

    expect(existsSync(join(root, 'papercamp', '.local', 'tasks.log'))).toBe(false);
  });
});

describe('reconcileInterruptedTasks', () => {
  it('marks a started-but-unfinished entry interrupted, at the given boot time', async () => {
    const root = makeRoot();
    const id = '99999999-0000-0000-0000-000000000011';
    await logTaskStart(root, {
      id,
      taskKind: 'phase',
      planId: 'IDEA-1',
      planTitle: 'Test plan',
      agentId: 'claude-code',
      startedAt: '2026-09-08T10:00:00.000Z',
    });

    const marked = await reconcileInterruptedTasks(root, '2026-09-08T12:00:00.000Z');
    expect(marked).toEqual([
      {
        id,
        taskKind: 'phase',
        planId: 'IDEA-1',
        planTitle: 'Test plan',
        agentId: 'claude-code',
        startedAt: '2026-09-08T10:00:00.000Z',
      },
    ]);

    const raw = readFileSync(join(root, 'papercamp', '.local', 'tasks.log'), 'utf-8');
    const logged = raw
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .find((e) => e.id === id && e.outcome === 'interrupted');
    expect(logged).toMatchObject({
      endedAt: '2026-09-08T12:00:00.000Z',
      outcome: 'interrupted',
      reason: 'the server stopped while this task was running',
    });
  });

  it('leaves a finished entry alone', async () => {
    const root = makeRoot();
    const id = '99999999-0000-0000-0000-000000000012';
    await logTaskCompletion(root, completed(id), 'done');

    const marked = await reconcileInterruptedTasks(root, '2026-09-08T12:00:00.000Z');
    expect(marked).toEqual([]);
  });

  it('does nothing when tasks.log has never been written', async () => {
    const root = makeRoot();
    const marked = await reconcileInterruptedTasks(root, '2026-09-08T12:00:00.000Z');
    expect(marked).toEqual([]);
    expect(existsSync(join(root, 'papercamp', '.local', 'tasks.log'))).toBe(false);
  });
});

describe('logTaskCompletion reason', () => {
  it('carries the failing cause onto the entry instead of a bare outcome', async () => {
    const root = makeRoot();
    const id = 'eeeeeeee-0000-0000-0000-000000000006';
    await logTaskCompletion(
      root,
      { ...completed(id), errorReason: 'read outside workspace: /home/user/dev/folk-ui' },
      'error',
    );

    const raw = readFileSync(join(root, 'papercamp', '.local', 'tasks.log'), 'utf-8');
    const logged = raw
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .find((e) => e.id === id);
    expect(logged.reason).toBe('read outside workspace: /home/user/dev/folk-ui');
  });

  it('omits the reason field when the task carries no error cause', async () => {
    const root = makeRoot();
    const id = 'ffffffff-0000-0000-0000-000000000007';
    await logTaskCompletion(root, completed(id), 'done');

    const raw = readFileSync(join(root, 'papercamp', '.local', 'tasks.log'), 'utf-8');
    const logged = raw
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .find((e) => e.id === id);
    expect(logged.reason).toBeUndefined();
  });
});

describe('logTaskCompletion usage', () => {
  const findRow = (root: string, id: string) =>
    readFileSync(join(root, 'papercamp', '.local', 'tasks.log'), 'utf-8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l))
      .find((e) => e.id === id);

  const usage = {
    durationMs: 400000,
    numTurns: 12,
    model: 'claude-fable-5',
    inputTokens: 1_200_000,
    outputTokens: 38_000,
    cacheCreationTokens: 5000,
    cacheReadTokens: 900_000,
    costUsd: 1.23,
  };

  it('grows a single-run entry with its usage and rate-limit snapshot', async () => {
    const root = makeRoot();
    const id = '11111111-0000-0000-0000-000000000010';
    await logTaskCompletion(
      root,
      {
        ...completed(id),
        runUsage: usage,
        rateLimit: { status: 'allowed_warning', resetsAt: 1_700_000_000, overage: false },
      },
      'done',
    );

    const logged = findRow(root, id);
    expect(logged.usage).toEqual(usage);
    expect(logged.rateLimit.status).toBe('allowed_warning');
    expect(logged.phaseRuns).toBeUndefined();
  });

  it('records run-all phases separately as a per-phase breakdown', async () => {
    const root = makeRoot();
    const id = '22222222-0000-0000-0000-000000000011';
    await logTaskCompletion(
      root,
      {
        ...completed(id),
        taskKind: 'run-all',
        phaseRuns: [
          { kind: 'phase', index: 0, usage },
          { kind: 'phase', index: 1, usage },
        ],
      },
      'done',
    );

    const logged = findRow(root, id);
    expect(logged.phaseRuns).toHaveLength(2);
    expect(logged.phaseRuns[1].index).toBe(1);
    expect(logged.usage).toBeUndefined();
  });

  it('omits usage fields entirely when nothing was captured', async () => {
    const root = makeRoot();
    const id = '33333333-0000-0000-0000-000000000012';
    await logTaskCompletion(root, completed(id), 'done');

    const logged = findRow(root, id);
    expect(logged.usage).toBeUndefined();
    expect(logged.phaseRuns).toBeUndefined();
    expect(logged.rateLimit).toBeUndefined();
  });
});

describe('logTaskCompletion retention', () => {
  it('keeps every record, however old', async () => {
    const root = makeRoot();
    seed(root, [
      { id: 'aaaaaaaa-0000-0000-0000-000000000001', daysAgo: 10 },
      { id: 'aaaaaaaa-0000-0000-0000-000000000002', daysAgo: 4 },
      { id: 'bbbbbbbb-0000-0000-0000-000000000003', daysAgo: 1 },
    ]);

    await logTaskCompletion(root, completed('cccccccc-0000-0000-0000-000000000004'), 'done');

    expect(ids(root)).toEqual([
      'aaaaaaaa-0000-0000-0000-000000000001',
      'aaaaaaaa-0000-0000-0000-000000000002',
      'bbbbbbbb-0000-0000-0000-000000000003',
      'cccccccc-0000-0000-0000-000000000004',
    ]);
  });

  it('deletes output older than the window, and orphaned files with no record', async () => {
    const root = makeRoot();
    seed(root, [
      { id: 'aaaaaaaa-0000-0000-0000-000000000001', daysAgo: 10 },
      { id: 'bbbbbbbb-0000-0000-0000-000000000003', daysAgo: 1 },
    ]);
    writeFileSync(join(root, 'papercamp', '.local', 'task-logs', 'orphan.log'), 'x', 'utf-8');

    await logTaskCompletion(root, completed('cccccccc-0000-0000-0000-000000000004'), 'done');

    const files = readdirSync(join(root, 'papercamp', '.local', 'task-logs')).sort();
    expect(files).toEqual([
      'bbbbbbbb-0000-0000-0000-000000000003.log',
      'cccccccc-0000-0000-0000-000000000004.log',
    ]);
  });

  it('keeps the output of a run still in flight', async () => {
    const root = makeRoot();
    const id = 'dddddddd-0000-0000-0000-000000000009';
    await logTaskStart(root, { ...completed(id), startedAt: '2026-09-08T10:00:00.000Z' });
    await appendTaskOutput(root, { id, taskKind: 'phase' }, 'still going');

    await logTaskCompletion(root, completed('cccccccc-0000-0000-0000-000000000004'), 'done');

    expect(existsSync(join(root, 'papercamp', '.local', 'task-logs', `${id}.log`))).toBe(true);
  });

  it('keeps the just-written run and its output', async () => {
    const root = makeRoot();

    const id = 'dddddddd-0000-0000-0000-000000000005';
    await logTaskCompletion(root, completed(id), 'error');

    expect(ids(root)).toEqual([id]);
    expect(readFileSync(join(root, 'papercamp', '.local', 'task-logs', `${id}.log`), 'utf-8')).toBe(
      'line one',
    );
  });
});

describe('appendTaskOutput', () => {
  const outputOf = (root: string, id: string) =>
    readFileSync(join(root, 'papercamp', '.local', 'task-logs', `${id}.log`), 'utf-8');

  it('streams every line in order, past the in-memory tail', async () => {
    const root = makeRoot();
    const id = 'eeeeeeee-0000-0000-0000-000000000006';
    const task = { id, taskKind: 'run-all' as const };
    const all = Array.from({ length: 80 }, (_, i) => `line ${i + 1}`);
    await Promise.all(all.map((line) => appendTaskOutput(root, task, line)));

    expect(outputOf(root, id)).toBe(`${all.join('\n')}\n`);
  });

  it('completion keeps the streamed file instead of overwriting it with the tail', async () => {
    const root = makeRoot();
    const id = 'ffffffff-0000-0000-0000-000000000007';
    void appendTaskOutput(root, { id, taskKind: 'phase' }, 'first');
    void appendTaskOutput(root, { id, taskKind: 'phase' }, 'second');
    await logTaskCompletion(root, { ...completed(id), lines: ['second'] }, 'done');

    expect(outputOf(root, id)).toBe('first\nsecond\n');
  });

  it('skips unlogged task kinds', async () => {
    const root = makeRoot();
    const id = '11111111-0000-0000-0000-000000000008';
    await appendTaskOutput(root, { id, taskKind: 'commit-suggest' }, 'quiet');

    expect(existsSync(join(root, 'papercamp', '.local', 'task-logs', `${id}.log`))).toBe(false);
  });
});
