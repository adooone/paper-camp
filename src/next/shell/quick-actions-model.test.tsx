import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { EntityDetailEntry } from '@/types/index';
import type { IdeaQuickActions } from '../hooks/use-idea-quick-actions';
import { QuickActionsPanel } from '../idea/quick-actions';
import {
  canBranch,
  canDrop,
  completionRoute,
  moveTargets,
  parseOrder,
  prCompletionMissing,
  waitingNote,
} from './quick-actions-model';

const noop = () => {};

const idea = (extra: Partial<EntityDetailEntry> = {}): EntityDetailEntry => ({
  id: 'IDEA-7',
  title: 'Make it sing',
  status: 'review',
  created: '2026-11-01',
  tags: [],
  needs: [],
  body: '',
  phases: [{ done: true, text: 'Only' }],
  ...extra,
});

const pr = { number: 3, state: 'open', url: 'u' } as EntityDetailEntry['pr'];

const quick = (extra: Partial<IdeaQuickActions> = {}): IdeaQuickActions => ({
  branch: 'main',
  canBranch: true,
  completion: 'direct',
  completionMissing: [],
  canDrop: true,
  subjects: ['App UI'],
  subject: undefined,
  showOrder: true,
  orderText: '2',
  setOrderText: noop,
  busy: null,
  note: null,
  createBranch: noop,
  complete: noop,
  drop: noop,
  setSubject: noop,
  commitOrder: noop,
  ...extra,
});

describe('quick actions', () => {
  it('offers a branch only off the idea’s own branch, and never for a board', () => {
    expect(canBranch(idea(), 'review', 'main')).toBe(true);
    expect(canBranch(idea(), 'review', 'feat/idea-7-make-it-sing')).toBe(false);
    expect(canBranch(idea({ kind: 'board' }), 'review', 'main')).toBe(false);
    expect(canBranch(idea(), 'done', 'main')).toBe(false);
  });

  it('completes through the PR when there is one, on main when the phases are done', () => {
    expect(completionRoute(idea({ pr }), 'review')).toBe('pr');
    expect(completionRoute(idea(), 'review')).toBe('direct');
    expect(completionRoute(idea({ phases: [{ done: false, text: 'x' }] }), 'review')).toBeNull();
    expect(completionRoute(idea(), 'in-progress')).toBeNull();
  });

  it('lists what a PR completion still waits on', () => {
    expect(prCompletionMissing(idea({ pr }), true, 0)).toEqual([]);
    expect(prCompletionMissing(idea({ pr }), null, 2)).toEqual([
      'commit or stash the changes',
      'wait for CI',
    ]);
    expect(waitingNote(['wait for CI'])).toBe('Waiting on wait for CI');
    expect(waitingNote([])).toBeUndefined();
  });

  it('moves between working statuses and leaves done and dropped to their own actions', () => {
    expect(moveTargets('review')).toEqual(['in-progress']);
    expect(canDrop('review')).toBe(true);
    expect(canDrop('done')).toBe(false);
  });

  it('reads a run order only as a positive whole number', () => {
    expect(parseOrder(' 3 ')).toBe(3);
    expect(parseOrder('0')).toBeNull();
    expect(parseOrder('1.5')).toBeNull();
    expect(parseOrder('')).toBeNull();
  });
});

describe('QuickActionsPanel', () => {
  const render = (actions: IdeaQuickActions) =>
    renderToStaticMarkup(
      <QuickActionsPanel
        status="review"
        progress="1 / 1  (100%)"
        actionBar={null}
        quick={actions}
        moves={['in-progress']}
        moveBusy={null}
        locked={false}
        onMove={noop}
        onDiscuss={noop}
      />,
    );

  it('lists the idea’s actions and fields', () => {
    const html = render(quick());
    for (const text of [
      'Create branch',
      'On main, not this idea&#x27;s',
      'Complete idea',
      'Move to in progress',
      'Discuss in chat',
      'Mark dropped',
      'Subject',
      'Run order',
    ]) {
      expect(html).toContain(text);
    }
  });

  it('holds completion back with what it waits on', () => {
    const html = render(quick({ completion: 'pr', completionMissing: ['wait for CI'] }));
    expect(html).toContain('Waiting on wait for CI');
    expect(html).toMatch(/disabled=""[^>]*>[\s\S]*?Complete idea/);
  });
});
