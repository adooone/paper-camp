import { DocMarkdown } from '../docs/doc-markdown';
import styles from './chat.module.css';
import { linkedComponents } from './linked-components';

interface AgentTextProps {
  text: string;
  onOpenIdea?: (ideaId: string) => void;
}

/** An agent's markdown, with idea ids in its prose turned into links. */
export function AgentText({ text, onOpenIdea }: AgentTextProps) {
  return (
    <div className={styles.agentText}>
      <DocMarkdown components={linkedComponents(onOpenIdea)}>{text}</DocMarkdown>
    </div>
  );
}
