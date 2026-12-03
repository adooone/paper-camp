import type { ReactNode } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import { WIDE_QUERY } from '../shell/screens';
import styles from './split.module.css';

interface SplitProps {
  listLabel: string;
  detailLabel: string;
  list: ReactNode;
  detail: ReactNode;
  detailOpen: boolean;
}

/** A list beside its detail on a wide screen; on the phone, whichever one is open. */
export function Split({ listLabel, detailLabel, list, detail, detailOpen }: SplitProps) {
  const wide = useMediaQuery(WIDE_QUERY);
  return (
    <div className={styles.split}>
      {wide || !detailOpen ? (
        <section className={styles.list} aria-label={listLabel}>
          {list}
        </section>
      ) : null}
      {wide || detailOpen ? (
        <section className={styles.detail} aria-label={detailLabel}>
          {detail}
        </section>
      ) : null}
    </div>
  );
}
