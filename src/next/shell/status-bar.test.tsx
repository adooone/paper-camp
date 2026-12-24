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
    changedFileCount: 3,
    failingCheckCount: 1,
    agentNotSignedIn: false,
    capabilityGapCount: 0,
    unreadNotificationCount: 177,
    unansweredChatQuestionCount: 0,
  }),
}));

describe('StatusBar', () => {
  const html = renderToStaticMarkup(<StatusBar onOpen={() => {}} />);

  it('gives every item and tool an icon', () => {
    const buttons = html.match(/<button.*?<\/button>/g) ?? [];
    expect(buttons).toHaveLength(5);
    expect(buttons.every((button) => button.includes('<svg'))).toBe(true);
  });

  it('names the icon-only tools', () => {
    expect(html).toContain('aria-label="Open this page in the classic desk"');
    expect(html).toContain('aria-label="Refresh data"');
  });

  it('leaves the unread count to the sidebar', () => {
    expect(html).not.toContain('177');
  });
});
