import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { useWorklist } from '@/app/hooks/use-worklist';
import { createIdea } from '@/app/services/content';
import { refreshIdeas, worklistQueryKey } from '@/app/services/query-client';
import { useRuntimeConnection } from '@/app/services/runtime-connection';
import type { PlanStatus, WorklistEntry } from '@/types/index';
import {
  firstFilledTab,
  GROUP_PAGE_SIZE,
  type IdeaGroup,
  ideaGroups,
  isFoldable,
  matchesQuery,
  matchesSubject,
  type SubjectCount,
  subjectCounts,
  tabCounts,
  type WorkTab,
} from '../shell/ideas-model';
import { useProjectName } from './use-project-name';

export type IdeasLoad = 'loading' | 'unreachable' | 'ready';

export type AddedIdea = { id: string } | { error: string };

export interface IdeasScreenState {
  projectName: string | null;
  load: IdeasLoad;
  entries: WorklistEntry[];
  groups: IdeaGroup[];
  counts: Record<WorkTab, number> | null;
  tab: WorkTab;
  selectTab: (tab: WorkTab) => void;
  query: string;
  setQuery: (query: string) => void;
  subjects: SubjectCount[];
  subject: string | null;
  selectSubject: (subject: string | null) => void;
  limitOf: (status: PlanStatus) => number;
  showMore: (status: PlanStatus) => void;
  add: (title: string, content: string) => Promise<AddedIdea>;
  isOpen: (status: PlanStatus) => boolean;
  toggle: (status: PlanStatus) => void;
  retry: () => void;
}

export function useIdeasScreen(): IdeasScreenState {
  const projectName = useProjectName();
  const { runtimeUrl } = useRuntimeConnection();
  const queryClient = useQueryClient();
  const { worklist, worklistError } = useWorklist();
  const [chosenTab, setTab] = useState<WorkTab | null>(null);
  const [query, setQueryText] = useState('');
  const [subject, setSubject] = useState<string | null>(null);
  const [pages, setPages] = useState<Partial<Record<PlanStatus, number>>>({});
  const [expanded, setExpanded] = useState<Partial<Record<PlanStatus, boolean>>>({});

  const load: IdeasLoad = worklist ? 'ready' : worklistError ? 'unreachable' : 'loading';
  const entries = useMemo(() => worklist ?? [], [worklist]);
  const found = useMemo(
    () => entries.filter((entry) => matchesQuery(entry, query)),
    [entries, query],
  );
  const matches = useMemo(
    () => found.filter((entry) => matchesSubject(entry, subject)),
    [found, subject],
  );
  const counts = useMemo(() => (worklist ? tabCounts(matches) : null), [worklist, matches]);
  const tab = chosenTab ?? firstFilledTab(counts);
  const groups = useMemo(() => ideaGroups(matches, tab), [matches, tab]);

  const subjects = useMemo(() => subjectCounts(found, tab, subject), [found, tab, subject]);

  const selectSubject = useCallback(
    (next: string | null) => {
      setSubject(next);
      setPages({});
      setTab(tab);
    },
    [tab],
  );
  const setQuery = useCallback(
    (next: string) => {
      const left = tabCounts(
        entries.filter((entry) => matchesQuery(entry, next) && matchesSubject(entry, subject)),
      );
      setQueryText(next);
      setPages({});
      // Leaves a tab the search emptied, so matches elsewhere are never hidden.
      setTab((current) => (current && left[current] > 0 ? current : null));
    },
    [entries, subject],
  );
  const limitOf = useCallback(
    (status: PlanStatus) => (pages[status] ?? 1) * GROUP_PAGE_SIZE,
    [pages],
  );
  const showMore = useCallback(
    (status: PlanStatus) => setPages((value) => ({ ...value, [status]: (value[status] ?? 1) + 1 })),
    [],
  );
  const add = useCallback(async (title: string, content: string): Promise<AddedIdea> => {
    try {
      const id = await createIdea({ title, content: content || undefined });
      await refreshIdeas();
      return { id };
    } catch (cause) {
      return { error: cause instanceof Error ? cause.message : "The idea couldn't be added." };
    }
  }, []);

  const toggle = useCallback(
    (status: PlanStatus) => setExpanded((value) => ({ ...value, [status]: !value[status] })),
    [],
  );
  const isOpen = useCallback(
    (status: PlanStatus) => !isFoldable(status) || Boolean(expanded[status]),
    [expanded],
  );
  const retry = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: worklistQueryKey(runtimeUrl) });
  }, [queryClient, runtimeUrl]);

  return {
    projectName,
    load,
    entries,
    groups,
    counts,
    tab,
    selectTab: setTab,
    query,
    setQuery,
    subjects,
    subject,
    selectSubject,
    limitOf,
    showMore,
    add,
    isOpen,
    toggle,
    retry,
  };
}
