import { useNavigate, useRouterState } from '@tanstack/react-router';
import { useState } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import { useWorklist } from '@/app/hooks/use-worklist';
import { HUB_DESK_PATH } from '@/app/services/desk-links';
import { type SidebarNav, sidebarNav, wideTitle } from '../shell/nav-groups';
import { openDesk } from '../shell/open-desk';
import {
  type Crumb,
  crumbsOf,
  SCREEN_PATHS,
  SCREEN_TITLES,
  type Screen,
  screenOf,
  type TabId,
  tabOf,
  WIDE_QUERY,
} from '../shell/screens';
import { useProjectNameState } from './use-project-name';
import { useProjectState } from './use-project-state';
import { type ProjectSwitcherState, useProjectSwitcher } from './use-project-switcher';
import { useLogSnapshot } from './use-runs-snapshot';

export interface ShellState {
  title: string;
  crumbs: Crumb[];
  openPath: (path: string) => void;
  screen: Screen;
  nav: SidebarNav;
  stamp: string | undefined;
  projectName: string | null;
  projectLoading: boolean;
  tab: TabId;
  wide: boolean;
  switcherOpen: boolean;
  openSwitcher: () => void;
  closeSwitcher: () => void;
  selectTab: (tab: TabId) => void;
  addMachine: () => void;
  switcher: ProjectSwitcherState;
}

export function useShell(): ShellState {
  useProjectState();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const project = useProjectNameState();
  const switcher = useProjectSwitcher();
  const { unreadCount } = useLogSnapshot();
  const { worklist } = useWorklist();
  const review = (worklist ?? []).filter((entry) => entry.status === 'review').length;
  const screen: Screen = screenOf(pathname);
  return {
    title: wide ? wideTitle(screen) : SCREEN_TITLES[screen],
    crumbs: wide ? crumbsOf(pathname, wideTitle(screen)) : [],
    openPath: (path) => void navigate({ to: path }),
    screen,
    nav: sidebarNav({ review, unread: unreadCount }),
    stamp: !wide && screen === 'log' && unreadCount > 0 ? `${unreadCount} unread` : undefined,
    projectName: project.name,
    projectLoading: project.loading,
    tab: tabOf(screen),
    wide,
    switcherOpen,
    openSwitcher: () => setSwitcherOpen(true),
    closeSwitcher: () => setSwitcherOpen(false),
    selectTab: (tab) => void navigate({ to: SCREEN_PATHS[tab] }),
    addMachine: () => openDesk(HUB_DESK_PATH),
    switcher,
  };
}
