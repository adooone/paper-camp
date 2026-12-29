import type { LogRowType } from '@/types/index';
import { type LogFilterState, STATUS_FILTERS, type StatusFilter } from '../shell/run-model';
import { Hand } from '../ui/hand';
import type { SideFilterOption } from '../ui/side-filter';
import styles from './runs.module.css';

const ALL_KINDS = '';

interface LogFiltersProps {
  filters: LogFilterState;
  kinds: SideFilterOption[];
  onStatus: (status: StatusFilter) => void;
  onKind: (kind: LogRowType | null) => void;
}

function LogStatusFilter({ filters, onStatus }: Pick<LogFiltersProps, 'filters' | 'onStatus'>) {
  return (
    <fieldset aria-label="Status" className={styles.statusSwitch}>
      {STATUS_FILTERS.map((option) => {
        const active = option.id === filters.status;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onStatus(option.id)}
            className={active ? `${styles.status} ${styles.statusActive}` : styles.status}
          >
            <Hand size="xs" bold={active}>
              {option.label}
            </Hand>
          </button>
        );
      })}
    </fieldset>
  );
}

function LogKindFilter({ filters, kinds, onKind }: Omit<LogFiltersProps, 'onStatus'>) {
  return (
    <select
      aria-label="Kind"
      value={filters.kind ?? ALL_KINDS}
      onChange={(event) => onKind((event.target.value || null) as LogRowType | null)}
      className={styles.kind}
    >
      <option value={ALL_KINDS}>Every kind</option>
      {kinds.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function LogFilters({ filters, kinds, onStatus, onKind }: LogFiltersProps) {
  return (
    <div className={styles.filters}>
      <LogStatusFilter filters={filters} onStatus={onStatus} />
      <LogKindFilter filters={filters} kinds={kinds} onKind={onKind} />
    </div>
  );
}
