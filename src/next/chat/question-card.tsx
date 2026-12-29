import type { ThreadMessage } from '@/types/index';
import { Hand } from '../ui/hand';
import { KraftCard } from '../ui/kraft-card';
import { Stamp } from '../ui/stamp';
import { AgentText } from './agent-text';
import styles from './chat.module.css';

interface QuestionCardProps {
  message: ThreadMessage;
  onOpenIdea: (ideaId: string) => void;
  onAnswer: (ideaId: string) => void;
}

const optionList = (options: NonNullable<ThreadMessage['options']>): string =>
  options.map(({ label, consequence }) => `- ${label} — ${consequence}`).join('\n');

export function QuestionCard({ message, onOpenIdea, onAnswer }: QuestionCardProps) {
  const resolved = message.state === 'resolved';
  const ideaId = message.entityId;
  return (
    <div
      className={resolved ? styles.questionWrap : `${styles.questionWrap} ${styles.questionOpen}`}
    >
      <KraftCard className={styles.questionCard}>
        <div className={styles.questionBody}>
          <div className={styles.questionHead}>
            <Hand size="md" bold>
              {resolved ? 'Scout asked' : 'Scout has a question'}
            </Hand>
            <Stamp meaning={resolved ? 'done' : 'parked'}>{resolved ? 'resolved' : 'parked'}</Stamp>
          </div>
          <AgentText text={message.text} onOpenIdea={onOpenIdea} />
          {message.options?.length ? (
            <div className={styles.options}>
              <AgentText text={optionList(message.options)} onOpenIdea={onOpenIdea} />
            </div>
          ) : null}
          {ideaId ? (
            <button
              type="button"
              onClick={() => (resolved ? onOpenIdea(ideaId) : onAnswer(ideaId))}
              className={styles.ideaLink}
            >
              <Hand size="sm" color="inkSoft">
                {resolved ? `Open ${ideaId}` : `Answer about ${ideaId}`}
              </Hand>
            </button>
          ) : null}
        </div>
      </KraftCard>
    </div>
  );
}
