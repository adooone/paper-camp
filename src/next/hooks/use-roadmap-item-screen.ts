import { useCallback, useState } from 'react';
import { buildRoadmapPromotePrompt } from '@/app/features/plans/prompts';
import {
  addRoadmapCandidate,
  deleteRoadmapCandidate,
  deleteRoadmapItem,
  patchRoadmapItem,
} from '@/app/services/content/docs-api';
import { getCachedIdeas } from '@/app/services/query-client';
import { useAppStore } from '@/app/stores/app-store';
import type { RoadmapItemPlace } from '../shell/roadmap-model';

type Failure = string | null;

export interface RoadmapItemActions {
  busy: boolean;
  error: Failure;
  addThought: (name: string) => Promise<Failure>;
  removeThought: (name: string) => Promise<Failure>;
  save: (name: string, description: string) => Promise<Failure>;
  move: (toHorizon: string) => Promise<Failure>;
  toggleShipped: () => Promise<Failure>;
  remove: () => Promise<Failure>;
  promote: (subject: string | undefined, thought?: string) => Promise<Failure>;
}

const message = (cause: unknown): string =>
  cause instanceof Error ? cause.message : 'Action failed.';

export function useRoadmapItemActions({
  item,
  horizonTitle,
}: RoadmapItemPlace): RoadmapItemActions {
  const loadRoadmap = useAppStore((state) => state.loadRoadmap);
  const promoteRoadmapItem = useAppStore((state) => state.promoteRoadmapItem);
  const launchIdeaExtend = useAppStore((state) => state.launchIdeaExtend);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Failure>(null);

  const attempt = useCallback(
    async (action: (horizon: string) => Promise<unknown>): Promise<Failure> => {
      if (horizonTitle === null) return 'A standing concern is edited in ROADMAP.md.';
      setBusy(true);
      setError(null);
      try {
        await action(horizonTitle);
        await loadRoadmap();
        return null;
      } catch (cause) {
        const failure = message(cause);
        setError(failure);
        return failure;
      } finally {
        setBusy(false);
      }
    },
    [horizonTitle, loadRoadmap],
  );

  const { name } = item;
  return {
    busy,
    error,
    addThought: (thought) => attempt((horizon) => addRoadmapCandidate(horizon, name, thought)),
    removeThought: (thought) =>
      attempt((horizon) => deleteRoadmapCandidate(horizon, name, thought)),
    save: (newName, description) =>
      attempt((horizon) => patchRoadmapItem(horizon, name, { name: newName, description })),
    move: (toHorizon) => attempt((horizon) => patchRoadmapItem(horizon, name, { toHorizon })),
    toggleShipped: () =>
      attempt((horizon) =>
        patchRoadmapItem(horizon, name, { shipped: item.shippedOn === undefined }),
      ),
    remove: () => attempt((horizon) => deleteRoadmapItem(horizon, name)),
    promote: async (subject, thought) => {
      let refineFailure: Failure = null;
      const failure = await attempt(async (horizon) => {
        const id = await promoteRoadmapItem(horizon, item, subject, thought);
        const idea = getCachedIdeas().find((entry) => entry.id === id);
        if (!idea) return;
        await launchIdeaExtend(id, buildRoadmapPromotePrompt(idea, horizon)).catch((cause) => {
          refineFailure = `${id} was created, but the refine agent didn't start: ${message(cause)}`;
        });
      });
      if (refineFailure) setError(refineFailure);
      return failure;
    },
  };
}
