import type { ReactNode } from 'react';
import { Hand } from '../ui/hand';
import { ListLabel } from '../ui/list';
import styles from './figures-panel.module.css';

export interface Figure {
  label: string;
  value: string;
}

interface FiguresPanelProps {
  title: string;
  figures: Figure[];
  children?: ReactNode;
}

export function FiguresPanel({ title, figures, children }: FiguresPanelProps) {
  return (
    <section className={styles.root} aria-label={title}>
      <ListLabel>{title}</ListLabel>
      <div className={styles.card}>
        <dl className={styles.figures}>
          {figures.map(({ label, value }) => (
            <div key={label} className={styles.figure}>
              <Hand as="dt" size="sm" color="inkSoft">
                {label}
              </Hand>
              <Hand as="dd" size="sm" bold className={styles.value}>
                {value}
              </Hand>
            </div>
          ))}
        </dl>
        {children}
      </div>
    </section>
  );
}
