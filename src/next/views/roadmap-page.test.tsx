import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ResolvedRoadmap, ResolvedRoadmapItem } from '@/types/index';
import { RoadmapPage } from './roadmap-page';

const mocks = vi.hoisted(() => ({
  screen: {} as unknown,
  wide: true,
  item: undefined as string | undefined,
}));

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => () => {},
  useParams: () => ({ item: mocks.item }),
}));
vi.mock('@/app/hooks/use-media-query', () => ({ useMediaQuery: () => mocks.wide }));
vi.mock('../hooks/use-roadmap-screen', () => ({ useRoadmapScreen: () => mocks.screen }));
vi.mock('../hooks/use-add-roadmap-item', () => ({ useAddRoadmapItem: () => async () => null }));
vi.mock('../hooks/use-project-name', () => ({ useProjectName: () => 'paper-camp' }));
vi.mock('../hooks/use-roadmap-item-screen', () => ({
  useRoadmapItemActions: () => ({ busy: false, error: null }),
}));

const item = (name: string, extra: Partial<ResolvedRoadmapItem> = {}): ResolvedRoadmapItem => ({
  name,
  description: `About ${name}`,
  candidates: [],
  linked: [],
  ideas: [],
  rollup: { total: 2, done: 2, open: 0 },
  state: 'in-progress',
  readyToShip: true,
  ...extra,
});

const roadmap: ResolvedRoadmap = {
  goal: 'A calm desk. And more.',
  horizons: [
    {
      title: 'Horizon 1 — Now',
      intro: '',
      items: [
        item('Packaging', {
          ideas: [
            {
              id: 'IDEA-1',
              title: 'Ship it',
              status: 'done',
              released: true,
              created: '2026-01-02',
              phases: [],
            },
          ],
        }),
      ],
      rollup: { total: 2, done: 2, open: 0 },
    },
    {
      title: 'Horizon 2 — Later',
      intro: '',
      items: [item('Hosting', { state: 'not-started', readyToShip: false })],
      rollup: { total: 0, done: 0, open: 0 },
    },
  ],
  standingConcerns: [item('Testing')],
  unfiled: [],
};

const render = ({
  wide = true,
  search = '',
  open,
}: {
  wide?: boolean;
  search?: string;
  open?: string;
} = {}) => {
  mocks.wide = wide;
  mocks.item = open;
  mocks.screen = { load: 'ready', roadmap, search, setSearch: () => {}, reload: async () => {} };
  return renderToStaticMarkup(<RoadmapPage />);
};

describe('RoadmapPage', () => {
  it('puts the goal, the states and the concerns beside the horizons', () => {
    const html = render();
    expect(html).toContain('A calm desk.');
    expect(html).toContain('Filter by state');
    expect(html.indexOf('Open Testing')).toBeLessThan(html.indexOf('Open Packaging'));
  });

  it('keeps the concerns below the horizons on a phone, with no state filter', () => {
    const html = render({ wide: false });
    expect(html).not.toContain('Filter by state');
    expect(html.indexOf('Open Testing')).toBeGreaterThan(html.indexOf('Open Packaging'));
  });

  it('drops the horizons a search empties, and says so once when it finds nothing', () => {
    const found = render({ search: 'hosting' });
    expect(found).toContain('Later');
    expect(found).not.toContain('Now');
    expect(render({ search: 'zzz' }).match(/No item matches/g)).toHaveLength(1);
  });

  it('leads a finished item with Mark shipped and shows its closed ideas', () => {
    const html = render({ open: 'Packaging' });
    expect(html.indexOf('Mark shipped')).toBeLessThan(html.indexOf('Promote to idea'));
    expect(html).toContain('Open IDEA-1');
    expect(html).not.toContain('drafted');
  });

  it('offers no actions on a standing concern', () => {
    const html = render({ open: 'Testing' });
    expect(html).toContain('edited in ROADMAP.md');
    expect(html).not.toContain('Mark shipped');
  });
});
