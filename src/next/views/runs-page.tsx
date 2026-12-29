import { useNavigate, useParams } from '@tanstack/react-router';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import type { LogRow, LogRowType } from '@/types/index';
import { useEntryScreen } from '../hooks/use-entry-screen';
import { useProjectName } from '../hooks/use-project-name';
import { useLogScreen } from '../hooks/use-runs-screen';
import { EntryView } from '../runs/entry-view';
import { LogFilters } from '../runs/run-filters';
import { LogListRow } from '../runs/run-row';
import { BackHeader } from '../shell/back-header';
import { formatTime, formatWhen } from '../shell/dates';
import { PageControls } from '../shell/page-controls';
import { emptyTitle, rowDetail, type StatusFilter } from '../shell/run-model';
import { ideaPath, runPath, SCREEN_PATHS, WIDE_QUERY } from '../shell/screens';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';
import { Hand } from '../ui/hand';
import { ListLabel, Rows } from '../ui/list';
import { LoadError } from '../ui/load-error';
import { SideFilter } from '../ui/side-filter';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Split } from '../ui/split';
import { SubIsland } from '../ui/sub-island';
import styles from './runs-page.module.css';

const timedPeriod = (heading: string): boolean => heading === 'Today' || heading === 'Yesterday';

function EntryColumn({
  row,
  wide,
  reload,
  onBack,
}: {
  row: LogRow;
  wide: boolean;
  reload: () => Promise<void>;
  onBack?: () => void;
}) {
  const screen = useEntryScreen(row, reload);
  const navigate = useNavigate();
  return (
    <EntryView
      row={row}
      screen={screen}
      wide={wide}
      onBack={onBack}
      onOpenIdea={(ideaId) => void navigate({ to: ideaPath(ideaId) })}
      onOpenRun={(id) => void navigate({ to: runPath(id) })}
      onDiscuss={(ideaId) => void navigate({ to: SCREEN_PATHS.chat, search: { about: ideaId } })}
    />
  );
}

export const LogPage = () => {
  const screen = useLogScreen();
  const projectName = useProjectName();
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  const { entryId } = useParams({ strict: false }) as { entryId?: string };
  const selected = entryId ? screen.find(entryId) : undefined;
  const open = (row: LogRow) => () => void navigate({ to: runPath(row.id) });
  const toList = () => void navigate({ to: SCREEN_PATHS.log });
  const nothing = screen.shown === 0;
  const filtered = screen.total > 0;
  const runRows = (rows: LogRow[], when: (timestamp: string) => string = formatWhen) => (
    <Rows>
      {rows.map((row) => (
        <LogListRow
          key={row.id}
          row={row}
          when={when(row.timestamp)}
          detail={wide ? rowDetail(row) : undefined}
          selected={row.id === selected?.id}
          onPress={open(row)}
        />
      ))}
    </Rows>
  );

  const list = (
    <div className={styles.listColumn}>
      <BackHeader
        onBack={() => void navigate({ to: SCREEN_PATHS.projects })}
        label={projectName ?? 'Log'}
      />
      {wide ? (
        <PageControls
          tabs={
            <SubIsland
              segments={screen.segments}
              current={screen.filters.status}
              onSelect={(id) => screen.setStatus(id as StatusFilter)}
              bottomSpace={0}
              docked={false}
            />
          }
          actions={
            screen.unread > 0 ? (
              <Button
                label={`Mark ${screen.unread} as read`}
                variant="secondary"
                size="sm"
                onPress={screen.markAllRead}
              />
            ) : null
          }
        />
      ) : (
        <LogFilters
          filters={screen.filters}
          kinds={screen.kinds}
          onStatus={screen.setStatus}
          onKind={screen.setKind}
        />
      )}
      <div className={styles.columns}>
        {wide ? (
          <SideFilter
            title="Kinds"
            label="Filter by kind"
            clearHint="Show every kind"
            options={screen.kinds}
            current={screen.filters.kind}
            onSelect={(kind) => screen.setKind(kind as LogRowType | null)}
            narrow="all"
          />
        ) : null}
        <div className={styles.rows}>
          {screen.partial ? (
            <LoadError
              line="Couldn't check for questions and replies, so some may be missing."
              onRetry={() => void screen.reload()}
            />
          ) : null}
          {nothing && screen.load === 'loading' ? <SkeletonRows /> : null}
          {nothing && screen.load === 'unreachable' ? (
            <LoadError line="Couldn't reach the daemon." onRetry={() => void screen.reload()} />
          ) : null}
          {nothing && screen.load === 'ready' ? (
            <EmptyState
              title={filtered ? emptyTitle(screen.filters) : 'Nothing logged yet'}
              line={
                filtered
                  ? 'The rest of the log is still there.'
                  : 'Runs and the things waiting on you will land here.'
              }
              actionLabel={filtered ? 'Show everything' : 'Start a run'}
              onAction={
                filtered ? screen.clearFilters : () => void navigate({ to: SCREEN_PATHS.ideas })
              }
            />
          ) : null}
          {screen.waiting.length > 0 ? (
            <section className={styles.group} aria-label="Waiting on you">
              <ListLabel>Waiting on you</ListLabel>
              {runRows(screen.waiting)}
            </section>
          ) : null}
          {screen.running.length > 0 ? (
            <section className={styles.group} aria-label="Running now">
              <ListLabel>Running now</ListLabel>
              {runRows(screen.running)}
            </section>
          ) : null}
          {screen.periods.map(({ heading, rows }) => (
            <section key={heading} className={styles.group} aria-label={heading}>
              <ListLabel>{heading}</ListLabel>
              {runRows(rows, timedPeriod(heading) ? formatTime : formatWhen)}
            </section>
          ))}
          {screen.hiddenCount > 0 ? (
            <Button
              label={`Show more (${screen.hiddenCount})`}
              variant="secondary"
              size="sm"
              onPress={screen.showMore}
              className={styles.more}
            />
          ) : null}
        </div>
      </div>
    </div>
  );

  const detail = selected ? (
    <EntryColumn
      key={selected.id}
      row={selected}
      wide={wide}
      reload={screen.reload}
      onBack={wide ? undefined : toList}
    />
  ) : entryId && screen.load === 'loading' ? (
    <SkeletonRows page />
  ) : (
    <EmptyState
      title="Couldn't find this entry"
      line="It is no longer in the log."
      actionLabel="Back to the log"
      onAction={toList}
    />
  );

  return (
    <Split
      listLabel="Log"
      detailLabel="Run"
      list={list}
      detail={detail}
      detailOpen={Boolean(entryId)}
    />
  );
};
