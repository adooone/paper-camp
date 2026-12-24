import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

interface ControlSlots {
  tabs: HTMLElement | null;
  actions: HTMLElement | null;
}

export interface ControlSlotRefs {
  tabs: (element: HTMLElement | null) => void;
  actions: (element: HTMLElement | null) => void;
}

const SlotsContext = createContext<ControlSlots | null>(null);

export const PageControlsProvider = SlotsContext.Provider;

export function useControlSlots(): { slots: ControlSlots; refs: ControlSlotRefs } {
  const [tabs, setTabs] = useState<HTMLElement | null>(null);
  const [actions, setActions] = useState<HTMLElement | null>(null);
  return useMemo(
    () => ({ slots: { tabs, actions }, refs: { tabs: setTabs, actions: setActions } }),
    [tabs, actions],
  );
}

interface PageControlsProps {
  tabs?: ReactNode;
  actions?: ReactNode;
}

/** A page's own controls: in the title row on a wide screen, where they are written on a phone. */
export function PageControls({ tabs, actions }: PageControlsProps) {
  const slots = useContext(SlotsContext);
  if (!slots) {
    return (
      <>
        {actions}
        {tabs}
      </>
    );
  }
  return (
    <>
      {slots.tabs ? createPortal(tabs, slots.tabs) : null}
      {slots.actions ? createPortal(actions, slots.actions) : null}
    </>
  );
}
