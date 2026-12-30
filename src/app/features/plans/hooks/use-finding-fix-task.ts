import { useToast } from '@dendelion/folk-ui';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '@/app/stores/app-store';
import { nightFindingKey, nightFindingTitle, sortedFindings } from '@/core/night-findings';
import type { AgentTaskState, NightSuggestionEntry, TaskLogEntry } from '@/types/index';

const ACTIVE_STATUSES = new Set(['starting', 'running', 'stopping']);

export function findingIssueId(finding: NightSuggestionEntry): string {
  return `night-finding:${nightFindingKey(finding)}`;
}

export function findingsIssueId(findings: NightSuggestionEntry[]): string {
  if (findings.length === 1) return findingIssueId(findings[0]);
  const [{ chunk, date }] = findings;
  return `night-chunk:${date}-${chunk}`;
}

export function findingFixReason(finding: NightSuggestionEntry): string {
  const location = finding.line ? `${finding.file}:${finding.line}` : finding.file;
  return `${finding.message}\n\nFound by the night shift's \`${finding.check}\` check in \`${finding.chunk}\`, at ${location} (commit ${finding.commit.slice(0, 7)}, severity: ${finding.severity}).`;
}

function findingsFixReason(findings: NightSuggestionEntry[]): string {
  return sortedFindings(findings).map(findingFixReason).join('\n\n');
}

function findingsFixTitle(findings: NightSuggestionEntry[]): string {
  if (findings.length === 1) return nightFindingTitle(findings[0]);
  const [{ chunk }] = findings;
  return `${chunk}: ${findings.length} findings`;
}

type Toast = ReturnType<typeof useToast>['toast'];

export function isUnhandledDone(
  outcome: TaskLogEntry | undefined,
  handledId: string | null,
): outcome is TaskLogEntry {
  return outcome?.outcome === 'done' && outcome.id !== handledId;
}

/** A chunk's id outlives its findings, so a later night's can join it after the run. */
export function findingsCoveredBy(
  findings: NightSuggestionEntry[],
  run: Pick<TaskLogEntry, 'startedAt'>,
): NightSuggestionEntry[] {
  return findings.filter((finding) => finding.date <= run.startedAt.slice(0, 10));
}

/** A failure is reported, not retried — the row keeps its own Dismiss. */
export async function dismissFixedFindings(
  findings: NightSuggestionEntry[],
  deps: {
    dismiss: (finding: NightSuggestionEntry) => Promise<void>;
    toast: Toast;
    goHome: () => void;
  },
): Promise<void> {
  const errors: Error[] = [];
  for (const finding of findings) {
    try {
      await deps.dismiss(finding);
    } catch (err) {
      errors.push(err as Error);
    }
  }
  if (errors.length > 0) {
    deps.toast({
      title:
        errors.length === 1
          ? 'Fixed, but a finding could not be dismissed'
          : `Fixed, but ${errors.length} findings could not be dismissed`,
      description: errors[0].message,
      variant: 'error',
    });
    return;
  }
  if (findings.length === 1) deps.goHome();
}

/** Drives "Fix it here" and "Fix all" alike — launches the same `issue-fix` shape
 * the checks group uses, over one finding or a whole chunk's, then watches for that
 * task's own outcome so the caller can show it. A `done` outcome removes every finding
 * in the list the way `promoteNightFinding` removes one on the idea path (IDEA-271). */
export const useFindingFixTask = (findings: NightSuggestionEntry[], { stay = false } = {}) => {
  const issueId = findingsIssueId(findings);
  const agentStatus = useAppStore((s) => s.agentStatus);
  const taskLog = useAppStore((s) => s.taskLog);
  const loadTaskLog = useAppStore((s) => s.loadTaskLog);
  const launchIssueFix = useAppStore((s) => s.launchIssueFix);
  const dismissNightFinding = useAppStore((s) => s.dismissNightFinding);
  const navigate = useNavigate();
  const { toast } = useToast();
  const [launching, setLaunching] = useState(false);
  const handledEntryId = useRef<string | null>(null);

  useEffect(() => {
    loadTaskLog();
  }, [loadTaskLog]);

  const activeTask: AgentTaskState | undefined = agentStatus.find(
    (task) =>
      task.taskKind === 'issue-fix' && task.issueId === issueId && ACTIVE_STATUSES.has(task.status),
  );

  const outcome: TaskLogEntry | undefined = taskLog
    .filter((entry) => entry.issueId === issueId && Boolean(entry.endedAt))
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0];

  useEffect(() => {
    if (!isUnhandledDone(outcome, handledEntryId.current)) return;
    handledEntryId.current = outcome.id;
    dismissFixedFindings(findingsCoveredBy(findings, outcome), {
      dismiss: dismissNightFinding,
      toast,
      goHome: () => {
        if (findings.length === 1 && !stay) navigate({ to: '/' });
      },
    });
  }, [outcome, dismissNightFinding, findings, navigate, toast, stay]);

  const launchFix = async () => {
    setLaunching(true);
    try {
      await launchIssueFix(
        issueId,
        findingsFixTitle(findings),
        findingsFixReason(findings),
        undefined,
      );
    } finally {
      setLaunching(false);
    }
  };

  return { activeTask, outcome, launching, launchFix };
};
