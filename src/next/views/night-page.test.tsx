import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NightSuggestionEntry } from '@/types/index';
import { NightPage } from './night-page';

const mocks = vi.hoisted(() => ({ screen: {} as unknown, wide: true, fixes: [] as unknown[] }));

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }));
vi.mock('@dendelion/folk-ui', () => ({ useToast: () => ({ toast: () => {} }) }));
vi.mock('@/app/hooks/use-media-query', () => ({ useMediaQuery: () => mocks.wide }));
vi.mock('../hooks/use-night-screen', () => ({ useNightScreen: () => mocks.screen }));
vi.mock('../hooks/use-project-name', () => ({ useProjectName: () => 'paper-camp' }));
vi.mock('../shell/open-desk', () => ({ openDesk: () => {} }));
vi.mock('@/app/stores/app-store', () => ({ useAppStore: () => () => {} }));
vi.mock('@/app/features/plans/hooks/use-finding-fix-task', () => ({
  useFindingFixTask: (_findings: unknown, options: unknown) => {
    mocks.fixes.push(options);
    return { launching: false, launchFix: async () => {} };
  },
}));

const finding = (file: string, extra: Partial<NightSuggestionEntry> = {}) => ({
  date: '2026-09-10',
  check: 'bugs',
  chunk: 'src/core',
  file: `src/core/${file}`,
  line: 12,
  commit: 'abc1234',
  severity: 'high' as const,
  message: `Trouble in ${file}.`,
  ...extra,
});

const render = (findings: NightSuggestionEntry[], extra: object = {}) => {
  mocks.screen = {
    load: 'ready',
    report: { date: '2026-09-10', passCount: 1, costUsd: 0.5, findings },
    health: { generatedAt: '', chunks: [{ path: 'src/next', score: 63, lastReviewedAt: null }] },
    status: { enabled: true, pausedUntil: null },
    ...extra,
  };
  return renderToStaticMarkup(<NightPage />);
};

beforeEach(() => {
  mocks.wide = true;
  mocks.fixes = [];
});

describe('NightPage', () => {
  it('shows every finding in full, with its actions and filters', () => {
    const html = render([finding('a.ts'), finding('b.ts', { severity: 'critical' })]);
    expect(html).toContain('Trouble in a.ts.');
    expect(html.indexOf('Trouble in b.ts.')).toBeLessThan(html.indexOf('Trouble in a.ts.'));
    expect(html).toContain('Fix all 2');
    expect(html).toContain('aria-label="Filter by severity"');
    expect(html).toContain('waits until the open findings are handled');
    expect(html).not.toContain('Areas most in need');
  });

  it('offers one fix, not two, for a lone finding, and stays on the page after it', () => {
    expect(render([finding('a.ts')])).not.toContain('Fix all');
    expect(mocks.fixes).toEqual([{ stay: true }]);
  });

  it('says the shift is off and what would be reviewed when nothing is open', () => {
    const html = render([], { status: { enabled: false, pausedUntil: null } });
    expect(html).toContain('while the night shift is off for this project');
    expect(html).toContain('Off for this project');
    expect(html).toContain('src/next');
    expect(html).toContain('never reviewed');
  });

  it('keeps the filters off a phone', () => {
    mocks.wide = false;
    const html = render([finding('a.ts')]);
    expect(html).not.toContain('Filter by severity');
    expect(html).toContain('Night shift');
  });

  it('tells a failed load from an empty report', () => {
    const html = render([], { load: 'unreachable', report: undefined });
    expect(html).toContain('load the night report.');
    expect(html).not.toContain('No open findings');
  });
});
