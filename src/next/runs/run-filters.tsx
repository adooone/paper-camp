import type { LogRowType } from '@/types/index';
import {
  KIND_OPTIONS,
  type LogFilterState,
  STATUS_FILTERS,
  type StatusFilter,
} from '../shell/run-model';
import { Hand } from '../ui/hand';
import styles from './runs.module.css';

const ALL_KINDS = '';

interface LogFiltersProps {
  filters: LogFilterState;
  onStatus: (status: StatusFilter) => void;
  onKind: (kind: LogRowType | null) => void;
}

export function LogStatusFilter({ filters, onStatus }: Omit<LogFiltersProps, 'onKind'>) {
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

export function LogKindFilter({ filters, onKind }: Omit<LogFiltersProps, 'onStatus'>) {
  return (
    <select
      aria-label="Kind"
      value={filters.kind ?? ALL_KINDS}
      onChange={(event) => {
        const picked = KIND_OPTIONS.find((option) => option.id === event.target.value);
        onKind(picked?.id ?? null);
      }}
      className={styles.kind}
    >
      <option value={ALL_KINDS}>Every kind</option>
      {KIND_OPTIONS.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function LogFilters({ filters, onStatus, onKind }: LogFiltersProps) {
  return (
    <div className={styles.filters}>
      <LogStatusFilter filters={filters} onStatus={onStatus} />
      <LogKindFilter filters={filters} onKind={onKind} />
    </div>
  );
}
