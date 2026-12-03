import { useCallback, useMemo } from 'react';
import { useWorklist } from '@/app/hooks/use-worklist';
import { createTicket } from '@/app/services/content';
import { refreshPlans } from '@/app/services/query-client';
import type { WorklistEntry } from '@/types/index';
import { boardTickets } from '../shell/ideas-model';

export interface BoardTicketsState {
  tickets: WorklistEntry[];
  add: (title: string) => Promise<string | null>;
}

export function useBoardTickets(boardId: string): BoardTicketsState {
  const { worklist } = useWorklist();
  const tickets = useMemo(() => boardTickets(worklist ?? [], boardId), [worklist, boardId]);
  const add = useCallback(
    async (title: string) => {
      try {
        await createTicket({ boardId, title });
        await refreshPlans();
        return null;
      } catch (cause) {
        return cause instanceof Error ? cause.message : "The ticket couldn't be added.";
      }
    },
    [boardId],
  );
  return { tickets, add };
}
