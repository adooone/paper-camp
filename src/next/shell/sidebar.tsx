import { Link } from '@tanstack/react-router';
import { Hand } from '../ui/hand';
import { Stamp } from '../ui/stamp';
import type { NavItem, SidebarNav } from './nav-groups';
import { NAV_ICONS } from './nav-icons';
import type { Screen } from './screens';
import styles from './sidebar.module.css';
import { VersionStamp } from './version-stamp';

interface SidebarProps {
  nav: SidebarNav;
  current: Screen;
  projectName: string | null;
  projectLoading?: boolean;
  onOpenSwitcher: () => void;
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      to={item.path}
      aria-current={active ? 'page' : undefined}
      className={active ? `${styles.item} ${styles.itemActive}` : styles.item}
    >
      <span className={styles.icon} aria-hidden="true">
        {NAV_ICONS[item.screen]}
      </span>
      <Hand
        size="sm"
        bold={active}
        color={active ? 'onKraft' : 'ink'}
        numberOfLines={1}
        className={styles.label}
      >
        {item.label}
      </Hand>
      {item.count ? <Stamp meaning="running">{String(item.count)}</Stamp> : null}
    </Link>
  );
}

export function Sidebar({
  nav,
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
        <div className={styles.groups}>
          {nav.groups.map((group) => (
            <div key={group.items[0].screen} className={styles.group}>
              {group.label ? (
                <Hand size="xs" bold color="inkSoft" className={styles.groupLabel}>
                  {group.label}
                </Hand>
              ) : null}
              {group.items.map((item) => (
                <NavLink key={item.screen} item={item} active={item.screen === current} />
              ))}
            </div>
          ))}
        </div>
        <div className={styles.pinned}>
          <NavLink item={nav.pinned} active={nav.pinned.screen === current} />
        </div>
      </nav>
      <VersionStamp />
    </aside>
  );
}
