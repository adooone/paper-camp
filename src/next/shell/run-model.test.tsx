import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { AgentTaskState, LogRow, TaskLogEntry } from '@/types/index';
import type { EntryScreenState } from '../hooks/use-entry-screen';
import { EntryView } from '../runs/entry-view';
import { LogFilters } from '../runs/run-filters';
import {
  applyFilters,
  byPeriod,
  discussTarget,
  EMPTY_FILTERS,
  earnsStamp,
  entryFigures,
  entryMetrics,
  kindCounts,
  laterRunFor,
  liveTaskFor,
  outcomeLabel,
  outcomeMeaning,
  parkedFor,
  rowDetail,
  rowTitle,
  STATUS_FILTERS,
  splitRows,
  statusSegments,
} from './run-model';

const noop = () => {};

const entry = (extra: Partial<TaskLogEntry> = {}): TaskLogEntry => ({
  id: 't1',
  taskKind: 'phase',
  planId: 'IDEA-7',
  planTitle: 'Make it sing',
  agentId: 'claude-code',
  startedAt: '2026-11-02T10:00:00.000Z',
  endedAt: '2026-11-02T10:05:00.000Z',
  outcome: 'done',
  usage: {
    durationMs: 12_500,
    numTurns: 4,
    inputTokens: 100,
    outputTokens: 50,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
    costUsd: 0.5,
  },
  ...extra,
});

const task = (extra: Partial<AgentTaskState> = {}): AgentTaskState => ({
  id: 'r1',
  status: 'running',
  taskKind: 'phase',
  planTitle: 'Make it sing',
  planId: 'IDEA-7',
  startedAt: '2026-11-02T10:00:00.000Z',
  agentId: 'claude-code',
  lines: [],
  ...extra,
});

const taskRow = (extra: Partial<LogRow> = {}): LogRow => ({
  id: 'task:t1',
  timestamp: '2026-11-02T10:05:00.000Z',
  type: 'phase',
  entityId: 'IDEA-7',
  entityTitle: 'Make it sing',
  title: 'Make it sing',
  outcome: 'done',
  source: { kind: 'task', entry: entry() },
  ...extra,
});

const questionRow = (): LogRow => ({
  id: 'question:IDEA-7-1',
  timestamp: '2026-11-02T11:00:00.000Z',
  type: 'question',
  entityId: 'IDEA-7',
  entityTitle: 'Make it sing',
  title: 'Which key?',
  outcome: 'open',
  unread: true,
  source: {
    kind: 'question',
    question: { entityId: 'IDEA-7', entityTitle: 'Make it sing', text: 'Which key?', ageDays: 2 },
  },
});

const replyRow = (text: string): LogRow => ({
  id: 'notification:n1',
  timestamp: '2026-11-02T12:00:00.000Z',
  type: 'reply',
  entityId: 'IDEA-7',
  entityTitle: 'Make it sing',
  title: text,
  outcome: 'done',
  source: {
    kind: 'reply',
    notification: {
      id: 'n1',
      kind: 'reply',
      entityId: 'IDEA-7',
      entityTitle: 'Make it sing',
      text,
      date: '2026-11-02T12:00:00.000Z',
      read: false,
      push: false,
    },
  },
});

const runningRow = (): LogRow => ({
  id: 'running:r1',
  timestamp: '2026-11-02T10:00:00.000Z',
  type: 'phase',
  entityId: 'IDEA-7',
  entityTitle: 'Make it sing',
  title: 'Make it sing',
  outcome: 'running',
  source: { kind: 'running', task: task() },
});

const screen = (extra: Partial<EntryScreenState> = {}): EntryScreenState => ({
  live: null,
  laterRun: null,
  discussId: undefined,
  busy: null,
  error: null,
  stop: noop,
  ...extra,
});

