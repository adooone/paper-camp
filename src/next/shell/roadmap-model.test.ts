import { describe, expect, it } from 'vitest';
import type { ResolvedRoadmap, ResolvedRoadmapHorizon, ResolvedRoadmapItem } from '@/types/index';
import {
  goalLine,
  horizonSummary,
  isNameTaken,
  itemDetail,
  itemExceptionStamp,
  itemFigures,
  itemStateStamp,
  matchesSearch,
  openUnfiled,
  rollupFigure,
  stateOptions,
  visibleHorizons,
} from './roadmap-model';

const item = (extra: Partial<ResolvedRoadmapItem> = {}): ResolvedRoadmapItem => ({
  name: 'Offline mode',
  description: 'Work without the daemon',
  candidates: [],
  linked: [],
  ideas: [],
  rollup: { total: 4, done: 1, open: 3 },
  state: 'in-progress',
  readyToShip: false,
  ...extra,
});

describe('item stamps', () => {
  it('maps each state and flags an item ready to ship', () => {
    expect(itemStateStamp(item({ state: 'not-started' }))).toEqual({
      label: 'not started',
      meaning: 'idle',
    });
    expect(itemStateStamp(item())).toEqual({ label: 'in progress', meaning: 'parked' });
    expect(itemStateStamp(item({ readyToShip: true }))).toEqual({
      label: 'ready to ship',
      meaning: 'running',
    });
    expect(itemStateStamp(item({ state: 'shipped' }))).toEqual({
      label: 'shipped',
      meaning: 'done',
    });
  });
});

describe('item copy', () => {
  it('summarises the rollup and the thought count', () => {
    expect(itemDetail(item())).toBe('1 of 4 shipped · 3 open');
    expect(itemDetail(item({ rollup: { total: 0, done: 0, open: 0 }, candidates: ['a'] }))).toBe(
      'No ideas yet · 1 thought',
    );
    expect(itemDetail(item({ candidates: ['a', 'b'] }))).toBe(
      '1 of 4 shipped · 3 open · 2 thoughts',
    );
  });

  it('leaves the zeros out', () => {
    const rollup = { total: 4, done: 4, open: 0 };
    expect(itemDetail(item({ rollup }))).toBe('4 of 4 shipped');
    expect(horizonSummary({ title: 'Now', intro: '', items: [item()], rollup })).toBe(
      '4 of 4 ideas shipped',
    );
  });

  it('shows a dash for an empty rollup', () => {
    expect(rollupFigure({ total: 0, done: 0, open: 0 })).toBe('—');
    expect(rollupFigure({ total: 5, done: 2, open: 3 })).toBe('2/5');
  });

  it('counts the items not started in a horizon', () => {
    const horizon: ResolvedRoadmapHorizon = {
      title: 'Now',
      intro: '',
      items: [item({ state: 'not-started' }), item()],
      rollup: { total: 8, done: 2, open: 6 },
    };
    expect(horizonSummary(horizon)).toBe('2 of 8 ideas shipped · 1 item not started');
  });
});

describe('unfiled and search', () => {
  it('drops closed ideas from the unfiled list', () => {
    const ref = (id: string, status: 'idea' | 'done' | 'dropped') => ({ id, title: id, status });
    expect(openUnfiled([ref('a', 'idea'), ref('b', 'done'), ref('c', 'dropped')])).toEqual([
      ref('a', 'idea'),
    ]);
  });

  it('matches the name, description or a thought, case-insensitively', () => {
    expect(matchesSearch(item(), '')).toBe(true);
    expect(matchesSearch(item(), 'OFFLINE')).toBe(true);
    expect(matchesSearch(item(), 'daemon')).toBe(true);
    expect(matchesSearch(item({ candidates: ['Sync later'] }), 'sync')).toBe(true);
    expect(matchesSearch(item(), 'zzz')).toBe(false);
  });

  it('cuts the goal at its first sentence', () => {
    expect(goalLine('Ship it. Then rest.')).toBe('Ship it.');
    expect(goalLine('No full stop here')).toBe('No full stop here');
    expect(goalLine('**Ship** the _desk_ via [[IDEA-3]] and [docs](/docs). Later.')).toBe(
      'Ship the desk via IDEA-3 and docs.',
    );
    expect(goalLine('**A desk that\nships.** Then more.')).toBe('A desk that ships.');
  });
});

describe('itemExceptionStamp', () => {
  it('stamps only an item ready to ship', () => {
    expect(itemExceptionStamp(item())).toBeNull();
    expect(itemExceptionStamp(item({ state: 'not-started' }))).toBeNull();
    expect(itemExceptionStamp(item({ readyToShip: true }))).toEqual({
      label: 'ready to ship',
      meaning: 'running',
    });
  });
});

describe('narrowing the map', () => {
  const horizon = (title: string, items: ResolvedRoadmapItem[]): ResolvedRoadmapHorizon => ({
    title,
    intro: '',
    items,
    rollup: { total: 0, done: 0, open: 0 },
  });
  const horizons = [
    horizon('Horizon 1 — Now', [item({ readyToShip: true }), item({ name: 'Sync' })]),
    horizon('Horizon 2 — Later', [item({ name: 'Hosting', state: 'not-started' })]),
    horizon('Horizon 3 — Someday', []),
  ];
  const roadmap: ResolvedRoadmap = {
    goal: '',
    horizons,
    standingConcerns: [item({ name: 'Testing' })],
    unfiled: [],
  };

  it('counts only the states in use, with ready to ship apart from in progress', () => {
    expect(stateOptions(roadmap).map(({ id, count }) => [id, count])).toEqual([
      ['in-progress', 1],
      ['ready', 1],
      ['not-started', 1],
    ]);
  });

  it('keeps an empty horizon until something narrows the list', () => {
    expect(visibleHorizons(horizons, '', null)).toHaveLength(3);
    expect(visibleHorizons(horizons, '', 'ready').map((entry) => entry.title)).toEqual([
      'Horizon 1 — Now',
    ]);
    expect(visibleHorizons(horizons, 'hosting', null)[0]?.items).toHaveLength(1);
    expect(visibleHorizons(horizons, 'hosting', 'ready')).toEqual([]);
  });

  it('knows a name in use on any horizon or concern', () => {
    expect(isNameTaken(roadmap, ' sync ')).toBe(true);
    expect(isNameTaken(roadmap, 'testing')).toBe(true);
    expect(isNameTaken(roadmap, 'New')).toBe(false);
  });

  it('leaves the horizon and state out for a standing concern', () => {
    const labels = (horizonTitle: string | null) =>
      itemFigures({ item: item(), horizonTitle }).map((figure) => figure.label);
    expect(labels('Horizon 1 — Now')).toEqual(['Horizon', 'State', 'Ideas shipped']);
    expect(labels(null)).toEqual(['Ideas shipped']);
  });
});
