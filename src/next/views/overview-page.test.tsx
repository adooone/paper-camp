import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { OverviewScreenState } from '../hooks/use-overview-screen';
import { OverviewPage } from './overview-page';

const useOverviewScreen = vi.hoisted(() => vi.fn());

vi.mock('../hooks/use-overview-screen', () => ({ useOverviewScreen }));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }));

const renderPage = (state: Partial<OverviewScreenState> = {}) => {
  useOverviewScreen.mockReturnValue({
    load: 'ready',
    running: [],
    questions: [],
    inReview: [],
    inProgress: [],
    finished: [],
    recentRuns: [],
    findings: null,
    repo: { branch: 'main', line: 'Up to date with the remote' },
    retry: () => {},
    ...state,
  } satisfies OverviewScreenState);
  return renderToStaticMarkup(<OverviewPage />);
};

describe('OverviewPage', () => {
  it('says nothing is waiting only when it could check', () => {
    expect(renderPage()).toContain('Nothing needs you right now.');
    const offline = renderPage({ load: 'unreachable' });
    expect(offline).not.toContain('Nothing needs you right now.');
    expect(offline).toContain('Couldn&#x27;t be checked.');
    expect(offline).toContain('Try again');
  });

  it('counts what waits on the person', () => {
    expect(renderPage({ findings: '3 findings' })).toMatch(/Waiting on you<\/span><span[^>]*>1</);
  });

  it('keeps what needs the person out of the side column', () => {
    const [main, side] = renderPage().split('<aside');
    expect(main).toContain('Waiting on you');
    expect(side).toContain('Repository');
    expect(side).not.toContain('Waiting on you');
  });
});
