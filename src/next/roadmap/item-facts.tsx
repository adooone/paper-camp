import type { RoadmapItemActions } from '../hooks/use-roadmap-item-screen';
import { FiguresPanel } from '../queue/figures-panel';
import { itemFigures, type RoadmapItemPlace } from '../shell/roadmap-model';
import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import styles from './roadmap.module.css';

export type ItemSheet = 'promote' | 'edit' | 'move' | 'remove';

interface ItemActionsProps {
  place: RoadmapItemPlace;
  actions: RoadmapItemActions;
  canMove: boolean;
  onOpen: (sheet: ItemSheet) => void;
}

export function ItemActions({ place, actions, canMove, onOpen }: ItemActionsProps) {
  const { item } = place;
  const shipped = item.shippedOn !== undefined;
  // Once every idea has shipped, closing the item is the next step rather than another idea.
  const ship = (
    <Button
      key="ship"
      label={shipped ? 'Reopen' : 'Mark shipped'}
      variant={item.readyToShip && !shipped ? 'primary' : 'secondary'}
      size="sm"
      disabled={actions.busy}
      onPress={() => void actions.toggleShipped()}
    />
  );
  const promote = (
    <Button
      key="promote"
      label="Promote to idea"
      variant={item.readyToShip || shipped ? 'secondary' : 'primary'}
      size="sm"
      disabled={actions.busy}
      onPress={() => onOpen('promote')}
    />
  );
  return (
    <div className={styles.itemActions}>
      {item.readyToShip && !shipped ? [ship, promote] : [promote, ship]}
      <Button
        label="Edit"
        variant="secondary"
        size="sm"
        disabled={actions.busy}
        onPress={() => onOpen('edit')}
      />
      <Button
        label="Move"
        variant="secondary"
        size="sm"
        disabled={actions.busy || !canMove}
        onPress={() => onOpen('move')}
      />
      <Button
        label="Remove"
        variant="ghost"
        size="sm"
        disabled={actions.busy}
        onPress={() => onOpen('remove')}
      />
    </div>
  );
}

export function ItemFacts(props: ItemActionsProps) {
  return (
    <FiguresPanel title="Item" figures={itemFigures(props.place)}>
      {props.place.horizonTitle === null ? (
        <Hand size="xs" color="inkSoft">
          A standing concern is edited in ROADMAP.md.
        </Hand>
      ) : (
        <ItemActions {...props} />
      )}
    </FiguresPanel>
  );
}
