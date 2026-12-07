import { useMemo } from 'react';
import { useNightReport } from '@/app/hooks/use-night-report';
import { useWorklist } from '@/app/hooks/use-worklist';
import { findingsLine, type OverviewWork, overviewWork } from '../shell/overview-model';
import { useAgentStatusStream } from './use-agent-status-stream';
import { useLogSnapshot } from './use-runs-snapshot';

export interface OverviewScreenState extends OverviewWork {
  load: 'loading' | 'unreachable' | 'ready';
  findings: string | null;
  retry: () => void;
}

export function useOverviewScreen(): OverviewScreenState {
  useAgentStatusStream();
  const { loading, failed, rows, reload } = useLogSnapshot();
  const { worklist, worklistError } = useWorklist();
  const night = useNightReport();
  return useMemo(() => {
    const unreachable = failed || worklistError !== null;
    return {
      ...overviewWork(rows, worklist ?? []),
      load: unreachable ? 'unreachable' : loading || !worklist ? 'loading' : 'ready',
      findings: findingsLine(night[0]),
      retry: () => void reload(),
    };
  }, [loading, failed, rows, reload, worklist, worklistError, night]);
}
