import styles from './detail-title.module.css';
import { Hand } from './hand';
import type { TextSize } from './tokens';

interface DetailTitleProps {
  children: string;
  size?: TextSize;
}

/** The heading of an opened item. A wide screen sets every one in the title font at one size. */
export function DetailTitle({ children, size = 'xl' }: DetailTitleProps) {
  return (
    <Hand as="h2" size={size} bold className={styles.title}>
      {children}
    </Hand>
  );
}
