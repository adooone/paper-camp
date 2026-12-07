import { ChatIcon, CheckIcon, CloseIcon, GitBranchIcon, RunIcon } from '@dendelion/folk-ui';
import type { ReactNode } from 'react';
import type { PlanStatus } from '@/types/index';
import type { IdeaQuickActions } from '../hooks/use-idea-quick-actions';
import { ideaStatusMeaning } from '../shell/idea-model';
import { STATUS_LABEL } from '../shell/ideas-model';
import { waitingNote } from '../shell/quick-actions-model';
import { Hand } from '../ui/hand';
import { Stamp } from '../ui/stamp';
import styles from './quick-actions.module.css';

const NO_SUBJECT = '';

interface QuickItemProps {
  icon: ReactNode;
  label: string;
  note?: string;
  busyLabel?: string;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

function QuickItem({ icon, label, note, busyLabel, danger, disabled, onPress }: QuickItemProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={disabled || busyLabel !== undefined}
      className={danger ? `${styles.item} ${styles.danger}` : styles.item}
    >
      <span className={styles.icon} aria-hidden="true">
        {icon}
      </span>
      <span className={styles.itemText}>
        <Hand size="sm" bold color={danger ? 'danger' : 'ink'}>
          {busyLabel ?? label}
        </Hand>
        {note ? (
          <Hand size="xs" color="inkFaint">
            {note}
          </Hand>
        ) : null}
      </span>
    </button>
  );
}

interface QuickActionsPanelProps {
  status: PlanStatus;
  progress: string;
  actionBar: ReactNode;
  quick: IdeaQuickActions;
  moves: PlanStatus[];
  moveBusy: PlanStatus | null;
  locked: boolean;
  onMove: (target: PlanStatus) => void;
  onDiscuss: () => void;
}

export function QuickActionsPanel({
  status,
  progress,
  actionBar,
  quick,
  moves,
  moveBusy,
  locked,
  onMove,
  onDiscuss,
}: QuickActionsPanelProps) {
  const busy = quick.busy !== null || moveBusy !== null || locked;
  const subjectOptions =
    quick.subject && !quick.subjects.includes(quick.subject)
      ? [quick.subject, ...quick.subjects]
      : quick.subjects;
  return (
    <aside className={styles.panel} aria-label="Idea actions">
      <div className={styles.status}>
        <Stamp meaning={ideaStatusMeaning(status)}>{STATUS_LABEL[status]}</Stamp>
        <Hand size="sm" color="inkSoft">
          {progress}
        </Hand>
      </div>
      {actionBar}
      <div className={styles.items}>
        {quick.canBranch ? (
          <QuickItem
            icon={<GitBranchIcon size={16} />}
            label="Create branch"
            note={`On ${quick.branch ?? 'an unknown branch'}, not this idea's`}
            busyLabel={quick.busy === 'branch' ? 'Switching…' : undefined}
            disabled={busy}
            onPress={quick.createBranch}
          />
        ) : null}
        {quick.completion ? (
          <QuickItem
            icon={<CheckIcon size={16} />}
            label="Complete idea"
            note={waitingNote(quick.completionMissing)}
            busyLabel={quick.busy === 'complete' ? 'Completing…' : undefined}
            disabled={busy || quick.completionMissing.length > 0}
            onPress={quick.complete}
          />
        ) : null}
        {moves.map((target) => (
          <QuickItem
            key={target}
            icon={<RunIcon size={16} />}
            label={`Move to ${STATUS_LABEL[target]}`}
            busyLabel={moveBusy === target ? 'Moving…' : undefined}
            disabled={busy}
            onPress={() => onMove(target)}
          />
        ))}
        <QuickItem icon={<ChatIcon size={16} />} label="Discuss in chat" onPress={onDiscuss} />
        {quick.canDrop ? (
          <QuickItem
            icon={<CloseIcon size={16} />}
            label="Mark dropped"
            busyLabel={quick.busy === 'drop' ? 'Dropping…' : undefined}
            danger
            disabled={busy}
            onPress={quick.drop}
          />
        ) : null}
      </div>
      <div className={styles.fields}>
        <label className={styles.field}>
          <Hand size="xs" bold color="inkSoft" className={styles.fieldLabel}>
            Subject
          </Hand>
          <select
            value={quick.subject ?? NO_SUBJECT}
            onChange={(event) => quick.setSubject(event.target.value || null)}
            disabled={quick.busy !== null}
            className={styles.input}
          >
            <option value={NO_SUBJECT}>No subject</option>
            {subjectOptions.map((subject) => (
              <option key={subject} value={subject}>
                {subject}
              </option>
            ))}
          </select>
        </label>
        {quick.showOrder ? (
          <label className={styles.field}>
            <Hand size="xs" bold color="inkSoft" className={styles.fieldLabel}>
              Run order
            </Hand>
            <input
              type="number"
              min={1}
              value={quick.orderText}
              onChange={(event) => quick.setOrderText(event.target.value)}
              onBlur={quick.commitOrder}
              onKeyDown={(event) => {
                if (event.key === 'Enter') quick.commitOrder();
              }}
              disabled={quick.busy !== null}
              className={styles.input}
            />
          </label>
        ) : null}
      </div>
      {quick.note ? (
        <Hand size="xs" color="inkSoft">
          {quick.note}
        </Hand>
      ) : null}
    </aside>
  );
}
