import { useCallback, useEffect, useMemo, useState } from 'react';
import { useGitFileList } from '@/app/features/git/hooks/use-git-file-list';
import { commitChanges, suggestCommitMessage } from '@/app/services/git-api';
import { useAppStore } from '@/app/stores/app-store';
import type { FileDiffEntry } from '@/types/index';
import { isDiffCollapsed, stagedFiles } from '../shell/diff-model';

export interface DiffScreenState {
  load: 'loading' | 'unreachable' | 'ready';
  files: FileDiffEntry[];
  allStaged: boolean;
  bulkPending: boolean;
  isPending: (path: string) => boolean;
  isCollapsed: (entry: FileDiffEntry) => boolean;
  toggleCollapsed: (entry: FileDiffEntry) => void;
  toggleStaged: (entry: FileDiffEntry) => void;
  toggleAll: () => void;
  groups: { dir: string; entries: FileDiffEntry[] }[];
  current: string | null;
  reach: (path: string) => void;
  expand: (path: string) => void;
  allHidden: boolean;
  toggleAllHidden: () => void;
  staged: FileDiffEntry[];
  committing: boolean;
  openCommit: () => void;
  closeCommit: () => void;
  suggest: typeof suggestCommitMessage;
  commit: (files: string[], title: string, message: string) => Promise<string | null>;
  reload: () => Promise<void>;
}

export function useDiffScreen(): DiffScreenState {
  const list = useGitFileList();
  const failed = useAppStore((state) => state.diffLoadFailed);
  const loadDiffFiles = useAppStore((state) => state.loadDiffFiles);
  const expanded = useAppStore((state) => state.manuallyExpandedDiffPaths);
  const collapsed = useAppStore((state) => state.manuallyCollapsedDiffPaths);
  const setDiffCollapsed = useAppStore((state) => state.setDiffCollapsed);

  const current = useAppStore((state) => state.activeDiffPath);
  const reach = useAppStore((state) => state.setActiveDiffPath);
  const loadGitStatus = useAppStore((state) => state.loadGitStatus);
  const loadGitLog = useAppStore((state) => state.loadGitLog);
  const [committing, setCommitting] = useState(false);

  const commit = useCallback(
    async (paths: string[], title: string, message: string) => {
      try {
        await commitChanges(paths, title, message || undefined);
      } catch (cause) {
        return cause instanceof Error ? cause.message : 'The commit failed.';
      }
      setCommitting(false);
      await Promise.all([loadDiffFiles(), loadGitStatus(), loadGitLog()]);
      return null;
    },
    [loadDiffFiles, loadGitStatus, loadGitLog],
  );

  useEffect(() => {
    void loadDiffFiles();
    const onFocus = () => void loadDiffFiles();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [loadDiffFiles]);

  const isCollapsed = useCallback(
    (entry: FileDiffEntry) =>
      isDiffCollapsed(entry, {
        expanded: expanded.has(entry.path),
        collapsed: collapsed.has(entry.path),
      }),
    [expanded, collapsed],
  );

  const { files, groups, pending, bulkPending, allStaged, toggleAll, toggleStaged } = list;
  const allHidden = (files ?? []).every(isCollapsed);

  return useMemo(
    () => ({
      load: files ? 'ready' : failed ? 'unreachable' : 'loading',
      files: files ?? [],
      allStaged,
      bulkPending,
      isPending: (path) => pending.has(path),
      isCollapsed,
      toggleCollapsed: (entry) => setDiffCollapsed(entry.path, !isCollapsed(entry)),
      toggleStaged: (entry) => void toggleStaged(entry, !entry.staged),
      toggleAll: () => void toggleAll(),
      groups,
      current,
      reach,
      expand: (path) => setDiffCollapsed(path, false),
      allHidden,
      toggleAllHidden: () => {
        for (const { path } of files ?? []) setDiffCollapsed(path, !allHidden);
      },
      staged: stagedFiles(files ?? []),
      committing,
      openCommit: () => setCommitting(true),
      closeCommit: () => setCommitting(false),
      suggest: suggestCommitMessage,
      commit,
      reload: loadDiffFiles,
    }),
    [
      files,
      failed,
      groups,
      current,
      reach,
      allHidden,
      committing,
      commit,
      allStaged,
      bulkPending,
      pending,
      isCollapsed,
      setDiffCollapsed,
      toggleStaged,
      toggleAll,
      loadDiffFiles,
    ],
  );
}
