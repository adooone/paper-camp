import { isRunOutputExpired } from '@/core/run-rows';
import type { AgentTaskState, LogRow } from '@/types/index';
import { AgentText } from '../chat/agent-text';
import type { EntryScreenState } from '../hooks/use-entry-screen';
import { FiguresPanel } from '../queue/figures-panel';
import { BackHeader } from '../shell/back-header';
import { formatDate } from '../shell/dates';
import {
  entryFigures,
  entryMetrics,
  kindLabel,
  outcomeLabel,
  outcomeMeaning,
  parkedFor,
} from '../shell/run-model';
import { Button } from '../ui/button';
import { DetailTitle } from '../ui/detail-title';
import { Hand } from '../ui/hand';
import { KraftCard } from '../ui/kraft-card';
import { Stamp } from '../ui/stamp';
import { OutputBoard } from './output-board';
import styles from './runs.module.css';

interface EntryViewProps {
  row: LogRow;
  screen: EntryScreenState;
  wide?: boolean;
  onBack?: () => void;
  onOpenIdea: (ideaId: string) => void;
  onOpenRun: (entryId: string) => void;
  onDiscuss: (ideaId: string) => void;
}

function LiveExtras({ task }: { task: AgentTaskState }) {
  return (
    <div className={styles.live}>
      <Hand size="base" bold>
        Live task
      </Hand>
      <div className={styles.liveLine}>
        <Hand size="sm" color="inkSoft">
          {task.taskKind} · {task.agentId}
        </Hand>
        {task.phaseIndex == null ? null : (
          <Hand size="sm" color="inkSoft">
            phase {task.phaseIndex + 1}
          </Hand>
        )}
        {task.errorKind ? <Stamp meaning="parked">{task.errorKind}</Stamp> : null}
      </div>
    </div>
  );
}

function OpenIdea({ ideaId, onOpen }: { ideaId?: string; onOpen: (id: string) => void }) {
  return ideaId ? (
    <Button
      label={`Open ${ideaId}`}
      variant="secondary"
      size="sm"
      className={styles.openIdea}
      onPress={() => onOpen(ideaId)}
    />
  ) : null;
}

function Details({
  row,
  wide,
  onOpenIdea,
}: {
  row: LogRow;
  wide?: boolean;
  onOpenIdea: (id: string) => void;
}) {
  const { source } = row;
  if (source.kind === 'running') {
    return (
      <KraftCard>
        <div className={styles.details}>
          <div className={styles.detailsTop}>
            <DetailTitle size="lg">{source.task.planTitle}</DetailTitle>
            <Stamp meaning={outcomeMeaning[row.outcome]}>{source.task.status}</Stamp>
          </div>
          <LiveExtras task={source.task} />
          <OpenIdea ideaId={row.entityId} onOpen={onOpenIdea} />
        </div>
      </KraftCard>
    );
  }
  if (source.kind === 'task') {
    const { entry } = source;
    return (
      <KraftCard>
        <div className={styles.details}>
          <div className={styles.detailsTop}>
            <DetailTitle size="lg">{entry.planTitle}</DetailTitle>
            <Stamp meaning={outcomeMeaning[row.outcome]}>{outcomeLabel[row.outcome]}</Stamp>
          </div>
          {wide ? null : (
            <Hand size="sm" color="inkSoft">
              {kindLabel(entry.taskKind)} · {entry.agentId}
            </Hand>
          )}
          {entry.reason ? (
            <Hand size="base" color={row.outcome === 'done' ? 'inkSoft' : 'danger'}>
              {entry.reason}
            </Hand>
          ) : null}
          {wide ? null : (
            <div className={styles.metrics}>
              {entryMetrics(entry).map((metric) => (
                <div key={metric.label} className={styles.metric}>
                  <Hand size="xs" color="inkFaint">
                    {metric.label}
                  </Hand>
                  <Hand size="sm">{metric.value}</Hand>
                </div>
              ))}
            </div>
          )}
          <OpenIdea ideaId={entry.planId} onOpen={onOpenIdea} />
        </div>
      </KraftCard>
    );
  }
  if (source.kind === 'reply') {
    const { notification } = source;
    return (
      <KraftCard>
        <div className={styles.details}>
          <DetailTitle size="lg">{notification.entityTitle}</DetailTitle>
          {wide ? null : (
            <Hand size="sm" color="inkSoft">
              {notification.kind} · {formatDate(notification.date)}
            </Hand>
          )}
          <AgentText text={notification.text} onOpenIdea={onOpenIdea} />
          <OpenIdea ideaId={row.entityId} onOpen={onOpenIdea} />
        </div>
      </KraftCard>
    );
  }
  if (source.kind === 'question') {
    const { question } = source;
    return (
      <KraftCard>
        <div className={styles.details}>
          <div className={styles.detailsTop}>
            <DetailTitle size="lg">{question.entityTitle}</DetailTitle>
            <Stamp meaning="parked">question</Stamp>
          </div>
          {wide ? null : (
            <Hand size="sm" color="inkSoft">
              parked for {parkedFor(question.ageDays)}
            </Hand>
          )}
          <AgentText text={question.text} onOpenIdea={onOpenIdea} />
          <OpenIdea ideaId={row.entityId} onOpen={onOpenIdea} />
        </div>
      </KraftCard>
    );
  }
  return null;
}

export function EntryView({
  row,
  screen,
  wide,
  onBack,
  onOpenIdea,
  onOpenRun,
  onDiscuss,
}: EntryViewProps) {
  const { live, laterRun, discussId, busy } = screen;
  const parked = live?.errorKind === 'question';
  const finished = row.source.kind === 'task' ? row.source.entry : null;
  return (
    <article className={styles.entry}>
      {onBack ? (
        <BackHeader
          onBack={onBack}
          trailing={<Stamp meaning={outcomeMeaning[row.outcome]}>{row.source.kind}</Stamp>}
        />
      ) : null}
      <div className={styles.columns}>
        <div className={styles.main}>
          <Details row={row} wide={wide} onOpenIdea={onOpenIdea} />
          {laterRun ? (
            <Button
              label="Open the run in progress"
              variant="secondary"
              size="sm"
              className={styles.openIdea}
              onPress={() => onOpenRun(`running:${laterRun.id}`)}
            />
          ) : null}
          {live ? <OutputBoard key={live.id} taskId={live.id} live /> : null}
          {finished ? (
            <OutputBoard
              key={finished.id}
              taskId={finished.id}
              live={false}
              expired={isRunOutputExpired(finished)}
            />
          ) : null}
          {parked ? (
            <KraftCard>
              <Hand size="base" bold>
                Agent is parked on a question
              </Hand>
              <Hand size="sm" color="inkSoft">
                Use Discuss in chat below to answer it.
              </Hand>
            </KraftCard>
          ) : null}
          {screen.error ? (
            <Hand size="sm" color="danger">
              {screen.error}
            </Hand>
          ) : null}
          {discussId || live ? (
            <div className={styles.actionBar}>
              {discussId ? (
                <Button label="Discuss in chat" onPress={() => onDiscuss(discussId)} />
              ) : null}
              {live ? (
                <Button
                  label={busy === 'stop' ? 'Stopping…' : 'Stop'}
                  variant="secondary"
                  onPress={screen.stop}
                  disabled={busy !== null}
                />
              ) : null}
            </div>
          ) : null}
        </div>
        {wide ? <FiguresPanel title="Details" figures={entryFigures(row)} /> : null}
      </div>
    </article>
  );
}
