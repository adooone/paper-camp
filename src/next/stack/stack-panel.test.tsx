import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StackDockState } from '../hooks/use-stack-dock';
import { StackPanel } from './stack-panel';

const useStackPanel = vi.hoisted(() => vi.fn());

vi.mock('@/app/hooks/use-stack-panel', () => ({ useStackPanel }));
vi.mock('./agent-section', () => ({ AgentSection: () => null }));
vi.mock('./desk-section', () => ({ DeskSection: () => null }));
vi.mock('./version-footer', () => ({ VersionFooter: () => null }));
vi.mock('@/app/hooks/use-ci-release', () => ({ useCiRelease: () => ({ ci: null }) }));

const noop = () => {};

const renderDock = (state: Pick<StackDockState, 'docked' | 'collapsed' | 'open'>) => {
  const html = renderToStaticMarkup(
    <StackPanel dock={{ ...state, show: noop, hide: noop, toggleCollapsed: noop }} />,
  );
  const [isOpen] = useStackPanel.mock.calls[0] as [boolean];
  return { html, isOpen };
};

describe('StackPanel', () => {
  beforeEach(() => {
    useStackPanel.mockReset().mockReturnValue({ panelRef: { current: null }, agentActive: false });
  });

  it('keeps the collapsed rail clickable', () => {
    const { html, isOpen } = renderDock({ docked: true, collapsed: true, open: false });
    expect(html).toContain('aria-label="Expand the Stack"');
    expect(isOpen).toBe(true);
  });

  it('counts an undocked panel as closed until it is shown', () => {
    const { html, isOpen } = renderDock({ docked: false, collapsed: false, open: false });
    expect(html).toContain('aria-label="Open stack panel"');
    expect(isOpen).toBe(false);
  });
});
