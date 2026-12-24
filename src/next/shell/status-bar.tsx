import { GitBranchIcon, RefreshIcon } from '@dendelion/folk-ui';
import { useRefreshAll } from '@/app/features/plans/actions/refresh-button';
import { useStatusBar } from '@/app/hooks/use-status-bar';
import { switchToClassicDesk } from '@/app/services/desk-switch';
import { useLogSnapshot } from '../hooks/use-runs-snapshot';
import { chalkSurface } from '../ui/chalk-surface';
import { Hand } from '../ui/hand';
import { IconButton } from '../ui/icon-button';
import styles from './status-bar.module.css';
import { attentionItems, repoItems, type StatusItem } from './status-bar-model';

const TONE_CLASS: Record<StatusItem['tone'], string | undefined> = {
  plain: undefined,
  quiet: styles.quiet,
  warn: styles.warn,
  fail: styles.fail,
  running: undefined,
};

function Item({ item, onOpen }: { item: StatusItem; onOpen: (path: string) => void }) {
  const { path } = item;
  const body = (
    <>
      {item.id === 'branch' ? <GitBranchIcon size={14} /> : null}
      <Hand
        size="xs"
        bold={item.tone === 'warn' || item.tone === 'fail'}
        color={item.tone === 'fail' ? 'danger' : 'ink'}
      >
        {item.label}
      </Hand>
    </>
  );
  const className = [styles.item, TONE_CLASS[item.tone]].filter(Boolean).join(' ');
  return path ? (
    <button type="button" onClick={() => onOpen(path)} className={`${className} ${styles.link}`}>
      {body}
    </button>
  ) : (
    <span className={className}>{body}</span>
  );
}

export function StatusBar({ onOpen }: { onOpen: (path: string) => void }) {
  // The item opens the Log, so it counts what the Log lists, not every stored notification.
  const { unreadCount } = useLogSnapshot();
  const facts = { ...useStatusBar(), unreadNotificationCount: unreadCount };
  const { refresh, refreshing } = useRefreshAll();
  return (
    <div className={`${styles.bar} ${chalkSurface}`} role="status" aria-label="Repository status">
      <div className={styles.group}>
        {repoItems(facts).map((item) => (
          <Item key={item.id} item={item} onOpen={onOpen} />
        ))}
      </div>
      <div className={styles.group}>
        {attentionItems(facts).map((item) => (
          <Item key={item.id} item={item} onOpen={onOpen} />
        ))}
        <button
          type="button"
          title="Open this page in the classic desk"
          onClick={switchToClassicDesk}
          className={`${styles.item} ${styles.link}`}
        >
          <Hand size="xs">Classic desk</Hand>
        </button>
        <IconButton
          icon={<RefreshIcon size={14} />}
          label={refreshing ? 'Refreshing…' : 'Refresh data'}
          onPress={() => void refresh()}
          disabled={refreshing}
        />
      </div>
    </div>
  );
}
