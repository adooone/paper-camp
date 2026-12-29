import { describe, expect, it } from 'vitest';
import type { BatchPreviewItem } from '@/app/services/batch-api';
import {
  formatCost,
  itemDetail,
  moveTarget,
  needsSync,
  pruneToReady,
  queueTotals,
  readinessStamp,
  readyIds,
  settledLine,
  splitRunnable,
  totalsLine,
  unplannedIds,
} from './queue-model';

const item = (id: string, overrides: Partial<BatchPreviewItem> = {}): BatchPreviewItem => ({
  id,
  title: `Idea ${id}`,
  readiness: { ready: true },
  phaseCount: 2,
  costEstimateUsd: 1.5,
  ...overrides,
});

const blocked = (id: string): BatchPreviewItem =>
  item(id, {
    readiness: { ready: false, reason: 'needs', message: 'waits for IDEA-1' },
    costEstimateUsd: null,
  });

describe('queue model', () => {
  it('formats a cost estimate, with a floor for fractions of a cent', () => {
    expect(formatCost(null)).toBe('—');
    expect(formatCost(0.004)).toBe('<$0.01');
    expect(formatCost(0)).toBe('$0.00');
    expect(formatCost(2.456)).toBe('$2.46');
  });

  it('picks the ready ideas in run order', () => {
    expect(readyIds([item('A'), blocked('B'), item('C')])).toEqual(['A', 'C']);
  });

  it('totals the phases and cost of the picked ideas only', () => {
    const order = [item('A'), blocked('B'), item('C', { phaseCount: 1, costEstimateUsd: 0.5 })];
    const totals = queueTotals(order, new Set(['A', 'C']));
    expect(totals).toEqual({ count: 2, phases: 3, costUsd: 2 });
    expect(totalsLine(totals)).toBe('2 ideas · 3 phases · ~$2.00');
    expect(totalsLine({ count: 1, phases: 1, costUsd: 0 })).toBe('1 idea · 1 phase · ~$0.00');
  });

  it('turns a move into the one-based slot, and nothing past either end', () => {
    const order = [item('A'), item('B'), item('C')];
    expect(moveTarget(order, 'B', -1)).toBe(1);
    expect(moveTarget(order, 'B', 1)).toBe(3);
    expect(moveTarget(order, 'A', -1)).toBeNull();
    expect(moveTarget(order, 'C', 1)).toBeNull();
    expect(moveTarget(order, 'Z', 1)).toBeNull();
  });

  it('steps over an idea the page leaves out of the order', () => {
    const order = [item('A'), item('B', { phaseCount: 0 }), item('C')];
    expect(moveTarget(order, 'A', 1)).toBe(3);
    expect(moveTarget(order, 'C', -1)).toBe(1);
  });

  it('leaves an idea waiting on another where it is', () => {
    const order = [item('A'), item('B'), blocked('C')];
    expect(moveTarget(order, 'C', -1)).toBeNull();
    expect(moveTarget(order, 'B', 1)).toBeNull();
  });

  it('describes an item and stamps its readiness', () => {
    expect(itemDetail(item('A'))).toBe('2 phases · $1.50');
    expect(itemDetail(item('A', { phaseCount: 1, costEstimateUsd: null }))).toBe('1 phase · —');
    expect(readinessStamp(item('A'))).toEqual({ label: 'ready', meaning: 'done' });
    expect(readinessStamp(blocked('B'))).toEqual({ label: 'waits for IDEA-1', meaning: 'parked' });
  });

  it('drops picks that stopped being ready', () => {
    const order = [item('A'), blocked('B')];
    expect([...pruneToReady(new Set(['A', 'B', 'Z']), order)]).toEqual(['A']);
  });

  it('syncs only when behind or diverged', () => {
    expect(needsSync('behind')).toBe(true);
    expect(needsSync('diverged')).toBe(true);
    expect(needsSync('clean')).toBe(false);
    expect(needsSync('dirty')).toBe(false);
  });

  it('lists the backlog ideas that still need a plan', () => {
    expect(
      unplannedIds([
        { id: 'A', title: 'a', hasPhases: false },
        { id: 'B', title: 'b', hasPhases: true },
      ]),
    ).toEqual(['A']);
  });
});

describe('splitRunnable', () => {
  it('keeps ideas with phases left in the order and names the rest', () => {
    const { runnable, settled } = splitRunnable([
      item('IDEA-1'),
      item('IDEA-2', { phaseCount: 0 }),
      item('IDEA-3', { phaseCount: 0 }),
    ]);
    expect(runnable.map(({ id }) => id)).toEqual(['IDEA-1']);
    expect(settledLine(settled)).toBe('Nothing left for an agent in IDEA-2, IDEA-3.');
  });
});
