import { useMemo, useState } from 'react';
import { resolveLogRow } from '@/core/run-rows';
import type { LogRow, LogRowType } from '@/types/index';
import {
  applyFilters,
  EMPTY_FILTERS,
  type LogFilterState,
  type StatusFilter,
  splitRows,
} from '../shell/run-model';
import { useAgentStatusStream } from './use-agent-status-stream';
import { useLogSnapshot } from './use-runs-snapshot';

const FEED_PAGE_SIZE = 100;

export interface LogScreenState {
  load: 'loading' | 'unreachable' | 'ready';
  total: number;
  waiting: LogRow[];
  feed: LogRow[];
  hiddenCount: number;
  showMore: () => void;
  filters: LogFilterState;
  setStatus: (status: StatusFilter) => void;
  setKind: (kind: LogRowType | null) => void;
  find: (entryId: string) => LogRow | undefined;
  reload: () => Promise<void>;
}

export function useLogScreen(): LogScreenState {
  useAgentStatusStream();
  const { loading, failed, rows, reload } = useLogSnapshot();
  const [filters, setFilters] = useState<LogFilterState>(EMPTY_FILTERS);
  const [limit, setLimit] = useState(FEED_PAGE_SIZE);
  return useMemo(() => {
    const { waiting, feed } = splitRows(applyFilters(rows, filters));
    return {
      load: rows.length > 0 ? 'ready' : loading ? 'loading' : failed ? 'unreachable' : 'ready',
      total: rows.length,
      waiting,
      feed: feed.slice(0, limit),
      hiddenCount: Math.max(0, feed.length - limit),
      showMore: () => setLimit((current) => current + FEED_PAGE_SIZE),
      filters,
      setStatus: (status) => setFilters((current) => ({ ...current, status })),
      setKind: (kind) => setFilters((current) => ({ ...current, kind })),
      find: (entryId) => resolveLogRow(rows, entryId),
      reload,
    };
  }, [rows, loading, failed, filters, limit, reload]);
}
