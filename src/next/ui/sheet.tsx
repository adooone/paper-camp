import { type AnimationEvent, type ReactNode, useEffect, useState } from 'react';
import { chalkSurface } from './chalk-surface';
import styles from './sheet.module.css';

interface SheetProps {
  visible: boolean;
  onRequestClose: () => void;
  children: ReactNode;
  label?: string;
  chalk?: boolean;
  drawer?: boolean;
}

// folk-ui's Drawer slides from the side; the phone's sheet rises from the bottom and a wide screen gets a dialog.
export function Sheet({ visible, onRequestClose, children, label, chalk, drawer }: SheetProps) {
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) setMounted(true);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onRequestClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onRequestClose]);

  if (!mounted) return null;

  const onAnimationEnd = (event: AnimationEvent<HTMLDivElement>) => {
    if (!visible && event.target === event.currentTarget) setMounted(false);
  };

  const panel = [styles.panel, chalk && `${styles.chalk} ${chalkSurface}`, drawer && styles.drawer];
  return (
    <div
      className={[styles.overlay, !visible && styles.closing, drawer && styles.side]
        .filter(Boolean)
        .join(' ')}
    >
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        className={styles.scrim}
        onClick={onRequestClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={panel.filter(Boolean).join(' ')}
        onAnimationEnd={onAnimationEnd}
      >
        {children}
      </div>
    </div>
  );
}
