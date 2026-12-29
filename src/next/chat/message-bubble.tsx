import { useMediaQuery } from '@/app/hooks/use-media-query';
import type { ThreadMessage } from '@/types/index';
import { bubbleStamp, DELIVERY_LABEL, type DeliveryStatus, messageTime } from '../shell/chat-model';
import { WIDE_QUERY } from '../shell/screens';
import { Hand } from '../ui/hand';
import { Stamp } from '../ui/stamp';
import { AgentText } from './agent-text';
import styles from './chat.module.css';
import { LinkedText } from './linked-text';

interface MessageBubbleProps {
  message: ThreadMessage;
  delivery?: DeliveryStatus;
  detail?: string;
  onRetry?: () => void;
  onOpenIdea?: (ideaId: string) => void;
}

export function MessageBubble({
  message,
  delivery,
  detail,
  onRetry,
  onOpenIdea,
}: MessageBubbleProps) {
  const wide = useMediaQuery(WIDE_QUERY);
  const fromYou = message.from !== 'agent';
  const stamp = bubbleStamp(message);
  const failed = delivery === 'failed';
  const note = delivery ? (
    <Hand size="xs" color={failed ? 'danger' : 'inkSoft'} font="hand" className={styles.delivery}>
      {DELIVERY_LABEL[delivery]}
    </Hand>
  ) : null;
  return (
    <div className={`${styles.bubbleRow} ${fromYou ? styles.rowYou : styles.rowAgent}`}>
      <div className={`${styles.bubble} ${fromYou ? styles.bubbleYou : styles.bubbleAgent}`}>
        <div className={styles.meta}>
          {wide && message.kind === 'chat' ? (
            <Hand size="xs" bold color="inkSoft">
              {fromYou ? 'You' : 'Scout'}
            </Hand>
          ) : (
            <Stamp meaning={stamp.meaning}>{stamp.label}</Stamp>
          )}
          <Hand size="xs" color="inkSoft" font="hand">
            {messageTime(message.date)}
          </Hand>
        </div>
        {fromYou ? (
          <Hand size="base" className={styles.prose}>
            <LinkedText text={message.text} onOpenIdea={onOpenIdea} />
          </Hand>
        ) : (
          <AgentText text={message.text} onOpenIdea={onOpenIdea} />
        )}
      </div>
      {fromYou && note ? (
        failed ? (
          <button type="button" onClick={onRetry} className={styles.retryButton}>
            {note}
            {detail ? (
              <Hand size="sm" color="danger" className={styles.delivery}>
                {detail}
              </Hand>
            ) : null}
          </button>
        ) : (
          note
        )
      ) : null}
    </div>
  );
}
