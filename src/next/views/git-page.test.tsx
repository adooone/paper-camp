import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { GitScreenState } from '../hooks/use-git-screen';
import { GitPage } from './git-page';

const mocks = vi.hoisted(() => ({ screen: {} as unknown, wide: true }));

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }));
vi.mock('@/app/hooks/use-media-query', () => ({ useMediaQuery: () => mocks.wide }));
vi.mock('../hooks/use-git-screen', () => ({ useGitScreen: () => mocks.screen }));
vi.mock('../hooks/use-project-name', () => ({ useProjectName: () => 'paper-camp' }));

const screen = (changed: number): Partial<GitScreenState> => ({
  load: 'ready',
  repo: {
    branch: 'main',
    entries: Array.from({ length: changed }, (_, index) => ({
      path: `src/file-${index}.ts`,
      status: ' M',
      staged: false,
    })),
    stashes: [{ index: 0, branch: 'main', message: 'WIP', ageDays: 2, own: false }],
    ahead: 0,
    behind: 0,
    diverged: false,
    hygiene: 'dirty',
  },
  commits: [],
  commitsFailed: false,
  hasMoreCommits: false,
  running: null,
  outcome: null,
});

const render = (state: Partial<GitScreenState>, wide = true) => {
  mocks.screen = state;
  mocks.wide = wide;
  return renderToStaticMarkup(<GitPage />);
};

describe('GitPage', () => {
  it('cuts a long list of changes and offers the rest', () => {
    const html = render(screen(40));
    expect(html.match(/Open the diff of/g)).toHaveLength(15);
    expect(html).toContain('Show all 40');
    expect(render(screen(3))).not.toContain('Show all');
  });

  it('opens a stash from the side column, and below the changes on a phone', () => {
    const wide = render(screen(1));
    expect(wide).toContain('Look inside stash 0');
    expect(wide.indexOf('Look inside stash')).toBeLessThan(wide.indexOf('Open the diff'));
    const phone = render(screen(1), false);
    expect(phone.indexOf('Look inside stash')).toBeGreaterThan(phone.indexOf('Open the diff'));
  });

  it('says when only the commits are missing', () => {
    expect(render({ ...screen(0), commitsFailed: true })).toContain('read the commits');
  });
});
