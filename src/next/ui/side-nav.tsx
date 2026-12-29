import { useEffect, useRef } from 'react';
import { Hand } from './hand';
import { ListLabel } from './list';
import styles from './side-nav.module.css';

export interface SideNavItem {
  id: string;
  label: string;
  hint?: string;
  trailing?: string;
  current?: boolean;
  nested?: boolean;
  onOpen: () => void;
}

export interface SideNavGroup {
  title: string;
  items: SideNavItem[];
}

interface SideNavProps {
  label: string;
  groups: SideNavGroup[];
}

/** Places to jump to, pinned beside the page. Only a wide page has room for it. */
export function SideNav({ label, groups }: SideNavProps) {
  const root = useRef<HTMLElement>(null);

  // Scrolls only the list: scrollIntoView would move the page being read as well.
  useEffect(() => {
    const list = root.current;
    const marked = list?.querySelectorAll('[aria-current]');
    const item = marked?.[marked.length - 1];
    if (!list || !item) return;
    const frame = list.getBoundingClientRect();
    const at = item.getBoundingClientRect();
    if (at.top < frame.top) list.scrollTop -= frame.top - at.top;
    else if (at.bottom > frame.bottom) list.scrollTop += at.bottom - frame.bottom;
  });

  return (
    <nav ref={root} className={styles.root} aria-label={label}>
      {groups.map(({ title, items }) =>
        items.length > 0 ? (
          <div key={title}>
            <ListLabel>{title}</ListLabel>
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={item.current ? 'true' : undefined}
                title={item.hint ?? item.label}
                onClick={item.onOpen}
                className={item.nested ? `${styles.item} ${styles.nested}` : styles.item}
              >
                <Hand
                  size="sm"
                  bold={item.current}
                  color={item.nested && !item.current ? 'inkSoft' : 'ink'}
                  numberOfLines={1}
                >
                  {item.label}
                </Hand>
                {item.trailing ? (
                  <Hand size="xs" color="inkSoft" className={styles.trailing}>
                    {item.trailing}
                  </Hand>
                ) : null}
              </button>
            ))}
          </div>
        ) : null,
      )}
    </nav>
  );
}
