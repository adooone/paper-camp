import { syncWarning } from '../shell/git-model';
import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import { Sheet } from '../ui/sheet';
import styles from './git.module.css';

interface SyncSheetProps {
  visible: boolean;
  branch: string;
  changed: number;
  onClose: () => void;
  onSync: () => void;
}

export function SyncSheet({ visible, branch, changed, onClose, onSync }: SyncSheetProps) {
  return (
    <Sheet visible={visible} onRequestClose={onClose} label="Sync to main">
      <div className={styles.sheetBody}>
        <Hand size="xl" bold>
          Sync to main?
        </Hand>
        <Hand size="base" color="inkSoft">
          {syncWarning(branch, changed)}
        </Hand>
        <div className={styles.sheetActions}>
          <span className={styles.grow} />
          <Button label="Cancel" variant="ghost" onPress={onClose} />
          <Button label="Sync to main" onPress={onSync} />
        </div>
      </div>
    </Sheet>
  );
}
