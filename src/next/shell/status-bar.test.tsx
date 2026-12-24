import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { StatusBar } from './status-bar';

vi.mock('@/app/features/plans/actions/refresh-button', () => ({
  useRefreshAll: () => ({ refresh: () => {}, refreshing: false }),
}));
vi.mock('@/app/hooks/use-status-bar', () => ({
  useStatusBar: () => ({
    gitBranch: 'main',
    gitAhead: 0,
    changedFileCount: 0,
    failingCheckCount: 0,
    agentNotSignedIn: false,
    capabilityGapCount: 0,
    unreadNotificationCount: 177,
    unansweredChatQuestionCount: 0,
  }),
}));
vi.mock('../hooks/use-runs-snapshot', () => ({ useLogSnapshot: () => ({ unreadCount: 8 }) }));

describe('StatusBar', () => {
  it('counts the unread entries the Log lists', () => {
    const html = renderToStaticMarkup(<StatusBar onOpen={() => {}} />);
    expect(html).toContain('8 unread');
    expect(html).not.toContain('177');
  });
});
