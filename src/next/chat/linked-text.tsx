import { linkedParts } from '../shell/chat-model';
import styles from './chat.module.css';

interface LinkedTextProps {
  text: string;
  onOpenIdea?: (ideaId: string) => void;
}

export function LinkedText({ text, onOpenIdea }: LinkedTextProps) {
  return linkedParts(text).map((part, at) =>
    'text' in part ? (
      part.text
    ) : onOpenIdea ? (
      <button
        key={at}
        type="button"
        onClick={() => onOpenIdea(part.ideaId)}
        className={styles.inlineLink}
      >
        {part.ideaId}
      </button>
    ) : (
      part.ideaId
    ),
  );
}
