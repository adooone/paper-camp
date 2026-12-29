import type { EntityDetailEntry, PlanStatus } from '@/types/index';
import { formatProgress, ideaStatusMeaning } from '../shell/idea-model';
import { STATUS_LABEL } from '../shell/ideas-model';
import { DetailTitle } from '../ui/detail-title';
import { Hand } from '../ui/hand';
import { KraftCard } from '../ui/kraft-card';
import { Stamp } from '../ui/stamp';
import styles from './idea.module.css';

interface HeadCardProps {
  idea: EntityDetailEntry;
  status: PlanStatus;
  activeIndex: number | null;
  onOpenBoard?: (boardId: string) => void;
}

export function HeadCard({ idea, status, activeIndex, onOpenBoard }: HeadCardProps) {
  const done = idea.phases.filter((phase) => phase.done).length;
  const active = activeIndex == null ? undefined : idea.phases[activeIndex];
  const boardId = idea.kind === 'ticket' ? idea.idea : undefined;
  return (
    <KraftCard className={styles.headCard}>
      <div className={styles.headTop}>
        <div className={styles.headId}>
          <Hand size="xs" color="inkFaint">
            {idea.id}
          </Hand>
          {idea.type ? <Stamp meaning="idle">{idea.type}</Stamp> : null}
        </div>
        <Stamp meaning={ideaStatusMeaning(status)}>{STATUS_LABEL[status]}</Stamp>
      </div>
      <Hand as="h2" size="xl" bold>
        {idea.title}
      </Hand>
      {boardId && onOpenBoard ? (
        <button
          type="button"
          aria-label={`Open board ${boardId}`}
          onClick={() => onOpenBoard(boardId)}
          className={styles.boardLink}
        >
          <Stamp meaning="running">ticket</Stamp>
          <Hand size="sm" color="inkSoft">
            On board {boardId}
          </Hand>
        </button>
      ) : null}
      <Hand size="md" color="inkSoft">
        {formatProgress(done, idea.phases.length)}
      </Hand>
      {active && activeIndex != null ? (
        <Hand size="sm" color="inkSoft">
          {`Working on phase ${activeIndex + 1}: ${active.text}`}
        </Hand>
      ) : null}
    </KraftCard>
  );
}

export function IdeaHeader({ idea, activeIndex, onOpenBoard }: Omit<HeadCardProps, 'status'>) {
  const active = activeIndex == null ? undefined : idea.phases[activeIndex];
  const boardId = idea.kind === 'ticket' ? idea.idea : undefined;
  return (
    <header className={styles.ideaHeader}>
      <Hand size="sm" color="inkFaint">
        {[idea.id, idea.type].filter(Boolean).join(' · ')}
      </Hand>
      <DetailTitle>{idea.title}</DetailTitle>
      {boardId && onOpenBoard ? (
        <button
          type="button"
          aria-label={`Open board ${boardId}`}
          onClick={() => onOpenBoard(boardId)}
          className={styles.boardLink}
        >
          <Hand size="sm" color="inkSoft">
            {`Ticket on board ${boardId} ›`}
          </Hand>
        </button>
      ) : null}
      {active && activeIndex != null ? (
        <Hand size="sm" color="inkSoft">
          {`Working on phase ${activeIndex + 1}: ${active.text}`}
        </Hand>
      ) : null}
    </header>
  );
}
