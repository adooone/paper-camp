import { Spinner } from '@dendelion/folk-ui';
import { useCiRelease } from '@/app/hooks/use-ci-release';
import { ciRailTone, ciView } from '../shell/stack-model';
import { ToneDot } from './chalk';
import styles from './stack.module.css';

interface StackRailProps {
  agentActive: boolean;
  onExpand: () => void;
}

export function StackRail({ agentActive, onExpand }: StackRailProps) {
  const { ci } = useCiRelease();
  const ciTone = ciRailTone(ciView(ci));
  return (
    <div className={styles.rail}>
      <button
        type="button"
        aria-label="Expand the Stack"
        title="Expand the Stack"
        onClick={onExpand}
        className={styles.railToggle}
      >
        ‹
      </button>
      <span className={styles.railItem} title={agentActive ? 'Agent running' : 'No agent running'}>
        {agentActive ? (
          <Spinner size="small" label="Agent running" />
        ) : (
          <ToneDot tone="muted" label="No agent running" />
        )}
      </span>
      <span className={styles.railItem}>
        <ToneDot tone={ciTone} label={`CI: ${ciTone === 'muted' ? 'no runs' : ciTone}`} />
      </span>
      <span className={styles.railWord} aria-hidden="true">
        Stack
      </span>
    </div>
  );
}
