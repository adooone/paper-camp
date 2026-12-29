import { memo } from 'react';
import type { DiffHunk, DiffLineType } from '@/app/utils/parse-diff';
import { diffHunks, hunkLabel } from '../shell/diff-model';
import styles from './diff.module.css';

const SIGN: Record<DiffLineType, string> = { add: '+', remove: '−', context: ' ' };

const keyed = (hunks: DiffHunk[]) =>
  hunks.map((hunk, index) => ({
    key: `${index}-${hunk.header}`,
    label: hunkLabel(hunk.header),
    lines: hunk.lines.map((line) => ({
      ...line,
      key: `${line.oldLine ?? ''}:${line.newLine ?? ''}`,
    })),
  }));

interface DiffLinesProps {
  patch: string;
  raw: boolean;
}

/** One element a line: a working tree can hold thousands of them. */
export const DiffLines = memo(function DiffLines({ patch, raw }: DiffLinesProps) {
  const { hunks, truncated } = diffHunks(patch, raw);
  return (
    <>
      <div className={styles.lines}>
        {keyed(hunks).map(({ key, label, lines }) => (
          <div key={key} className={styles.hunk}>
            {label ? <div className={styles.hunkHead}>{label}</div> : null}
            {lines.map((line) => (
              <div
                key={line.key}
                data-line={line.newLine ?? line.oldLine}
                className={`${styles.line} ${styles[line.type]}`}
              >
                {`${SIGN[line.type]} ${line.text}`}
              </div>
            ))}
          </div>
        ))}
      </div>
      {truncated ? (
        <span className={styles.empty}>Only the first part of this file is shown.</span>
      ) : null}
    </>
  );
});
