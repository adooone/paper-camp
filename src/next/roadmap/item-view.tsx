import { useState } from 'react';
import type { ResolvedIdea } from '@/types/index';
import { DocMarkdown } from '../docs/doc-markdown';
import { useRoadmapItemActions } from '../hooks/use-roadmap-item-screen';
import { BackHeader } from '../shell/back-header';
import {
  closedIdeas,
  ideaStatusStamp,
  itemDetail,
  itemFacts,
  itemStateStamp,
  openIdeas,
  type RoadmapItemPlace,
} from '../shell/roadmap-model';
import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import { KraftCard } from '../ui/kraft-card';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { Sheet } from '../ui/sheet';
import { Stamp } from '../ui/stamp';
import { EditForm, MoveForm, PromoteForm, RemoveForm } from './item-sheets';
import styles from './roadmap.module.css';
import { ThoughtsSection } from './thoughts-section';

type OpenSheet =
  | { kind: 'edit' }
  | { kind: 'move' }
  | { kind: 'remove' }
  | { kind: 'promote'; thought?: string };

interface ItemViewProps {
  place: RoadmapItemPlace;
  otherHorizons: string[];
  onBack: () => void;
  onOpenIdea: (id: string) => void;
  onRenamed: (name: string) => void;
  onRemoved: () => void;
}

const ideaProgress = (idea: ResolvedIdea): string =>
  idea.phases.length === 0
    ? 'drafted'
    : `${idea.phases.filter((phase) => phase.done).length} / ${idea.phases.length} phases`;

interface IdeaRowsProps {
  ideas: ResolvedIdea[];
  onOpen: (id: string) => void;
}

const IdeaRows = ({ ideas, onOpen }: IdeaRowsProps) => (
  <Rows>
    {ideas.map((idea) => {
      const stamp = ideaStatusStamp(idea.status);
      return (
        <ListRow
          key={idea.id}
          eyebrow={idea.id}
          title={idea.title}
          detail={ideaProgress(idea)}
          trailing={<Stamp meaning={stamp.meaning}>{stamp.label}</Stamp>}
          accessibilityLabel={`Open ${idea.id}`}
          onPress={() => onOpen(idea.id)}
        />
      );
    })}
  </Rows>
);

export function ItemView({
  place,
  otherHorizons,
  onBack,
  onOpenIdea,
  onRenamed,
  onRemoved,
}: ItemViewProps) {
  const { item, horizonTitle } = place;
  const actions = useRoadmapItemActions(place);
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const [shippedOpen, setShippedOpen] = useState(false);
  const close = () => setSheet(null);
  const editable = horizonTitle !== null;
  const stamp = itemStateStamp(item);
  const open = openIdeas(item);
  const closed = closedIdeas(item);
  const form = { place, actions, onClose: close };

  return (
    <article className={styles.item}>
      <BackHeader onBack={onBack} label="Roadmap" />
      <div className={styles.itemBody}>
        <div className={styles.itemHead}>
          <Hand as="h2" size="xl" bold>
            {item.name}
          </Hand>
          {editable ? <Stamp meaning={stamp.meaning}>{stamp.label}</Stamp> : null}
        </div>
        {editable ? (
          <div className={styles.itemActions}>
            <Button
              label="Promote to idea"
              size="sm"
              disabled={actions.busy}
              onPress={() => setSheet({ kind: 'promote' })}
            />
            <Button
              label="Edit"
              variant="secondary"
              size="sm"
              disabled={actions.busy}
              onPress={() => setSheet({ kind: 'edit' })}
            />
            <Button
              label="Move"
              variant="secondary"
              size="sm"
              disabled={actions.busy || otherHorizons.length === 0}
              onPress={() => setSheet({ kind: 'move' })}
            />
            <Button
              label={item.shippedOn === undefined ? 'Mark shipped' : 'Reopen'}
              variant="secondary"
              size="sm"
              disabled={actions.busy}
              onPress={() => void actions.toggleShipped()}
            />
            <Button
              label="Remove"
              variant="ghost"
              size="sm"
              disabled={actions.busy}
              onPress={() => setSheet({ kind: 'remove' })}
            />
          </div>
        ) : null}
        {actions.error ? (
          <Hand size="sm" color="danger">
            {actions.error}
          </Hand>
        ) : null}
        <KraftCard>
          {item.description ? <DocMarkdown>{item.description}</DocMarkdown> : null}
          <Hand size="sm" color="inkSoft">
            {itemDetail(item)}
          </Hand>
          <Hand size="xs" color="inkFaint">
            {itemFacts(place)}
          </Hand>
        </KraftCard>
        {open.length > 0 ? (
          <div className={styles.group}>
            <ListLabel>Open</ListLabel>
            <IdeaRows ideas={open} onOpen={onOpenIdea} />
          </div>
        ) : null}
        <ThoughtsSection
          thoughts={item.candidates}
          editable={editable}
          actions={actions}
          onPromote={(thought) => setSheet({ kind: 'promote', thought })}
        />
        {closed.length > 0 ? (
          <div className={styles.group}>
            <ListLabel
              onPress={() => setShippedOpen((value) => !value)}
              trailing={<Stamp meaning="done">{String(closed.length)}</Stamp>}
            >
              {shippedOpen ? 'Shipped ▾' : 'Shipped ▸'}
            </ListLabel>
            {shippedOpen ? <IdeaRows ideas={closed} onOpen={onOpenIdea} /> : null}
          </div>
        ) : null}
      </div>
      <Sheet visible={sheet !== null} onRequestClose={close} label={item.name}>
        {sheet?.kind === 'edit' ? <EditForm {...form} onRenamed={onRenamed} /> : null}
        {sheet?.kind === 'move' ? <MoveForm {...form} horizons={otherHorizons} /> : null}
        {sheet?.kind === 'remove' ? <RemoveForm {...form} onRemoved={onRemoved} /> : null}
        {sheet?.kind === 'promote' ? <PromoteForm {...form} thought={sheet.thought} /> : null}
      </Sheet>
    </article>
  );
}
