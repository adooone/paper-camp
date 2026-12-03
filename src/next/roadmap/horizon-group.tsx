import { useState } from 'react';
import type { ResolvedRoadmapHorizon, ResolvedRoadmapItem } from '@/types/index';
import { horizonSummary, rollupFigure } from '../shell/roadmap-model';
import { Hand } from '../ui/hand';
import { ListLabel, Rows } from '../ui/list';
import { Stamp } from '../ui/stamp';
import { ItemRow } from './item-row';
import styles from './roadmap.module.css';

interface HorizonGroupProps {
  horizon: ResolvedRoadmapHorizon;
  selected?: string;
  onOpen: (name: string) => void;
}

export function HorizonGroup({ horizon, selected, onOpen }: HorizonGroupProps) {
  const [shippedOpen, setShippedOpen] = useState(false);
  const open = horizon.items.filter((item) => item.state !== 'shipped');
  const shipped = horizon.items.filter((item) => item.state === 'shipped');
  const rows = (items: ResolvedRoadmapItem[]) => (
    <Rows>
      {items.map((item) => (
        <ItemRow key={item.name} item={item} selected={item.name === selected} onOpen={onOpen} />
      ))}
    </Rows>
  );
  return (
    <div className={styles.group}>
      <ListLabel trailing={<Stamp meaning="idle">{rollupFigure(horizon.rollup)}</Stamp>}>
        {horizon.title}
      </ListLabel>
      <div className={styles.note}>
        {horizon.intro ? (
          <Hand size="sm" color="inkSoft">
            {horizon.intro}
          </Hand>
        ) : null}
        <Hand size="xs" color="inkFaint">
          {horizonSummary(horizon)}
        </Hand>
      </div>
      {horizon.items.length === 0 ? (
        <div className={styles.note}>
          <Hand size="sm" color="inkSoft">
            Nothing here matches.
          </Hand>
        </div>
      ) : null}
      {open.length > 0 ? rows(open) : null}
      {shipped.length > 0 ? (
        <>
          <ListLabel
            onPress={() => setShippedOpen((value) => !value)}
            trailing={<Stamp meaning="done">{String(shipped.length)}</Stamp>}
          >
            {shippedOpen ? 'Shipped ▾' : 'Shipped ▸'}
          </ListLabel>
          {shippedOpen ? rows(shipped) : null}
        </>
      ) : null}
    </div>
  );
}
