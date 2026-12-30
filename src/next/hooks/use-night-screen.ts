import { useToast } from '@dendelion/folk-ui';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { fetchNightReport } from '@/app/services/content';
import { nightReportQueryKey } from '@/app/services/query-client';
import { useRuntimeConnection } from '@/app/services/runtime-connection';
import {
  fetchNightStatus,
  type NightStatus,
  toggleNightShift,
} from '@/app/services/system/night-api';
import type { NightHealthMap, NightReportGroup } from '@/types/index';
import { useStatsScreen } from './use-stats-screen';

export interface NightScreenState {
  load: 'loading' | 'unreachable' | 'ready';
  report: NightReportGroup | undefined;
  health: NightHealthMap | undefined;
  status: NightStatus | null;
  switching: boolean;
  setEnabled: (enabled: boolean) => void;
  reload: () => void;
}

export function useNightScreen(): NightScreenState {
  const { runtimeUrl } = useRuntimeConnection();
  const { data, isError, refetch } = useQuery({
    queryKey: nightReportQueryKey(runtimeUrl),
    queryFn: async () => (await fetchNightReport()).groups,
  });
  const { stats } = useStatsScreen();
  const [status, setStatus] = useState<NightStatus | null>(null);
  const [switching, setSwitching] = useState(false);
  const { toast } = useToast();

  const loadStatus = useCallback(async () => setStatus(await fetchNightStatus()), []);
  useEffect(() => void loadStatus(), [loadStatus]);

  const setEnabled = async (enabled: boolean) => {
    setSwitching(true);
    const { ok, error } = await toggleNightShift(enabled);
    if (ok) await loadStatus();
    else toast({ title: "Couldn't change the night shift", description: error, variant: 'error' });
    setSwitching(false);
  };

  return {
    load: data ? 'ready' : isError ? 'unreachable' : 'loading',
    report: data?.[0],
    health: stats?.nightHealth,
    status,
    switching,
    setEnabled: (enabled) => void setEnabled(enabled),
    reload: () => {
      void refetch();
      void loadStatus();
    },
  };
}
