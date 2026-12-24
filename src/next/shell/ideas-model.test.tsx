import { describe, expect, it } from 'vitest';
import type { WorklistEntry } from '@/types/index';
import {
  boardTickets,
  firstFilledTab,
  ideaGroups,
  isFoldable,
  matchesQuery,
  progressOf,
  rowFacts,
  statusOf,
  tabCounts,
} from './ideas-model';

const entry = (
  id: string,
  status: WorklistEntry['status'],
  done = 0,
  total = 0,
): WorklistEntry => ({
  id,
  title: `Title of ${id}`,
  status,
  tags: [],
  created: '2026-11-01',
  needs: [],
  phasesDone: done,
  phasesTotal: total,
  active: false,
});

const entries = [
  entry('IDEA-1', 'in-progress', 1, 3),
  entry('IDEA-2', 'idea'),
  entry('IDEA-3', 'review', 2, 2),
  entry('IDEA-4', 'done', 1, 1),
  entry('IDEA-5', 'dropped'),
  entry('IDEA-6', 'planned', 0, 4),
];

describe('boardTickets', () => {
  const ticket = (id: string, parent: string, order?: number): WorklistEntry => ({
    ...entry(id, 'planned'),
    kind: 'ticket',
    parent,
    order,
  });

  it("lists only the board's own tickets, in run order, unranked last", () => {
    const rows = [
      ticket('TICKET-1', 'IDEA-1'),
      ticket('TICKET-2', 'IDEA-1', 2),
      ticket('TICKET-3', 'IDEA-9', 1),
      { ...entry('IDEA-5', 'planned'), kind: 'fix' as const, parent: 'IDEA-1' },
      ticket('TICKET-4', 'IDEA-1', 1),
      ticket('TICKET-5', 'IDEA-1'),
    ];
    expect(boardTickets(rows, 'IDEA-1').map((row) => row.id)).toEqual([
      'TICKET-4',
      'TICKET-2',
      'TICKET-1',
      'TICKET-5',
    ]);
  });
});

describe('ideaGroups', () => {
  it('orders the To Do groups in progress, planned, then ideas', () => {
    const groups = ideaGroups(entries, 'todo');
    expect(groups.map((group) => group.status)).toEqual(['in-progress', 'planned', 'idea']);
    expect(groups[0].entries.map((item) => item.id)).toEqual(['IDEA-1']);
  });

  it('puts review alone in its segment and done before dropped', () => {
    expect(ideaGroups(entries, 'review').map((group) => group.status)).toEqual(['review']);
    expect(ideaGroups(entries, 'done').map((group) => group.status)).toEqual(['done', 'dropped']);
  });

  it('skips groups with nothing in them', () => {
    expect(ideaGroups([entry('IDEA-9', 'idea')], 'todo').map((group) => group.status)).toEqual([
      'idea',
    ]);
    expect(ideaGroups([], 'review')).toEqual([]);
  });
});

describe('finding an idea', () => {
  it('lists the most recently touched first, then the higher number', () => {
    const done = [
      entry('IDEA-9', 'done'),
      { ...entry('IDEA-1', 'done'), updated: '2026-12-20' },
      entry('IDEA-10', 'done'),
    ];
    expect(ideaGroups(done, 'done')[0].entries.map((item) => item.id)).toEqual([
      'IDEA-1',
      'IDEA-10',
      'IDEA-9',
    ]);
  });

  it.each([
    ['', true],
    ['  title OF ', true],
    ['idea-4', true],
    ['roadmap', false],
  ])('matches "%s" against title and id', (query, found) => {
    expect(matchesQuery(entry('IDEA-4', 'done'), query)).toBe(found);
  });
});

describe('tabCounts', () => {
  it('counts every entry under the segment that lists its status', () => {
    expect(tabCounts(entries)).toEqual({ todo: 3, review: 1, done: 2 });
  });
});

describe('row copy', () => {
  it('words progress as n / m phases and omits it without phases', () => {
    expect(progressOf(entries[0])).toBe('1 / 3 phases');
    expect(progressOf(entries[1])).toBeNull();
  });

  it('treats a note-only open status as an idea and folds only dropped', () => {
    expect(statusOf(entry('IDEA-7', 'open'))).toBe('idea');
    expect(isFoldable('dropped')).toBe(true);
    expect(isFoldable('done')).toBe(false);
  });
});

describe('wide list helpers', () => {
  it('opens on the first tab with something in it', () => {
    expect(firstFilledTab(null)).toBe('todo');
    expect(firstFilledTab({ todo: 0, review: 2, done: 5 })).toBe('review');
  });

  it('joins progress and recency, dropping what is missing', () => {
    expect(rowFacts(entry('IDEA-1', 'in-progress', 1, 3), '2d ago')).toBe('1 / 3 phases · 2d ago');
    expect(rowFacts(entry('IDEA-2', 'idea'), 'today')).toBe('today');
  });
});
