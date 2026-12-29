import { useCallback } from 'react';
import { useLiveLines } from '@/app/features/activity/hooks/use-live-lines';
import { fetchStashDiff } from '@/app/services/git-api';
import type { GitStashEntry } from '@/types/index';
import { stashAge, stashTitle } from '../shell/git-model';
import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import { LineBoard } from '../ui/line-board';
import { Sheet } from '../ui/sheet';
import styles from './git.module.css';

function StashDiff({ stash }: { stash: GitStashEntry }) {
  const { index } = stash;
  const fetcher = useCallback(
    () => fetchStashDiff(index).then((patch) => (patch ? patch.split('\n') : [])),
    [index],
  );
  const { lines, failed, retry } = useLiveLines(fetcher);
  return (
    <LineBoard
      lines={lines}
      failed={failed}
      live={false}
      label="Changes in the stash"
      empty="This stash holds no changes."
      onRetry={retry}
    />
  );
}

export function StashSheet({
  stash,
  onClose,
}: {
  stash: GitStashEntry | null;
  onClose: () => void;
}) {
  return (
    <Sheet visible={stash !== null} onRequestClose={onClose} label="Stash">
      {stash ? (
        <div className={styles.sheetBody}>
          <Hand size="xl" bold>
            {stashTitle(stash)}
          </Hand>
          <Hand size="sm" color="inkSoft">
            stash@{`{${stash.index}}`} · from {stash.branch} · {stashAge(stash.ageDays)}. A large
            stash shows only its first part.
          </Hand>
          <StashDiff stash={stash} />
          <div className={styles.sheetActions}>
            <span className={styles.grow} />
            <Button label="Close" variant="ghost" onPress={onClose} />
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
