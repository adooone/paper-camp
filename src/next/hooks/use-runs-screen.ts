import { useToast } from '@dendelion/folk-ui';
import { useMemo, useState } from 'react';
import { markAllReadSettled, markReadIdFor } from '@/app/features/activity/helpers';
import { markRead } from '@/app/hooks/use-notifications';
import { resolveLogRow } from '@/core/run-rows';
import type { LogRow, LogRowType } from '@/types/index';
import {
  applyFilters,
  byPeriod,
  EMPTY_FILTERS,
  kindCounts,
  type LogFilterState,
  type LogPeriod,
  type StatusFilter,
  splitRows,
  statusSegments,
} from '../shell/run-model';
import type { SideFilterOption } from '../ui/side-filter';
import { useAgentStatusStream } from './use-agent-status-stream';
import { useLogSnapshot } from './use-runs-snapshot';

const FEED_PAGE_SIZE = 100;

export interface LogScreenState {
  load: 'loading' | 'unreachable' | 'ready';
  /** Runs are shown, but questions and replies couldn't be read. */
  partial: boolean;
  total: number;
  waiting: LogRow[];
  running: LogRow[];
  periods: LogPeriod[];
  shown: number;
  hiddenCount: number;
  showMore: () => void;
  filters: LogFilterState;
  segments: ReturnType<typeof statusSegments>;
  kinds: SideFilterOption[];
  setStatus: (status: StatusFilter) => void;
  setKind: (kind: LogRowType | null) => void;
  clearFilters: () => void;
  unread: number;
  markAllRead: () => void;
  find: (entryId: string) => LogRow | undefined;
  reload: () => Promise<void>;
}

export function useLogScreen(): LogScreenState {
  useAgentStatusStream();
  const { toast } = useToast();
  const { loading, failed, rows, reload } = useLogSnapshot();
  const [filters, setFilters] = useState<LogFilterState>(EMPTY_FILTERS);
  const [limit, setLimit] = useState(FEED_PAGE_SIZE);
  return useMemo(() => {
    const { waiting, feed } = splitRows(applyFilters(rows, filters));
    const running = feed.filter((row) => row.source.kind === 'running');
    const settled = feed.filter((row) => row.source.kind !== 'running');
    const unreadIds = rows.map(markReadIdFor).filter((id): id is string => id !== undefined);
    return {
      load: rows.length > 0 ? 'ready' : loading ? 'loading' : failed ? 'unreachable' : 'ready',
      partial: failed && rows.length > 0,
      total: rows.length,
      waiting,
      running,
      periods: byPeriod(settled.slice(0, limit)),
      shown: waiting.length + feed.length,
      hiddenCount: Math.max(0, settled.length - limit),
      showMore: () => setLimit((current) => current + FEED_PAGE_SIZE),
      filters,
      segments: statusSegments(rows, filters.kind),
      kinds: kindCounts(rows, filters),
      setStatus: (status) => setFilters((current) => ({ ...current, status })),
      setKind: (kind) => setFilters((current) => ({ ...current, kind })),
      clearFilters: () => setFilters(EMPTY_FILTERS),
      unread: unreadIds.length,
      markAllRead: () =>
        void markAllReadSettled(
          unreadIds,
          [],
          markRead,
          () => Promise.resolve(),
          (count) => toast({ title: `Couldn't mark ${count} as read`, variant: 'error' }),
        ).then(reload),
      find: (entryId) => resolveLogRow(rows, entryId),
      reload,
    };
  }, [rows, loading, failed, filters, limit, reload, toast]);
}
