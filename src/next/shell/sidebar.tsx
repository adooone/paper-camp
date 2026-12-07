import { Link } from '@tanstack/react-router';
import { Hand } from '../ui/hand';
import { Stamp } from '../ui/stamp';
import type { NavGroup } from './nav-groups';
import type { Screen } from './screens';
import styles from './sidebar.module.css';
import { VersionStamp } from './version-stamp';

interface SidebarProps {
  groups: NavGroup[];
  current: Screen;
  projectName: string | null;
  projectLoading?: boolean;
  onOpenSwitcher: () => void;
}

export function Sidebar({
  groups,
  current,
  projectName,
  projectLoading = false,
  onOpenSwitcher,
}: SidebarProps) {
  const label = projectName ?? (projectLoading ? 'Project' : 'Choose a project');
  return (
    <aside className={styles.sidebar}>
      <button
        type="button"
        aria-label={projectName ? `Switch project, current ${projectName}` : 'Choose a project'}
        onClick={onOpenSwitcher}
        className={styles.project}
      >
        <Hand size="base" bold numberOfLines={1} color={projectName ? undefined : 'inkFaint'}>
          {label}
        </Hand>
        <span className={styles.caret} aria-hidden="true" />
      </button>
      <nav className={styles.nav} aria-label="Screens">
        {groups.map((group) => (
          <div key={group.label} className={styles.group}>
            <Hand size="xs" bold color="inkSoft" className={styles.groupLabel}>
              {group.label}
            </Hand>
            {group.items.map((item) => {
              const active = item.screen === current;
              return (
                <Link
                  key={item.screen}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={active ? `${styles.item} ${styles.itemActive}` : styles.item}
                >
                  <Hand size="sm" bold={active} color={active ? 'onKraft' : 'ink'}>
                    {item.label}
                  </Hand>
                  {item.count ? <Stamp meaning="running">{String(item.count)}</Stamp> : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <VersionStamp />
    </aside>
  );
}
