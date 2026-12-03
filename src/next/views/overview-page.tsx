import { useNavigate } from '@tanstack/react-router';
import type { LogRow, WorklistEntry } from '@/types/index';
import { useOverviewScreen } from '../hooks/use-overview-screen';
import { LogListRow } from '../runs/run-row';
import { commitEyebrow } from '../shell/git-model';
import { progressOf, STATUS_LABEL, STATUS_MEANING, statusOf } from '../shell/ideas-model';
import { relativeDay, repoProgress } from '../shell/repo-status';
import { entityPath, runPath, SCREEN_PATHS } from '../shell/screens';
import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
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
        <SkeletonRows />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {screen.load === 'unreachable' ? (
        <div className={styles.note}>
          <Hand size="sm" color="inkSoft">
            Couldn't reach the daemon, so some of this may be missing.
          </Hand>
          <Button label="Try again" variant="secondary" size="sm" onPress={screen.retry} />
        </div>
      ) : null}

      {screen.running.length > 0 ? (
        <section className={styles.block} aria-label="Running now">
          <ListLabel>Running now</ListLabel>
          <Rows>{runRows(screen.running)}</Rows>
        </section>
      ) : null}

      <section className={styles.block} aria-label="Waiting on you">
        <ListLabel>Waiting on you</ListLabel>
        {waiting === 0 ? (
          <Hand size="sm" color="inkSoft" className={styles.quiet}>
            Nothing needs you right now.
          </Hand>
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

      <div className={styles.columns}>
        <div className={styles.column}>
          {screen.inProgress.length > 0 ? (
            <section className={styles.block} aria-label="In progress">
              <ListLabel>In progress</ListLabel>
              <Rows>
                <IdeaRows entries={screen.inProgress} onOpen={openIdea} />
              </Rows>
            </section>
          ) : null}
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
            {screen.recent.length === 0 ? (
              <Hand size="sm" color="inkSoft" className={styles.quiet}>
                No runs yet.
              </Hand>
            ) : (
              <Rows>{runRows(screen.recent)}</Rows>
            )}
          </section>
        </div>
        <section className={styles.block} aria-label="Repository">
          <ListLabel
            trailing={
              <Button
                label="Open git"
                variant="ghost"
                size="xs"
                onPress={openScreen(SCREEN_PATHS.git)}
              />
            }
          >
            {screen.git ? repoProgress(screen.git) : 'Repository'}
          </ListLabel>
          {screen.commits.length === 0 ? (
            <Hand size="sm" color="inkSoft" className={styles.quiet}>
              No commits read yet.
            </Hand>
          ) : (
            <Rows>
              {screen.commits.map((commit) => (
                <ListRow
                  key={commit.hash}
                  eyebrow={commitEyebrow([commit.prefix, commit.ideaId, relativeDay(commit.date)])}
                  title={commit.subject}
                  trailing={commit.pushed ? undefined : <Stamp meaning="parked">local</Stamp>}
                />
              ))}
            </Rows>
          )}
        </section>
      </div>
    </div>
  );
};
