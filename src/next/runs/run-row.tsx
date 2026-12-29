import type { LogRow } from '@/types/index';
import { useNow } from '../hooks/use-now';
import { formatWhen } from '../shell/dates';
import { formatElapsed } from '../shell/projects-copy';
import { earnsStamp, outcomeLabel, outcomeMeaning, rowTitle } from '../shell/run-model';
import { Hand } from '../ui/hand';
import { ListRow } from '../ui/list';
import { Stamp } from '../ui/stamp';

function RunningTicker({ startedAt }: { startedAt: string }) {
  const now = useNow(1000);
  return (
    <Hand size="sm" color="inkSoft">
      {formatElapsed(startedAt, now)}
    </Hand>
  );
}

interface LogListRowProps {
  row: LogRow;
  when?: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}

export function LogListRow({
  row,
  when = formatWhen(row.timestamp),
  detail,
  selected,
  onPress,
}: LogListRowProps) {
  const meaning = outcomeMeaning[row.outcome];
  return (
    <ListRow
      eyebrow={when}
      detail={detail}
      title={rowTitle(row)}
      muted={!row.unread}
      selected={selected}
      accessibilityLabel={`Open ${rowTitle(row)}`}
      onPress={onPress}
      trailing={
        <>
          {row.source.kind === 'running' ? (
            <RunningTicker startedAt={row.source.task.startedAt} />
          ) : null}
          {earnsStamp(meaning) ? (
            <Stamp meaning={meaning}>{outcomeLabel[row.outcome]}</Stamp>
          ) : null}
        </>
      }
    />
  );
}