describe('filters', () => {
  it('offers one status at a time, waiting first after all', () => {
    expect(STATUS_FILTERS.map((option) => option.label)).toEqual([
      'All',
      'Waiting',
      'Running',
      'Failed',
      'Done',
    ]);
  });

  it('offers the kinds the log holds under the chosen status, keeping the picked one', () => {
    const fix = taskRow({ id: 'task:t2', type: 'issue-fix', outcome: 'error' });
    const rows = [taskRow(), runningRow(), fix, questionRow()];
    expect(kindCounts(rows, EMPTY_FILTERS)).toEqual([
      { id: 'phase', label: 'Phase', count: 2 },
      { id: 'issue-fix', label: 'Issue fix', count: 1 },
      { id: 'question', label: 'Question', count: 1 },
    ]);
    expect(kindCounts(rows, { status: 'error', kind: 'phase' })).toEqual([
      { id: 'issue-fix', label: 'Issue fix', count: 1 },
      { id: 'phase', label: 'Phase', count: 0 },
    ]);
  });

  it('finds an interrupted run under failed', () => {
    const rows = [taskRow(), taskRow({ id: 'task:t2', outcome: 'interrupted' })];
    expect(applyFilters(rows, { status: 'error', kind: null }).map((row) => row.id)).toEqual([
      'task:t2',
    ]);
    const segments = statusSegments(rows, null);
    expect(segments.find((segment) => segment.id === 'error')?.count).toBe(1);
    expect(segments.find((segment) => segment.id === 'done')?.count).toBeUndefined();
  });

  it('groups settled rows by today, yesterday, then month', () => {
    const at = (day: number, month = 10) => new Date(2026, month, day, 12).toISOString();
    const rows = [at(20), at(19), at(9), at(2), at(30, 9)].map((timestamp, index) =>
      taskRow({ id: `task:${index}`, timestamp }),
    );
    const periods = byPeriod(rows, new Date(2026, 10, 20, 18));
    expect(periods.map((period) => period.rows.length)).toEqual([1, 1, 2, 1]);
    expect(periods.slice(0, 2).map((period) => period.heading)).toEqual(['Today', 'Yesterday']);
  });

  it('keeps only the matching status and kind', () => {
    const rows = [taskRow(), questionRow(), runningRow()];
    expect(applyFilters(rows, EMPTY_FILTERS)).toHaveLength(3);
    expect(applyFilters(rows, { status: 'open', kind: null }).map((row) => row.id)).toEqual([
      'question:IDEA-7-1',
    ]);
    expect(applyFilters(rows, { status: 'all', kind: 'phase' })).toHaveLength(2);
  });

  it('splits open rows into a waiting group', () => {
    const { waiting, feed } = splitRows([taskRow(), questionRow()]);
    expect(waiting.map((row) => row.id)).toEqual(['question:IDEA-7-1']);
    expect(feed.map((row) => row.id)).toEqual(['task:t1']);
  });
});

describe('stamps', () => {
  it('stays silent for done and idle only', () => {
    expect(earnsStamp('done')).toBe(false);
    expect(earnsStamp('idle')).toBe(false);
    expect(earnsStamp('failed')).toBe(true);
    expect(earnsStamp(outcomeMeaning.interrupted)).toBe(true);
  });

  it('words every outcome', () => {
    expect(outcomeLabel.error).toBe('failed');
    expect(outcomeMeaning.superseded).toBe('parked');
  });
});

describe('rows', () => {
  it('titles a row by its idea when it has one', () => {
    expect(rowTitle(taskRow())).toBe('Make it sing');
    expect(rowTitle(taskRow({ entityTitle: undefined, title: 'Raw' }))).toBe('Raw');
  });

  it('keeps a finished row apart from a later run on the same idea', () => {
    const live = task({ id: 'r2' });
    expect(liveTaskFor(taskRow(), [live])).toBeNull();
    expect(laterRunFor(taskRow(), [live])).toBe(live);
    expect(laterRunFor(taskRow(), [task({ planId: 'IDEA-9' })])).toBeNull();
    expect(liveTaskFor(runningRow(), [])?.id).toBe('r1');
    expect(liveTaskFor(questionRow(), [live])).toBeNull();
  });

  it('offers a chat only for a parked question', () => {
    expect(discussTarget(questionRow(), null)).toBe('IDEA-7');
    expect(discussTarget(runningRow(), task({ errorKind: 'question' }))).toBe('IDEA-7');
    expect(discussTarget(runningRow(), task())).toBeUndefined();
  });

  it('lays out the run metrics, dashing what is missing', () => {
    const metrics = entryMetrics(entry());
    expect(metrics.map((metric) => metric.label)).toEqual([
      'started',
      'ended',
      'duration',
      'turns',
      'tokens',
      'cost',
    ]);
    expect(metrics.find((metric) => metric.label === 'duration')?.value).toBe('13s');
    expect(metrics.find((metric) => metric.label === 'tokens')?.value).toBe('150');
    expect(metrics.find((metric) => metric.label === 'cost')?.value).toBe('$0.50');
    const bare = entryMetrics(entry({ usage: undefined, endedAt: undefined }));
    expect(bare.find((metric) => metric.label === 'ended')?.value).toBe('—');
    expect(bare.find((metric) => metric.label === 'cost')?.value).toBe('—');
  });

  it('words a question age', () => {
    expect(parkedFor(2)).toBe('2d');
    expect(parkedFor(Number.NaN)).toBe('a while');
  });
});

