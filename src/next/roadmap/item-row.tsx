import type { ResolvedRoadmapItem } from '@/types/index';
import { itemDetail, itemExceptionStamp, plainInline } from '../shell/roadmap-model';
import { Hand } from '../ui/hand';
import { ListRow } from '../ui/list';
import { Stamp } from '../ui/stamp';

interface ItemRowProps {
  item: ResolvedRoadmapItem;
  wide: boolean;
  onOpen: (name: string) => void;
}

export function ItemRow({ item, wide, onOpen }: ItemRowProps) {
  const stamp = itemExceptionStamp(item);
  return (
    <ListRow
      title={item.name}
      detail={
        <>
          {item.description ? (
            <Hand size="sm" color="inkSoft" numberOfLines={2}>
              {plainInline(item.description)}
            </Hand>
          ) : null}
          {wide ? null : (
            <Hand size="xs" color="inkFaint">
              {itemDetail(item)}
            </Hand>
          )}
        </>
      }
      trailing={
        <>
          {wide ? (
            <Hand size="xs" color="inkFaint">
              {itemDetail(item)}
            </Hand>
          ) : null}
          {stamp ? <Stamp meaning={stamp.meaning}>{stamp.label}</Stamp> : null}
        </>
      }
      muted={item.state === 'shipped'}
      accessibilityLabel={`Open ${item.name}`}
      onPress={() => onOpen(item.name)}
    />
  );
}
