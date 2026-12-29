import { useCallback, useEffect, useMemo, useState } from 'react';
import { projectQueryKey, queryClient } from '@/app/services/query-client';
import { getRuntimeConnection } from '@/app/services/runtime-connection';
import { useAppStore } from '@/app/stores/app-store';
import {
  type DocMatch,
  type ReadDoc,
  readDoc,
  releaseDates,
  searchDocs,
} from '../shell/docs-model';

type Load = 'loading' | 'unreachable' | 'ready';

export interface DocsScreenState {
  load: Load;
  docs: ReadDoc[];
  releasesLoad: Load;
  releaseVersions: string[];
  releaseDates: Map<string, string>;
  query: string;
  setQuery: (query: string) => void;
  matches: DocMatch[];
  reload: () => void;
}

// The store answers a failed read with an empty list, so only the query knows it failed.
const loadOf = (resource: string, count: number, settled: boolean): Load => {
  if (count > 0) return 'ready';
  if (!settled) return 'loading';
  const key = projectQueryKey(getRuntimeConnection().runtimeUrl, resource);
  return queryClient.getQueryState(key)?.status === 'error' ? 'unreachable' : 'ready';
};

export function useDocsScreen(): DocsScreenState {
  const files = useAppStore((state) => state.repoDocs);
  const releaseVersions = useAppStore((state) => state.releaseVersions);
  const loadRepoDocs = useAppStore((state) => state.loadRepoDocs);
  const loadReleaseVersions = useAppStore((state) => state.loadReleaseVersions);
  const query = useAppStore((state) => state.docSearchQuery);
  const setQuery = useAppStore((state) => state.setDocSearchQuery);
  const [docsSettled, setDocsSettled] = useState(false);
  const [releasesSettled, setReleasesSettled] = useState(false);

  const reload = useCallback(() => {
    setDocsSettled(false);
    setReleasesSettled(false);
    void loadRepoDocs().finally(() => setDocsSettled(true));
    void loadReleaseVersions().finally(() => setReleasesSettled(true));
  }, [loadRepoDocs, loadReleaseVersions]);

  useEffect(reload, [reload]);

  const docs = useMemo(() => files.map(readDoc), [files]);
  const dates = useMemo(() => releaseDates(files), [files]);
  const matches = useMemo(() => searchDocs(docs, query), [docs, query]);

  return {
    load: loadOf('repo-docs', docs.length, docsSettled),
    docs,
    releasesLoad: loadOf('release-versions', releaseVersions.length, releasesSettled),
    releaseVersions,
    releaseDates: dates,
    query,
    setQuery,
    matches,
    reload,
  };
}
