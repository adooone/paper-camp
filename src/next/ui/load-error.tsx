import { Button } from './button';
import { Hand } from './hand';
import styles from './load-error.module.css';

interface LoadErrorProps {
  line: string;
  onRetry: () => void;
}

export function LoadError({ line, onRetry }: LoadErrorProps) {
  return (
    <div role="alert" className={styles.root}>
      <Hand size="sm" color="inkSoft">
        {line}
      </Hand>
      <Button label="Try again" variant="secondary" size="sm" onPress={onRetry} />
    </div>
  );
}