describe('LogFilters', () => {
  it('presses the chosen status and selects the chosen kind', () => {
    const html = renderToStaticMarkup(
      <LogFilters
        filters={{ status: 'error', kind: 'sync' }}
        kinds={[{ id: 'sync', label: 'Sync', count: 0 }]}
        onStatus={noop}
        onKind={noop}
      />,
    );
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/<button/g)).toHaveLength(STATUS_FILTERS.length);
    expect(html).toContain('<option value="sync" selected="">Sync</option>');
  });
});

describe('EntryView', () => {
  const render = (row: LogRow, state: EntryScreenState, onBack?: () => void) =>
    renderToStaticMarkup(
      <EntryView
        row={row}
        screen={state}
        onBack={onBack}
        onOpenIdea={noop}
        onOpenRun={noop}
        onDiscuss={noop}
      />,
    );

  it('shows a finished run as a card with metrics and a way to the idea', () => {
    const html = render(taskRow(), screen(), noop);
    expect(html).toContain('Make it sing');
    expect(html).toContain('phase · claude-code');
    expect(html).toContain('Open IDEA-7');
    expect(html).toContain('← Back');
    expect(html).not.toContain('Output');
    expect(html).not.toContain('Stop');
  });

  it('shows a running run with its output board and a stop', () => {
    const html = render(runningRow(), screen({ live: task() }));
    expect(html).toContain('Live task');
    expect(html).toContain('Output');
    expect(html).toContain('Stop');
    expect(html).not.toContain('← Back');
  });

  it('offers the chat for a parked question row', () => {
    const html = render(questionRow(), screen({ discussId: 'IDEA-7' }));
    expect(html).toContain('parked for 2d');
    expect(html).toContain('Discuss in chat');
  });

  it('opens a reply as formatted text with its idea', () => {
    const html = render(replyRow('**Done**, see IDEA-8'), screen());
    expect(html).toContain('<strong>Done</strong>');
    expect(html).toContain('IDEA-8</button>');
    expect(html).toContain('Open IDEA-7');
  });

  it('says why a run failed', () => {
    const row = taskRow({
      outcome: 'error',
      source: { kind: 'task', entry: entry({ outcome: 'error', reason: 'Tests failed' }) },
    });
    expect(render(row, screen())).toContain('Tests failed');
  });

  it('offers the later run instead of controlling it from a finished one', () => {
    const html = render(taskRow(), screen({ laterRun: task({ id: 'r2' }) }));
    expect(html).toContain('Open the run in progress');
    expect(html).not.toContain('>Stop<');
  });

  it('moves the facts beside the entry on a wide screen', () => {
    const html = renderToStaticMarkup(
      <EntryView
        row={taskRow()}
        screen={screen()}
        wide
        onOpenIdea={noop}
        onOpenRun={noop}
        onDiscuss={noop}
      />,
    );
    expect(html).toContain('aria-label="Details"');
    expect(html.match(/13s/g)).toHaveLength(1);
  });
});

describe('row details', () => {
  it('previews a reply as one plain line', () => {
    expect(rowDetail(replyRow('**Got it**\n\n- see `x`'))).toBe('Got it - see x');
  });

  it('sums up a run, or says why it failed', () => {
    expect(rowDetail(taskRow({ durationMs: 12_500, costUsd: 0.5 }))).toBe('phase · 13s · $0.50');
    const failed = taskRow({
      outcome: 'error',
      source: { kind: 'task', entry: entry({ reason: 'Tests failed' }) },
    });
    expect(rowDetail(failed)).toBe('phase · Tests failed');
  });

  it('lists only the facts a run has', () => {
    const bare = taskRow({ source: { kind: 'task', entry: entry({ usage: undefined }) } });
    expect(entryFigures(bare).map((figure) => figure.label)).toEqual(['Kind', 'Started', 'Ended']);
  });
});
