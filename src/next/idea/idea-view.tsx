import type { ReactNode } from 'react';
import type { IdeaScreenState } from '../hooks/use-idea-screen';
import { ideaStatusMeaning } from '../shell/idea-model';
import { STATUS_LABEL, statusOf } from '../shell/ideas-model';
import { Hand } from '../ui/hand';
import { ListLabel } from '../ui/list';
import { Stamp } from '../ui/stamp';
import { ScreenActionBar } from './action-bar';
import { BodyCard, FullBody } from './body-card';
import { HeadCard, IdeaHeader } from './head-card';
import styles from './idea.module.css';
import { PhaseList } from './phase-list';
import { StatusSection } from './status-section';
import { ThreadSection } from './thread-section';

interface IdeaViewProps {
  screen: IdeaScreenState;
  onBack?: () => void;
  onDiscuss: () => void;
  onOpenBoard?: (boardId: string) => void;
  tickets?: ReactNode;
  /** Present on a wide screen: the quick-actions panel beside the reading column. */
  aside?: ReactNode;
}

export function IdeaView({
  screen,
  onBack,
  onDiscuss,
  onOpenBoard,
  tickets,
  aside,
}: IdeaViewProps) {
  const { idea } = screen;
  if (!idea) return null;
  const status = statusOf(idea);
  const error = screen.error ? (
    <Hand size="sm" color="danger">
      {screen.error}
    </Hand>
  ) : null;
  const phases =
    screen.placeholder || tickets ? null : (
      <PhaseList
        idea={idea}
        activeIndex={screen.activeIndex}
        tail={screen.tail}
        liveKind={screen.liveKind}
      />
    );

  if (aside) {
    return (
      <article className={styles.page}>
        <div className={styles.layout}>
          <div className={styles.head}>
            <IdeaHeader idea={idea} activeIndex={screen.activeIndex} onOpenBoard={onOpenBoard} />
            {error}
          </div>
          <div className={styles.main}>
            {tickets}
            {phases}
            <div className={styles.section}>
              <ListLabel>Description</ListLabel>
              <FullBody body={idea.body} />
            </div>
            <ThreadSection messages={idea.thread ?? []} />
          </div>
          <div className={styles.side}>{aside}</div>
        </div>
      </article>
    );
  }

  return (
    <article className={styles.column}>
      {onBack ? (
        <div className={styles.header}>
          <button type="button" onClick={onBack} className={styles.back}>
            <Hand size="base" bold color="inkSoft">
              ← Back
            </Hand>
          </button>
          <Stamp meaning={ideaStatusMeaning(status)}>{STATUS_LABEL[status]}</Stamp>
        </div>
      ) : null}
      <HeadCard
        idea={idea}
        status={status}
        activeIndex={screen.activeIndex}
        onOpenBoard={onOpenBoard}
      />
      {error}
      {tickets}
      {phases}
      <div className={styles.section}>
        <ListLabel>Description</ListLabel>
        <BodyCard body={idea.body} />
      </div>
      <StatusSection
        status={status}
        busy={screen.transitionBusy}
        disabled={screen.locked}
        onSelect={screen.transition}
      />
      <ThreadSection messages={idea.thread ?? []} onDiscuss={onDiscuss} />
      {tickets && !screen.locked ? null : <ScreenActionBar screen={screen} />}
    </article>
  );
}
