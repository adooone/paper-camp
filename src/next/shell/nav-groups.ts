import { SCREEN_PATHS, SCREEN_TITLES, type Screen } from './screens';

export interface NavCounts {
  review: number;
  unread: number;
}

export interface NavItem {
  screen: Screen;
  label: string;
  path: string;
  count?: number;
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

export interface SidebarNav {
  groups: NavGroup[];
  pinned: NavItem;
}

export const OVERVIEW_TITLE = 'Overview';

const GROUPS: readonly { label?: string; screens: readonly Screen[] }[] = [
  { screens: ['projects', 'ideas', 'queue', 'chat', 'log'] },
  { label: 'Repository', screens: ['git', 'diff'] },
  { label: 'Library', screens: ['roadmap', 'docs', 'night', 'stats'] },
];

const countFor = (screen: Screen, counts: NavCounts): number | undefined => {
  if (screen === 'ideas') return counts.review || undefined;
  if (screen === 'log') return counts.unread || undefined;
  return undefined;
};

export const wideTitle = (screen: Screen): string =>
  screen === 'projects' ? OVERVIEW_TITLE : SCREEN_TITLES[screen];

const navItem = (screen: Screen, counts: NavCounts): NavItem => ({
  screen,
  label: wideTitle(screen),
  path: SCREEN_PATHS[screen],
  count: countFor(screen, counts),
});

export const sidebarNav = (counts: NavCounts): SidebarNav => ({
  groups: GROUPS.map(({ label, screens }) => ({
    label,
    items: screens.map((screen) => navItem(screen, counts)),
  })),
  pinned: navItem('settings', counts),
});
