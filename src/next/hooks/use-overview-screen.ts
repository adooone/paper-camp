import { useMemo } from 'react';
import { useNightReport } from '@/app/hooks/use-night-report';
import { useWorklist } from '@/app/hooks/use-worklist';
import { useAppStore } from '@/app/stores/app-store';
import type { GitLogCommit } from '@/types/index';
import {
  findingsLine,
  type OverviewWork,
  overviewWork,
  RECENT_COMMITS,
} from '../shell/overview-model';
import type { RepoGit } from '../shell/repo-status';
import { useAgentStatusStream } from './use-agent-status-stream';
import { useRepoStatus } from './use-repo-status';
import { useLogSnapshot } from './use-runs-snapshot';

export interface OverviewScreenState extends OverviewWork {
  load: 'loading' | 'unreachable' | 'ready';
  findings: string | null;
  git: RepoGit | null;
  commits: GitLogCommit[];
  retry: () => void;
}

export function useOverviewScreen(): OverviewScreenState {
  useAgentStatusStream();
  const { loading, failed, rows, reload } = useLogSnapshot();
  const { worklist, worklistError } = useWorklist();
  const night = useNightReport();
  const { git } = useRepoStatus();
  const commits = useAppStore((state) => state.gitLogCommits);
  return useMemo(() => {
    const unreachable = failed || worklistError !== null;
    return {
      ...overviewWork(rows, worklist ?? []),
      load: unreachable ? 'unreachable' : loading || !worklist ? 'loading' : 'ready',
      findings: findingsLine(night[0]),
      git,
      commits: (commits ?? []).slice(0, RECENT_COMMITS),
      retry: () => void reload(),
    };
  }, [loading, failed, rows, reload, worklist, worklistError, night, git, commits]);
}
