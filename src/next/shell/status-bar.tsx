import { RefreshIcon } from '@dendelion/folk-ui';
import type { ReactNode } from 'react';
import { useRefreshAll } from '@/app/features/plans/actions/refresh-button';
import { useStatusBar } from '@/app/hooks/use-status-bar';
import { switchToClassicDesk } from '@/app/services/desk-switch';
import { chalkSurface } from '../ui/chalk-surface';
import { Hand } from '../ui/hand';
import { IconButton } from '../ui/icon-button';
import { Glyph, NAV_ICONS } from './nav-icons';
import styles from './status-bar.module.css';
import { attentionItems, repoItems, type StatusItem } from './status-bar-model';

const ICONS: Record<StatusItem['id'], ReactNode> = {
  branch: NAV_ICONS.git,
  changes: NAV_ICONS.diff,
  failing: <Glyph d="M12 4 2.5 20h19L12 4ZM12 10v4M12 17v.5" />,
  setup: NAV_ICONS.settings,
  signin: <Glyph d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20a7.5 7.5 0 0 1 15 0" />,
  chat: NAV_ICONS.chat,
};

const TONE_CLASS: Record<StatusItem['tone'], string> = {
  plain: '',
  warn: styles.warn,
  fail: styles.fail,
};

function Items({ items, onOpen }: { items: StatusItem[]; onOpen: (path: string) => void }) {
  return items.map((item) => (
    <button
      key={item.id}
      type="button"
      onClick={() => onOpen(item.path)}
      className={`${styles.item} ${styles.link} ${TONE_CLASS[item.tone]}`}
    >
      {ICONS[item.id]}
      <Hand size="xs" bold={item.tone !== 'plain'}>
        {item.label}
      </Hand>
    </button>
  ));
}

export function StatusBar({ onOpen }: { onOpen: (path: string) => void }) {
  const facts = useStatusBar();
  const { refresh, refreshing } = useRefreshAll();
  return (
    <div className={`${styles.bar} ${chalkSurface}`} role="status" aria-label="Repository status">
      <div className={styles.group}>
        <Items items={repoItems(facts)} onOpen={onOpen} />
      </div>
      <div className={styles.group}>
        <Items items={attentionItems(facts)} onOpen={onOpen} />
        <div className={styles.tools}>
          <IconButton
            icon={<Glyph d="M4 8h15l-4-4M20 16H5l4 4" />}
            label="Open this page in the classic desk"
            onPress={switchToClassicDesk}
          />
          <IconButton
            icon={<RefreshIcon size={14} />}
            label={refreshing ? 'Refreshing…' : 'Refresh data'}
            onPress={() => void refresh()}
            disabled={refreshing}
          />
        </div>
      </div>
    </div>
  );
}
