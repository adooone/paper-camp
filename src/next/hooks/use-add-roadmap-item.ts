import { useCallback } from 'react';
import { addRoadmapItem } from '@/app/services/content/docs-api';
import { useAppStore } from '@/app/stores/app-store';

/** Resolves to what went wrong, or to null once the item is on the map. */
export function useAddRoadmapItem() {
  const loadRoadmap = useAppStore((state) => state.loadRoadmap);
  return useCallback(
    async (horizon: string, name: string, description: string): Promise<string | null> => {
      try {
        await addRoadmapItem(horizon, name, description);
        await loadRoadmap();
        return null;
      } catch (cause) {
        return cause instanceof Error ? cause.message : "Couldn't add the item.";
      }
    },
    [loadRoadmap],
  );
}
