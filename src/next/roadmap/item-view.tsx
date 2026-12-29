import { useState } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import type { ResolvedIdea } from '@/types/index';
import { DocMarkdown } from '../docs/doc-markdown';
import { useRoadmapItemActions } from '../hooks/use-roadmap-item-screen';
import { BackHeader } from '../shell/back-header';
import {
  closedIdeas,
  ideaProgress,
  ideaStatusStamp,
  itemDetail,
  itemFacts,
  itemStateStamp,
  openIdeas,
  type RoadmapItemPlace,
} from '../shell/roadmap-model';
import { WIDE_QUERY } from '../shell/screens';
import { Button } from '../ui/button';
import { DetailTitle } from '../ui/detail-title';
import { Hand } from '../ui/hand';
import { KraftCard } from '../ui/kraft-card';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { Sheet } from '../ui/sheet';
import { Stamp } from '../ui/stamp';
import { ItemActions, ItemFacts, type ItemSheet } from './item-facts';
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

interface IdeaRowsProps {
  ideas: ResolvedIdea[];
  onOpen: (id: string) => void;
}

const IDEAS_SHOWN = 15;

const IdeaRows = ({ ideas, onOpen }: IdeaRowsProps) => {
  const [all, setAll] = useState(false);
  return (
    <>
      <Rows>
        {(all ? ideas : ideas.slice(0, IDEAS_SHOWN)).map((idea) => {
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
      {ideas.length > IDEAS_SHOWN ? (
        <Button
          label={all ? 'Show fewer' : `Show all ${ideas.length}`}
          variant="secondary"
          size="sm"
          onPress={() => setAll((value) => !value)}
          className={styles.more}
        />
      ) : null}
    </>
  );
};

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
  const close = () => setSheet(null);
  const editable = horizonTitle !== null;
  const stamp = itemStateStamp(item);
  const open = openIdeas(item);
  const closed = closedIdeas(item);
  const [unfolded, setUnfolded] = useState<boolean | null>(null);
  // With nothing open, the closed ideas are what there is to read.
  const closedOpen = unfolded ?? open.length === 0;
  const wide = useMediaQuery(WIDE_QUERY);
  const controls = {
    place,
    actions,
    canMove: otherHorizons.length > 0,
    onOpen: (kind: ItemSheet) => setSheet({ kind }),
  };
  const form = { place, actions, onClose: close };

  return (
    <article className={styles.item}>
      <BackHeader onBack={onBack} label="Roadmap" />
      <div className={styles.itemBody}>
        <div className={styles.columns}>
          {wide ? <ItemFacts {...controls} /> : null}
          <div className={styles.itemMain}>
            <div className={styles.itemHead}>
              <DetailTitle>{item.name}</DetailTitle>
              {editable && !wide ? <Stamp meaning={stamp.meaning}>{stamp.label}</Stamp> : null}
            </div>
            {editable && !wide ? <ItemActions {...controls} /> : null}
            {actions.error ? (
              <Hand size="sm" color="danger">
                {actions.error}
              </Hand>
            ) : null}
            {wide ? (
              <div className={styles.group}>
                <ListLabel>Description</ListLabel>
                {item.description ? (
                  <DocMarkdown>{item.description}</DocMarkdown>
                ) : (
                  <div className={styles.note}>
                    <Hand size="sm" color="inkSoft">
                      No description yet.
                    </Hand>
                  </div>
                )}
              </div>
            ) : (
              <KraftCard>
                {item.description ? <DocMarkdown>{item.description}</DocMarkdown> : null}
                <Hand size="sm" color="inkSoft">
                  {itemDetail(item)}
                </Hand>
                <Hand size="xs" color="inkFaint">
                  {itemFacts(place)}
                </Hand>
              </KraftCard>
            )}
            {open.length > 0 ? (
              <div className={styles.group}>
                <ListLabel>Open ideas</ListLabel>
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
                  onPress={() => setUnfolded(!closedOpen)}
                  trailing={<Stamp meaning="done">{String(closed.length)}</Stamp>}
                >
                  {closedOpen ? 'Closed ideas ▾' : 'Closed ideas ▸'}
                </ListLabel>
                {closedOpen ? <IdeaRows ideas={closed} onOpen={onOpenIdea} /> : null}
              </div>
            ) : null}
          </div>
        </div>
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
