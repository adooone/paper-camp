import { useQuery } from '@tanstack/react-query';
import { packageNameQueryKey } from '@/app/services/query-client';
import { useRuntimeConnection } from '@/app/services/runtime-connection';
import { fetchPackageName } from '@/app/services/system';
import { projectName } from '../shell/project-items';

export interface ProjectNameState {
  name: string | null;
  loading: boolean;
}

export function useProjectNameState(): ProjectNameState {
  const { runtimeUrl } = useRuntimeConnection();
  const { data, isPending } = useQuery({
    queryKey: packageNameQueryKey(runtimeUrl),
    queryFn: fetchPackageName,
  });
  return { name: data ? projectName(data) : null, loading: isPending };
}

export const useProjectName = (): string | null => useProjectNameState().name;
