import { useState } from 'react';
import type { WorklistEntry } from '@/types/index';
import { useBoardTickets } from '../hooks/use-board-tickets';
import { ideaStatusMeaning } from '../shell/idea-model';
import { progressOf, STATUS_LABEL, statusOf } from '../shell/ideas-model';
import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { Stamp } from '../ui/stamp';
import { AddTicketSheet } from './add-ticket-sheet';
import styles from './idea.module.css';

interface TicketListProps {
  tickets: WorklistEntry[];
  onOpen: (ticket: WorklistEntry) => void;
  onAdd: () => void;
}

export function TicketList({ tickets, onOpen, onAdd }: TicketListProps) {
  return (
    <div className={styles.section}>
      <ListLabel
        trailing={
          <Button
            label="Add ticket"
            variant="ghost"
            size="sm"
            accessibilityLabel="Add a ticket to this board"
            onPress={onAdd}
          />
        }
      >
        Tickets
      </ListLabel>
      {tickets.length === 0 ? (
        <Hand size="sm" color="inkSoft" className={styles.none}>
          No tickets yet — add one to start the decomposition.
        </Hand>
      ) : (
        <Rows>
          {tickets.map((ticket) => {
            const status = statusOf(ticket);
            return (
              <ListRow
                key={ticket.id}
                eyebrow={ticket.id}
                title={ticket.title}
                detail={progressOf(ticket) ?? undefined}
                trailing={<Stamp meaning={ideaStatusMeaning(status)}>{STATUS_LABEL[status]}</Stamp>}
                accessibilityLabel={`Open ${ticket.title}`}
                onPress={() => onOpen(ticket)}
              />
            );
          })}
        </Rows>
      )}
    </div>
  );
}

interface TicketsSectionProps {
  boardId: string;
  onOpen: (ticket: WorklistEntry) => void;
}

export function TicketsSection({ boardId, onOpen }: TicketsSectionProps) {
  const board = useBoardTickets(boardId);
  const [adding, setAdding] = useState(false);
  return (
    <>
      <TicketList tickets={board.tickets} onOpen={onOpen} onAdd={() => setAdding(true)} />
      <AddTicketSheet visible={adding} onAdd={board.add} onClose={() => setAdding(false)} />
    </>
  );
}
