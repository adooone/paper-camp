import { useNavigate } from '@tanstack/react-router';
import type { EntityDetailEntry } from '@/types/index';
import { useIdeaQuickActions } from '../hooks/use-idea-quick-actions';
import { type IdeaScreenState, useIdeaScreen } from '../hooks/use-idea-screen';
import { ScreenActionBar } from '../idea/action-bar';
import { IdeaView } from '../idea/idea-view';
import { QuickActionsPanel } from '../idea/quick-actions';
import { TicketsSection } from '../idea/tickets-section';
import { formatProgress } from '../shell/idea-model';
import { statusOf } from '../shell/ideas-model';
import { moveTargets } from '../shell/quick-actions-model';
import { entityPath, ideaPath, SCREEN_PATHS } from '../shell/screens';
import { EmptyState } from '../ui/empty-state';
import { SkeletonRows } from '../ui/skeleton-rows';

interface IdeaColumnProps {
  ideaId: string;
  onBack?: () => void;
}

interface AsideProps {
  screen: IdeaScreenState;
  idea: EntityDetailEntry;
  board: boolean;
  onDiscuss: () => void;
}

function QuickActionsAside({ screen, idea, board, onDiscuss }: AsideProps) {
  const status = statusOf(idea);
  const quick = useIdeaQuickActions(idea, status, screen.reload);
  const done = idea.phases.filter((phase) => phase.done).length;
  return (
    <QuickActionsPanel
      status={status}
      progress={formatProgress(done, idea.phases.length)}
      actionBar={board && !screen.locked ? null : <ScreenActionBar screen={screen} />}
      quick={quick}
      moves={moveTargets(status)}
      moveBusy={screen.transitionBusy}
      locked={screen.locked}
      onMove={screen.transition}
      onDiscuss={onDiscuss}
    />
  );
}

function IdeaScreen({ ideaId, onBack }: IdeaColumnProps) {
  const screen = useIdeaScreen(ideaId);
  const navigate = useNavigate();
  const discuss = () => void navigate({ to: SCREEN_PATHS.chat, search: { about: ideaId } });
  if (screen.load === 'loading') return <SkeletonRows page />;
  if (screen.load === 'failed' || !screen.idea) {
    return (
      <EmptyState
        title="Couldn't load this idea"
        line={`${ideaId} did not come back from this project.`}
        actionLabel={onBack ? 'Back to ideas' : 'Try again'}
        onAction={onBack ?? (() => void screen.reload())}
      />
    );
  }
  const board = screen.idea.kind === 'board';
  return (
    <IdeaView
      screen={screen}
      onBack={onBack}
      onDiscuss={discuss}
      onOpenBoard={(boardId) => void navigate({ to: ideaPath(boardId) })}
      tickets={
        board ? (
          <TicketsSection
            boardId={ideaId}
            onOpen={(ticket) => void navigate({ to: entityPath(ticket) })}
          />
        ) : undefined
      }
      aside={
        onBack ? undefined : (
          <QuickActionsAside screen={screen} idea={screen.idea} board={board} onDiscuss={discuss} />
        )
      }
    />
  );
}

export function IdeaColumn({ ideaId, onBack }: IdeaColumnProps) {
  return <IdeaScreen key={ideaId} ideaId={ideaId} onBack={onBack} />;
}
