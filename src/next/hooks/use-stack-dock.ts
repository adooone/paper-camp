import { useCallback, useState } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import { STACK_DOCK_QUERY, WIDE_QUERY } from '../shell/screens';

export interface StackDockState {
  docked: boolean;
  collapsed: boolean;
  open: boolean;
  show: () => void;
  hide: () => void;
  toggleCollapsed: () => void;
}

const COLLAPSED_KEY = 'paper-camp:next:stack-collapsed';

const readCollapsed = (): boolean | null => {
  if (typeof window === 'undefined') return null;
  const stored = window.localStorage.getItem(COLLAPSED_KEY);
  return stored === null ? null : stored === 'true';
};

export function useStackDock(): StackDockState {
  const docked = useMediaQuery(WIDE_QUERY);
  const roomy = useMediaQuery(STACK_DOCK_QUERY);
  const [chosen, setChosen] = useState<boolean | null>(readCollapsed);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const collapsed = docked && (chosen ?? !roomy);
  const toggleCollapsed = useCallback(() => {
    const next = !collapsed;
    window.localStorage.setItem(COLLAPSED_KEY, String(next));
    setChosen(next);
  }, [collapsed]);
  return {
    docked,
    collapsed,
    open: (docked && !collapsed) || overlayOpen,
    show: () => setOverlayOpen(true),
    hide: () => setOverlayOpen(false),
    toggleCollapsed,
  };
}
