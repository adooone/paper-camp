import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import { Stamp } from '../ui/stamp';
import type { ControlSlotRefs } from './page-controls';
import type { Crumb } from './screens';
import styles from './title-row.module.css';

interface TitleRowProps {
  title: string;
  crumbs?: Crumb[];
  onOpenCrumb?: (path: string) => void;
  projectName?: string;
  onOpenSwitcher: () => void;
  stamp?: string;
  onSwitchDesk?: () => void;
  controls?: ControlSlotRefs;
}

function Crumbs({ crumbs, onOpen }: { crumbs: Crumb[]; onOpen?: (path: string) => void }) {
  const last = crumbs.length - 1;
  return (
    <nav aria-label="Breadcrumb" className={styles.crumbs}>
      {crumbs.map((crumb, index) =>
        index === last ? (
          <span key={crumb.path} aria-current="page" className={styles.crumbCurrent}>
            <Hand as="h1" size="md" bold numberOfLines={1}>
              {crumb.label}
            </Hand>
          </span>
        ) : (
          <span key={crumb.path} className={styles.crumbStep}>
            <button type="button" onClick={() => onOpen?.(crumb.path)} className={styles.crumbLink}>
              <Hand size="md" color="inkSoft">
                {crumb.label}
              </Hand>
            </button>
            <span aria-hidden="true">
              <Hand size="md" color="inkFaint">
                ›
              </Hand>
            </span>
          </span>
        ),
      )}
    </nav>
  );
}

export function TitleRow({
  title,
  crumbs = [],
  onOpenCrumb,
  projectName,
  onOpenSwitcher,
  stamp,
  onSwitchDesk,
  controls,
}: TitleRowProps) {
  if (crumbs.length > 0) {
    return (
      <header className={styles.pinned}>
        <div className={`${styles.row} ${styles.crumbRow}`}>
          <Crumbs crumbs={crumbs} onOpen={onOpenCrumb} />
        </div>
      </header>
    );
  }
  if (controls) {
    return (
      <header className={`${styles.pinned} ${styles.wideHeader}`}>
        <div className={`${styles.row} ${styles.wideRow}`}>
          <div className={styles.wideTitle}>
            <Hand as="h1" font="display" size="2xl" numberOfLines={1}>
              {title}
            </Hand>
          </div>
          <div ref={controls.tabs} className={styles.tabs} />
          <div ref={controls.actions} className={styles.actions} />
        </div>
      </header>
    );
  }
  return (
    <header className={styles.row}>
      <div className={styles.titleWrap}>
        <Hand as="h1" font="display" size="2xl">
          {title}
        </Hand>
        {projectName ? (
          <button
            type="button"
            aria-label={`Switch project, current ${projectName}`}
            onClick={onOpenSwitcher}
            className={styles.switcher}
          >
            <Hand size="sm" color="inkSoft" numberOfLines={1}>
              {projectName}
            </Hand>
            <span className={styles.caret} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {stamp || onSwitchDesk ? (
        <div className={styles.right}>
          {stamp ? <Stamp meaning="running">{stamp}</Stamp> : null}
          {onSwitchDesk ? (
            <Button
              label="Classic"
              accessibilityLabel="Open this page in the classic desk"
              variant="ghost"
              size="sm"
              onPress={onSwitchDesk}
            />
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
