import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import { useProjectName } from '../hooks/use-project-name';
import { useQueueScreen } from '../hooks/use-queue-screen';
import { FiguresPanel } from '../queue/figures-panel';
import { BackHeader } from '../shell/back-header';
import { PageControls } from '../shell/page-controls';
import {
  BACKLOG_EMPTY,
  backlogFigures,
  gitLevelCopy,
  itemDetail,
  moveTarget,
  QUEUE_EMPTY,
  QUEUE_TAB_LABEL,
  QUEUE_TABS,
  type QueueTab,
  queueFigures,
  queueTotals,
  readinessStamp,
  settledLine,
  splitRunnable,
  totalsLine,
  unplannedIds,
} from '../shell/queue-model';
import { ideaPath, SCREEN_PATHS, WIDE_QUERY } from '../shell/screens';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { LoadError } from '../ui/load-error';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Stamp } from '../ui/stamp';
import { SubIsland } from '../ui/sub-island';
import { Switch } from '../ui/switch';
import styles from './queue-page.module.css';

const NAV_ISLAND_SPACE = 84;

const isQueueTab = (id: string): id is QueueTab => QUEUE_TABS.some((tab) => tab === id);

export const QueuePage = () => {
  const screen = useQueueScreen();
  const projectName = useProjectName();
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  const [tab, setTab] = useState<QueueTab>('queue');
  const { preview } = screen;
  const { runnable: order, settled } = splitRunnable(preview?.order ?? []);
  const backlog = preview?.backlog ?? [];
  const totals = queueTotals(order, screen.picked);
  const unplanned = unplannedIds(backlog);
  const runLabel = screen.needsSync
    ? screen.syncing
      ? 'Syncing…'
      : 'Sync first'
    : screen.starting
      ? 'Starting…'
      : 'Run queue';

  const run = (
    <Button
      label={runLabel}
      size="sm"
      disabled={
        screen.live ||
        screen.starting ||
        screen.syncing ||
        (!screen.needsSync && totals.count === 0)
      }
      onPress={() => void screen.run()}
    />
  );
  const prioritise = (
    <Button
      label={screen.prioritising ? 'Prioritising…' : 'Prioritise'}
      variant="secondary"
      size="sm"
      disabled={screen.live || screen.prioritising || order.length < 2}
      onPress={() => void screen.prioritise()}
    />
  );

  const ideaLink = (id: string, title: string) => (
    <button
      type="button"
      onClick={() => void navigate({ to: ideaPath(id) })}
      className={styles.link}
    >
      <Hand size="md" bold>
        {title}
      </Hand>
    </button>
  );
  const status = screen.live
    ? 'A queue is running — controls are in the Stack.'
    : wide
      ? null
      : totalsLine(totals);
  const gitStamp =
    preview && (screen.needsSync || preview.git.dirty) ? (
      <Stamp meaning="parked">{gitLevelCopy(preview.git.level)}</Stamp>
    ) : null;

  const segments = (
    <SubIsland
      segments={QUEUE_TABS.map((id) => ({
        id,
        label: QUEUE_TAB_LABEL[id],
        count: id === 'queue' ? order.length : backlog.length,
      }))}
      current={tab}
      onSelect={(id) => isQueueTab(id) && setTab(id)}
      bottomSpace={wide ? 0 : NAV_ISLAND_SPACE}
      docked={!wide}
    />
  );

  return (
    <div className={styles.page}>
      <BackHeader
        onBack={() => void navigate({ to: SCREEN_PATHS.projects })}
        label={projectName ?? 'Run order'}
      />
      <PageControls tabs={wide ? segments : undefined} />
      <div className={styles.content}>
        {screen.load === 'loading' ? <SkeletonRows /> : null}
        {screen.load === 'unreachable' ? (
          <LoadError line="Couldn't load the run order." onRetry={screen.retry} />
        ) : null}
        {preview && tab === 'queue' ? (
          <div className={styles.columns}>
            <div className={styles.main}>
              <PageControls
                actions={
                  <div className={styles.toolbar}>
                    {wide ? prioritise : null}
                    {run}
                    {wide ? null : prioritise}
                  </div>
                }
              />
              {status ? (
                <div className={styles.totals}>
                  <Hand size="sm" color="inkSoft">
                    {status}
                  </Hand>
                  {wide ? null : gitStamp}
                </div>
              ) : null}
              {order.length === 0 ? (
                <EmptyState title={QUEUE_EMPTY.title} line={QUEUE_EMPTY.line} />
              ) : (
                <div className={styles.group}>
                  <ListLabel
                    trailing={
                      <Hand size="xs" color="inkSoft">
                        {`${preview.readyCount} of ${order.length} ready`}
                      </Hand>
                    }
                  >
                    Run order
                  </ListLabel>
                  <Rows>
                    {order.map((item, index) => {
                      const stamp = readinessStamp(item);
                      return (
                        <ListRow
                          key={item.id}
                          eyebrow={`${index + 1} · ${item.id}`}
                          title={ideaLink(item.id, item.title)}
                          detail={
                            item.readiness.ready ? (
                              itemDetail(item)
                            ) : (
                              <span className={styles.meta}>
                                <Hand size="sm" color="inkSoft">
                                  {itemDetail(item)}
                                </Hand>
                                <Stamp meaning={stamp.meaning}>{stamp.label}</Stamp>
                              </span>
                            )
                          }
                          trailing={
                            <span className={styles.controls}>
                              <Button
                                label="↑"
                                variant="ghost"
                                size="sm"
                                accessibilityLabel={`Move ${item.id} up`}
                                disabled={
                                  screen.live || moveTarget(preview.order, item.id, -1) === null
                                }
                                onPress={() => void screen.move(item.id, -1)}
                              />
                              <Button
                                label="↓"
                                variant="ghost"
                                size="sm"
                                accessibilityLabel={`Move ${item.id} down`}
                                disabled={
                                  screen.live || moveTarget(preview.order, item.id, 1) === null
                                }
                                onPress={() => void screen.move(item.id, 1)}
                              />
                              <Switch
                                value={screen.picked.has(item.id)}
                                label={`Run ${item.id}`}
                                disabled={screen.live || !item.readiness.ready}
                                onChange={() => screen.toggle(item.id)}
                              />
                            </span>
                          }
                        />
                      );
                    })}
                  </Rows>
                </div>
              )}
              {settled.length > 0 ? (
                <Hand size="xs" color="inkFaint">
                  {settledLine(settled)}
                </Hand>
              ) : null}
            </div>
            {wide && order.length > 0 ? (
              <FiguresPanel title="This run" figures={queueFigures(totals)}>
                {gitStamp}
              </FiguresPanel>
            ) : null}
          </div>
        ) : null}
        {preview && tab === 'backlog' ? (
          <div className={styles.columns}>
            <div className={styles.main}>
              {unplanned.length > 0 ? (
                <PageControls
                  actions={
                    <div className={styles.toolbar}>
                      <Button
                        label={`Draft ${unplanned.length} ${unplanned.length === 1 ? 'idea' : 'ideas'}`}
                        size="sm"
                        disabled={screen.busy}
                        onPress={() => void screen.draftUnplanned()}
                      />
                    </div>
                  }
                />
              ) : null}
              {backlog.length === 0 ? (
                <EmptyState title={BACKLOG_EMPTY.title} line={BACKLOG_EMPTY.line} />
              ) : (
                <div className={styles.group}>
                  <ListLabel>Not in the queue yet</ListLabel>
                  <Rows>
                    {backlog.map((item) => (
                      <ListRow
                        key={item.id}
                        eyebrow={item.id}
                        title={ideaLink(item.id, item.title)}
                        trailing={
                          item.hasPhases ? (
                            <Button
                              label="Mark planned"
                              variant="secondary"
                              size="xs"
                              disabled={screen.busy}
                              onPress={() => void screen.markPlanned(item.id)}
                            />
                          ) : (
                            <Stamp meaning="idle">needs a plan</Stamp>
                          )
                        }
                      />
                    ))}
                  </Rows>
                </div>
              )}
            </div>
            {wide && backlog.length > 0 ? (
              <FiguresPanel title="Before they can run" figures={backlogFigures(backlog)} />
            ) : null}
          </div>
        ) : null}
      </div>
      {wide ? null : segments}
    </div>
  );
};
