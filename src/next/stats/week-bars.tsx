import type { WeekBar } from '../shell/stats-model';
import { Hand } from '../ui/hand';
import styles from './stats.module.css';

/** One bar a week, with its numbers written out beside it. */
export function WeekBars({ weeks }: { weeks: WeekBar[] }) {
  return (
    <ul className={styles.weeks}>
      {weeks.map((week) => (
        <li key={week.key} className={styles.week}>
          <Hand size="xs" color="inkSoft">
            {week.label}
          </Hand>
          <span className={styles.track} aria-hidden="true">
            {week.runs > 0 ? (
              <span className={styles.bar} style={{ width: `${week.share * 100}%` }} />
            ) : null}
          </span>
          <Hand size="sm" bold={week.runs > 0} color={week.runs > 0 ? 'ink' : 'inkFaint'}>
            {week.runs === 0 ? 'no runs' : `${week.runs} ${week.runs === 1 ? 'run' : 'runs'}`}
          </Hand>
          <span className={styles.weekDetail}>
            {week.failed > 0 ? (
              <Hand size="xs" color="danger">
                {week.failed} failed
              </Hand>
            ) : null}
            {week.detail ? (
              <Hand size="xs" color="inkSoft">
                {week.detail}
              </Hand>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
