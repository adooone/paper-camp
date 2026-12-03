import type { ReactNode } from 'react';
import styles from './icon-button.module.css';

interface IconButtonProps {
  icon: ReactNode;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

// folk-ui's IconButton grows a sketched blob on hover; this one tints its own square.
export function IconButton({ icon, label, onPress, disabled }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onPress}
      disabled={disabled}
      className={styles.button}
    >
      {icon}
    </button>
  );
}
