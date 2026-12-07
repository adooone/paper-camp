import { useCallback, useEffect, useState } from 'react';
import { usePrReviewStatus } from '@/app/hooks/use-pr-review-status';
import { useSubjectVocabulary } from '@/app/hooks/use-subject-vocabulary';
import { patchEntity } from '@/app/services/content';
import { completeIdea, createPlanBranch, verifyDirectCompletion } from '@/app/services/git-api';
import { useAppStore } from '@/app/stores/app-store';
import type { EntityDetailEntry, PlanStatus } from '@/types/index';
import {
  type CompletionRoute,
  canBranch,
  canDrop,
  completionRoute,
  hasRunOrder,
  parseOrder,
  prCompletionMissing,
} from '../shell/quick-actions-model';

type QuickBusy = 'branch' | 'complete' | 'drop' | 'subject' | 'order' | null;

export interface IdeaQuickActions {
  branch: string | null;
  canBranch: boolean;
  completion: CompletionRoute | null;
  completionMissing: string[];
  canDrop: boolean;
  subjects: string[];
  subject: string | undefined;
  showOrder: boolean;
  orderText: string;
  setOrderText: (text: string) => void;
  busy: QuickBusy;
  note: string | null;
  createBranch: () => void;
  complete: () => void;
  drop: () => void;
  setSubject: (subject: string | null) => void;
  commitOrder: () => void;
}

const failure = (cause: unknown): string =>
  cause instanceof Error ? cause.message : 'Action failed.';

export function useIdeaQuickActions(
  idea: EntityDetailEntry,
  status: PlanStatus,
  reload: () => Promise<void>,
): IdeaQuickActions {
  const branch = useAppStore((state) => state.gitBranch);
  const changedFiles = useAppStore((state) => state.gitStatus?.length ?? 0);
  const loadGitStatus = useAppStore((state) => state.loadGitStatus);
  const archiveIdeas = useAppStore((state) => state.archiveIdeas);
  const refreshAll = useAppStore((state) => state.refreshAll);
  const { subjects } = useSubjectVocabulary();
  const route = completionRoute(idea, status);
  const prStatus = usePrReviewStatus(route === 'pr' ? idea.id : undefined);
  const [busy, setBusy] = useState<QuickBusy>(null);
  const [note, setNote] = useState<string | null>(null);
  const [orderText, setOrderText] = useState('');
  useEffect(() => setOrderText(idea.order === undefined ? '' : String(idea.order)), [idea.order]);

  const attempt = useCallback(async (key: QuickBusy, action: () => Promise<string | null>) => {
    setBusy(key);
    setNote(null);
    try {
      setNote(await action());
    } catch (cause) {
      setNote(failure(cause));
    } finally {
      setBusy(null);
    }
  }, []);

  const completionMissing =
    route === 'pr' ? prCompletionMissing(idea, prStatus?.ciGreen, changedFiles) : [];

  return {
    branch,
    canBranch: canBranch(idea, status, branch),
    completion: route,
    completionMissing,
    canDrop: canDrop(status),
    subjects,
    subject: idea.subject,
    showOrder: hasRunOrder(status),
    orderText,
    setOrderText,
    busy,
    note,
    createBranch: () =>
      void attempt('branch', async () => {
        const result = await createPlanBranch(idea.id);
        await loadGitStatus();
        return result.warning ?? `Now on ${result.branch}.`;
      }),
    complete: () =>
      void attempt('complete', async () => {
        if (route === 'pr') {
          const result = await completeIdea(idea.id);
          await refreshAll();
          await reload();
          return result.needsAttention ?? `${idea.id} merged — main is up to date.`;
        }
        if (idea.kind !== 'board') {
          const check = await verifyDirectCompletion(idea.id);
          if (!check.ready) return `Not ready: waiting on ${check.missing.join(', ')}.`;
        }
        await archiveIdeas([idea.id]);
        await reload();
        return `${idea.id} is done.`;
      }),
    drop: () =>
      void attempt('drop', async () => {
        await patchEntity(idea.id, { status: 'dropped' });
        await reload();
        return null;
      }),
    setSubject: (subject) =>
      void attempt('subject', async () => {
        await patchEntity(idea.id, { subject });
        await reload();
        return null;
      }),
    commitOrder: () => {
      const order = parseOrder(orderText);
      if (order === null || order === idea.order) {
        setOrderText(idea.order === undefined ? '' : String(idea.order));
        return;
      }
      void attempt('order', async () => {
        await patchEntity(idea.id, { order });
        await reload();
        return null;
      });
    },
  };
}
