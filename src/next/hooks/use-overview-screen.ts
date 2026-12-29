import { useMemo } from 'react';
import { useNightReport } from '@/app/hooks/use-night-report';
import { useWorklist } from '@/app/hooks/use-worklist';
import { refreshIdeas } from '@/app/services/query-client';
import { useAppStore } from '@/app/stores/app-store';
import { describeSync } from '../shell/git-model';
import {
  changesLine,
  findingsLine,
  type OverviewWork,
  overviewWork,
} from '../shell/overview-model';
import { useAgentStatusStream } from './use-agent-status-stream';
import { useLogSnapshot } from './use-runs-snapshot';

export interface OverviewScreenState extends OverviewWork {
  load: 'loading' | 'unreachable' | 'ready';
  findings: string | null;
  repo: { branch: string; line: string } | null;
  retry: () => void;
}

export function useOverviewScreen(): OverviewScreenState {
  useAgentStatusStream();
  const { loading, failed, rows, reload } = useLogSnapshot();
  const { worklist, worklistError } = useWorklist();
  const night = useNightReport();
  const branch = useAppStore((state) => state.gitBranch);
  const changed = useAppStore((state) => state.gitStatus?.length ?? 0);
  const ahead = useAppStore((state) => state.gitAhead);
  const behind = useAppStore((state) => state.gitBehind);
  return useMemo(() => {
    const unreachable = failed || worklistError !== null;
    return {
      ...overviewWork(rows, worklist ?? []),
      load: unreachable ? 'unreachable' : loading || !worklist ? 'loading' : 'ready',
      findings: findingsLine(night[0]),
      repo:
        branch === null
          ? null
          : {
              branch: branch || '(detached)',
              line: `${describeSync({ ahead, behind, diverged: false })} · ${changesLine(changed)}`,
            },
      retry: () => void Promise.all([reload(), refreshIdeas()]),
    };
  }, [
    loading,
    failed,
    rows,
    reload,
    worklist,
    worklistError,
    night,
    branch,
    changed,
    ahead,
    behind,
  ]);
}
