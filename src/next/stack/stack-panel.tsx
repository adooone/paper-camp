import { Spinner } from '@dendelion/folk-ui';
import { useStackPanel } from '@/app/hooks/use-stack-panel';
import type { StackDockState } from '../hooks/use-stack-dock';
import { Button } from '../ui/button';
import { chalkSurface } from '../ui/chalk-surface';
import { Sheet } from '../ui/sheet';
import { AgentSection } from './agent-section';
import { DeskSection } from './desk-section';
import styles from './stack.module.css';
import { StackRail } from './stack-rail';
import { VersionFooter } from './version-footer';

function StackBody({ onClose, onCollapse }: { onClose?: () => void; onCollapse?: () => void }) {
  return (
    <>
      {onClose ? (
        <div className={styles.head}>
          <Button label="Close" variant="ghost" size="xs" onPress={onClose} />
        </div>
      ) : null}
      {onCollapse ? (
        <button
          type="button"
          aria-label="Collapse the Stack"
          title="Collapse the Stack"
          onClick={onCollapse}
          className={styles.collapse}
        >
          ›
        </button>
      ) : null}
      <div className={styles.scroll}>
        <AgentSection />
        <DeskSection />
      </div>
      {onCollapse ? null : <VersionFooter />}
    </>
  );
}

export function StackPanel({ dock }: { dock: StackDockState }) {
  // The collapsed rail lives in the same element, and a closed panel is made inert.
  const interactive = dock.docked || dock.open;
  const { panelRef, agentActive } = useStackPanel(interactive, dock.docked, dock.hide);
  return (
    <>
      {dock.docked ? (
        <aside
          ref={panelRef}
          aria-label="Stack"
          className={`${styles.dock} ${styles.board} ${chalkSurface}`}
        >
          {dock.collapsed ? (
            <StackRail agentActive={agentActive} onExpand={dock.toggleCollapsed} />
          ) : (
            <StackBody onCollapse={dock.toggleCollapsed} />
          )}
        </aside>
      ) : (
        <>
          {dock.open ? null : (
            <button
              type="button"
              aria-label={agentActive ? 'Open stack panel — agent running' : 'Open stack panel'}
              onClick={dock.show}
              className={agentActive ? `${styles.tab} ${styles.tabActive}` : styles.tab}
            >
              {agentActive ? <Spinner size="small" label="Agent running" /> : 'S'}
            </button>
          )}
          <Sheet visible={dock.open} onRequestClose={dock.hide} chalk drawer label="Stack">
            <StackBody onClose={dock.hide} />
          </Sheet>
        </>
      )}
    </>
  );
}
