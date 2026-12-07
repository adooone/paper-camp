import type { ReactNode } from 'react';
import styles from './split.module.css';

interface SplitProps {
  listLabel: string;
  detailLabel: string;
  list: ReactNode;
  detail: ReactNode;
  detailOpen: boolean;
}

/** A list and its detail as two pages: the list until a row is opened, then the detail alone. */
export function Split({ listLabel, detailLabel, list, detail, detailOpen }: SplitProps) {
  return detailOpen ? (
    <section className={styles.detail} aria-label={detailLabel}>
      {detail}
    </section>
  ) : (
    <section className={styles.list} aria-label={listLabel}>
      {list}
    </section>
  );
}
