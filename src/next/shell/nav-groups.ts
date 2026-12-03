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
  label: string;
  items: NavItem[];
}

export const OVERVIEW_TITLE = 'Overview';

const GROUPS: readonly { label: string; screens: readonly Screen[] }[] = [
  { label: 'Work', screens: ['projects', 'ideas', 'queue', 'chat', 'log'] },
  { label: 'Repository', screens: ['git', 'diff'] },
  { label: 'Project', screens: ['roadmap', 'docs', 'night', 'stats', 'settings'] },
];

const countFor = (screen: Screen, counts: NavCounts): number | undefined => {
  if (screen === 'ideas') return counts.review || undefined;
  if (screen === 'log') return counts.unread || undefined;
  return undefined;
};

export const wideTitle = (screen: Screen): string =>
  screen === 'projects' ? OVERVIEW_TITLE : SCREEN_TITLES[screen];

export const navGroups = (counts: NavCounts): NavGroup[] =>
  GROUPS.map(({ label, screens }) => ({
    label,
    items: screens.map((screen) => ({
      screen,
      label: wideTitle(screen),
      path: SCREEN_PATHS[screen],
      count: countFor(screen, counts),
    })),
  }));
