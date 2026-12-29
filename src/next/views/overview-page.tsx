import { useNavigate } from '@tanstack/react-router';
import type { LogRow, WorklistEntry } from '@/types/index';
import { useOverviewScreen } from '../hooks/use-overview-screen';
import { LogListRow } from '../runs/run-row';
import { progressOf, STATUS_LABEL, STATUS_MEANING, statusOf } from '../shell/ideas-model';
import { relativeDay } from '../shell/repo-status';
import { entityPath, runPath, SCREEN_PATHS } from '../shell/screens';
import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { LoadError } from '../ui/load-error';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Stamp } from '../ui/stamp';
import styles from './overview-page.module.css';

interface IdeaRowsProps {
  entries: WorklistEntry[];
  onOpen: (entry: WorklistEntry) => void;
}

const IdeaRows = ({ entries, onOpen }: IdeaRowsProps) =>
  entries.map((entry) => {
    const status = statusOf(entry);
    return (
      <ListRow
        key={entry.id}
        eyebrow={entry.id}
        title={entry.title}
        detail={progressOf(entry) ?? undefined}
        trailing={<Stamp meaning={STATUS_MEANING[status]}>{STATUS_LABEL[status]}</Stamp>}
        accessibilityLabel={`Open ${entry.title}`}
        onPress={() => onOpen(entry)}
      />
    );
  });

const Count = ({ value }: { value: number }) =>
  value > 0 ? (
    <Hand size="sm" bold color="inkSoft">
      {String(value)}
    </Hand>
  ) : null;

export const OverviewPage = () => {
  const screen = useOverviewScreen();
  const navigate = useNavigate();
  const openIdea = (entry: WorklistEntry) => void navigate({ to: entityPath(entry) });
  const openRun = (row: LogRow) => () => void navigate({ to: runPath(row.id) });
  const openScreen = (path: string) => () => void navigate({ to: path });
  const waiting = screen.questions.length + screen.inReview.length + (screen.findings ? 1 : 0);
  const runRows = (rows: LogRow[]) =>
    rows.map((row) => (
      <LogListRow key={row.id} row={row} selected={false} onPress={openRun(row)} />
    ));

  if (screen.load === 'loading') {
    return (
      <div className={styles.page}>
        <SkeletonRows count={5} />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {screen.load === 'unreachable' ? (
        <LoadError
          line="Couldn't reach the daemon, so some of this may be missing."
          onRetry={screen.retry}
        />
      ) : null}

      <div className={styles.columns}>
        <div className={styles.column}>
          {screen.running.length > 0 ? (
            <section className={styles.block} aria-label="Running now">
              <ListLabel>Running now</ListLabel>
              <Rows>{runRows(screen.running)}</Rows>
            </section>
          ) : null}

          <section className={styles.block} aria-label="Waiting on you">
            <ListLabel trailing={<Count value={waiting} />}>Waiting on you</ListLabel>
            {waiting === 0 ? (
              <Rows>
                <ListRow
                  title={
                    <Hand size="sm" color="inkSoft">
                      {screen.load === 'unreachable'
                        ? "Couldn't be checked."
                        : 'Nothing needs you right now.'}
                    </Hand>
                  }
                />
              </Rows>
            ) : (
              <Rows>
                {runRows(screen.questions)}
                <IdeaRows entries={screen.inReview} onOpen={openIdea} />
                {screen.findings ? (
                  <ListRow
                    eyebrow="night"
                    title="Night report"
                    detail={screen.findings}
                    trailing={<Stamp meaning="parked">open</Stamp>}
                    accessibilityLabel="Open the night report"
                    onPress={openScreen(SCREEN_PATHS.night)}
                  />
                ) : null}
              </Rows>
            )}
          </section>

          {screen.inProgress.length > 0 ? (
            <section className={styles.block} aria-label="In progress">
              <ListLabel trailing={<Count value={screen.inProgress.length} />}>
                In progress
              </ListLabel>
              <Rows>
                <IdeaRows entries={screen.inProgress} onOpen={openIdea} />
              </Rows>
            </section>
          ) : null}

          {screen.recentRuns.length > 0 ? (
            <section className={styles.block} aria-label="Recent runs">
              <ListLabel
                trailing={
                  <Button
                    label="All runs"
                    variant="ghost"
                    size="xs"
                    onPress={openScreen(SCREEN_PATHS.log)}
                  />
                }
              >
                Recent runs
              </ListLabel>
              <Rows>{runRows(screen.recentRuns)}</Rows>
            </section>
          ) : null}
        </div>
        <aside className={styles.column} aria-label="Repository and history">
          <section className={styles.block} aria-label="Repository">
            <ListLabel>Repository</ListLabel>
            <Rows>
              <ListRow
                title={screen.repo?.branch ?? 'Git'}
                detail={
                  screen.repo?.line ??
                  (screen.load === 'unreachable' ? "Couldn't be read." : 'Checking…')
                }
                accessibilityLabel="Open git"
                onPress={openScreen(SCREEN_PATHS.git)}
              />
            </Rows>
          </section>

          {screen.finished.length > 0 ? (
            <section className={styles.block} aria-label="Recently finished">
              <ListLabel
                trailing={
                  <Button
                    label="All ideas"
                    variant="ghost"
                    size="xs"
                    onPress={openScreen(SCREEN_PATHS.ideas)}
                  />
                }
              >
                Recently finished
              </ListLabel>
              <Rows>
                {screen.finished.map((entry) => (
                  <ListRow
                    key={entry.id}
                    title={entry.title}
                    trailing={
                      <Hand size="xs" color="inkFaint">
                        {relativeDay(entry.updated ?? entry.created)}
                      </Hand>
                    }
                    accessibilityLabel={`Open ${entry.title}`}
                    onPress={() => openIdea(entry)}
                  />
                ))}
              </Rows>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
};
