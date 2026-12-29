import { Hand } from './hand';
import { ListLabel } from './list';
import styles from './side-filter.module.css';

export interface SideFilterOption {
  id: string;
  label: string;
  count: number;
  soft?: boolean;
}

interface SideFilterProps {
  title: string;
  label: string;
  clearHint: string;
  options: SideFilterOption[];
  current: string | null;
  onSelect: (id: string | null) => void;
  /** What shows without room for a side column: a long list keeps only the filter that is on. */
  narrow: 'active' | 'all';
}

export function SideFilter({
  title,
  label,
  clearHint,
  options,
  current,
  onSelect,
  narrow,
}: SideFilterProps) {
  if (options.length === 0) return null;
  return (
    <aside
      className={`${styles.root} ${narrow === 'active' ? styles.activeOnly : styles.wrapped}`}
      aria-label={label}
    >
      <ListLabel>{title}</ListLabel>
      {options.map((option) => {
        const selected = option.id === current;
        return (
          <button
            key={option.id || 'none'}
            type="button"
            aria-pressed={selected}
            title={selected ? clearHint : undefined}
            onClick={() => onSelect(selected ? null : option.id)}
            className={styles.item}
          >
            <Hand
              size="sm"
              bold={selected}
              color={option.soft && !selected ? 'inkSoft' : 'ink'}
              numberOfLines={1}
            >
              {option.label}
            </Hand>
            <Hand size="xs" color="inkSoft" className={styles.count}>
              {selected ? `${option.count} ✕` : String(option.count)}
            </Hand>
          </button>
        );
      })}
    </aside>
  );
}
