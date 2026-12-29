import type { ReactNode } from 'react';
import { DetailTitle } from '../ui/detail-title';
import { Hand } from '../ui/hand';
import { Paper } from '../ui/paper';
import styles from './docs.module.css';

interface DocSheetProps {
  title: string;
  note?: string;
  children: ReactNode;
}

export function DocSheet({ title, note, children }: DocSheetProps) {
  return (
    <Paper className={styles.sheet}>
      <article className={styles.sheetBody} aria-label={title}>
        <div className={styles.sheetHead}>
          <DetailTitle>{title}</DetailTitle>
          {note ? (
            <Hand size="xs" color="inkFaint">
              {note}
            </Hand>
          ) : null}
        </div>
        {children}
      </article>
    </Paper>
  );
}
