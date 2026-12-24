import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { sidebarNav } from './nav-groups';
import type { Screen } from './screens';
import { Sidebar } from './sidebar';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

const render = (current: Screen) =>
  renderToStaticMarkup(
    <Sidebar
      nav={sidebarNav({ review: 0, unread: 8 })}
      current={current}
      projectName="paper-camp"
      onOpenSwitcher={() => {}}
    />,
  );

const links = (html: string) => html.match(/<a .*?<\/a>/g) ?? [];

describe('Sidebar', () => {
  it('gives every link an icon and puts Settings last', () => {
    const all = links(render('ideas'));
    expect(all).toHaveLength(12);
    for (const link of all) expect(link).toContain('<svg');
    expect(all.at(-1)).toContain('href="/settings"');
  });

  it('marks only the current screen, pinned Settings included', () => {
    const current = links(render('settings')).filter((link) => link.includes('aria-current'));
    expect(current).toHaveLength(1);
    expect(current[0]).toContain('href="/settings"');
  });

  it('heads the two reference groups and leaves the everyday one bare', () => {
    const html = render('ideas');
    expect(html).toContain('Repository');
    expect(html).toContain('Library');
    expect(html).not.toContain('Work');
  });
});
