import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from './button';
import { chalkSurface } from './chalk-surface';
import { Hand } from './hand';
import styles from './line-board.module.css';

interface LineBoardProps {
  lines: string[] | null;
  failed: boolean;
  live: boolean;
  label: string;
  empty: string;
  onRetry: () => void;
}

const FOLLOW_SLACK_PX = 48;

const COPIED_MS = 1500;

const countLine = (count: number): string => `${count} ${count === 1 ? 'line' : 'lines'}`;

export function LineBoard({ lines, failed, live, label, empty, onRetry }: LineBoardProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [following, setFollowing] = useState(live);
  const [copyLabel, setCopyLabel] = useState('Copy');
  const count = lines?.length ?? 0;
  const keyed = useMemo(
    () => (lines ?? []).map((line, index) => ({ line, key: `${index}-${line.length}` })),
    [lines],
  );

  useEffect(() => {
    const element = scroller.current;
    if (following && element && count > 0) element.scrollTop = element.scrollHeight;
  }, [following, count]);

  useEffect(() => {
    if (copyLabel === 'Copy') return;
    const timer = setTimeout(() => setCopyLabel('Copy'), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copyLabel]);

  const onScroll = () => {
    const element = scroller.current;
    if (!element || !following) return;
    const left = element.scrollHeight - element.scrollTop - element.clientHeight;
    if (left > FOLLOW_SLACK_PX) setFollowing(false);
  };

  const copy = () =>
    navigator.clipboard.writeText((lines ?? []).join('\n')).then(
      () => setCopyLabel('Copied'),
      () => setCopyLabel("Couldn't copy"),
    );

  return (
    <section className={`${styles.board} ${chalkSurface}`} aria-label={label}>
      <header className={styles.head}>
        <Hand size="xs" bold color="inkFaint">
          {live ? `${label} · live` : label}
        </Hand>
        <span className={styles.tools}>
          <Hand size="xs" font="mono" color="inkFaint">
            {lines ? countLine(count) : ''}
          </Hand>
          {live ? (
            <Button
              label={following ? 'Following' : 'Follow'}
              variant={following ? 'secondary' : 'ghost'}
              size="xs"
              disabled={count === 0}
              onPress={() => setFollowing((value) => !value)}
            />
          ) : null}
          <Button
            label={copyLabel}
            variant="ghost"
            size="xs"
            disabled={count === 0}
            onPress={() => void copy()}
          />
        </span>
      </header>
      <div
        ref={scroller}
        onScroll={onScroll}
        aria-live={live ? 'polite' : undefined}
        className={styles.lines}
      >
        {lines === null ? (
          <Hand size="sm" color="inkFaint">
            Loading…
          </Hand>
        ) : null}
        {lines !== null && count === 0 ? (
          <Hand size="sm" color="inkFaint">
            {failed ? "Couldn't load the output." : empty}
          </Hand>
        ) : null}
        {failed && !live ? (
          <Button label="Try again" variant="secondary" size="xs" onPress={onRetry} />
        ) : null}
        {keyed.map(({ line, key }) => (
          <span key={key} className={styles.line}>
            {line}
          </span>
        ))}
      </div>
    </section>
  );
}
