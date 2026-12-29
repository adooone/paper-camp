import type {
  BranchHygieneStatus,
  GitLogCommit,
  GitStashEntry,
  GitStatusEntry,
} from '@/types/index';
import type { Figure } from '../queue/figures-panel';
import type { StampMeaning } from '../ui/stamp';

export interface GitSync {
  ahead: number;
  behind: number;
  diverged: boolean;
}

export type GitAction = 'pull' | 'push' | 'sync' | 'fix-divergence';

export interface GitOutcome {
  ok: boolean;
  message: string;
  conflictedFiles?: string[];
  conflictPrompt?: string;
}

interface LabelledStamp {
  label: string;
  meaning: StampMeaning;
}

const HYGIENE: Record<string, LabelledStamp> = {
  fine: { label: 'clean', meaning: 'done' },
  'clean-on-main': { label: 'clean', meaning: 'done' },
  dirty: { label: 'dirty', meaning: 'parked' },
  'stale-merged': { label: 'stale', meaning: 'failed' },
};

export function hygieneStamp(hygiene: BranchHygieneStatus): LabelledStamp {
  return HYGIENE[hygiene] ?? { label: hygiene.replace(/-/g, ' '), meaning: 'idle' };
}

export function describeSync({ ahead, behind }: GitSync): string {
  const parts = [
    ahead > 0 ? `${ahead} to push` : null,
    behind > 0 ? `${behind} to pull` : null,
  ].filter(Boolean);
  return parts.length === 0 ? 'Up to date with the remote' : parts.join(' · ');
}

export function syncStamp({ ahead, behind, diverged }: GitSync): LabelledStamp {
  if (diverged) return { label: 'diverged', meaning: 'failed' };
  if (ahead === 0 && behind === 0) return { label: 'synced', meaning: 'done' };
  const label = [ahead > 0 ? `↑${ahead}` : null, behind > 0 ? `↓${behind}` : null]
    .filter(Boolean)
    .join(' ');
  return { label, meaning: 'parked' };
}

export function describeDivergence({ ahead }: GitSync, changed: number): string {
  const commits = ahead === 1 ? 'your commit' : `your ${ahead} commits`;
  const rebase = `Fix divergence replays ${commits} on top of the remote; Push appears once that is done.`;
  const refused = 'The remote has moved on, so a push would be refused.';
  return changed > 0
    ? `${refused} The rebase needs a clean tree: commit the changes first, then ${rebase}`
    : `${refused} ${rebase}`;
}

export function describeEntryStatus(entry: GitStatusEntry): LabelledStamp {
  const code = entry.status;
  if (code === '??') return { label: 'new', meaning: 'parked' };
  if (code.includes('U') || code === 'AA' || code === 'DD') {
    return { label: 'conflict', meaning: 'failed' };
  }
  const index = code[0] ?? ' ';
  const tree = code[1] ?? ' ';
  const flag = index !== ' ' ? index : tree;
  if (flag === 'A') return { label: 'added', meaning: 'done' };
  if (flag === 'D') return { label: 'deleted', meaning: 'failed' };
  if (flag === 'R') return { label: 'renamed', meaning: 'running' };
  if (flag === 'C') return { label: 'copied', meaning: 'running' };
  return entry.staged
    ? { label: 'staged', meaning: 'done' }
    : { label: 'modified', meaning: 'running' };
}

const isConflict = ({ status }: GitStatusEntry): boolean =>
  status.includes('U') || status === 'AA' || status === 'DD';

/** Conflicts first: they block every other action. */
export const conflictsFirst = (entries: GitStatusEntry[]): GitStatusEntry[] => [
  ...entries.filter(isConflict),
  ...entries.filter((entry) => !isConflict(entry)),
];

export function splitPath(path: string): { name: string; folder: string } {
  const at = path.replace(/\/$/, '').lastIndexOf('/');
  return { name: path.slice(at + 1), folder: at === -1 ? '' : path.slice(0, at) };
}

export function branchFigures(repo: GitSync & { branch: string; hygiene: string }): Figure[] {
  const figures: Figure[] = [
    { label: 'Branch', value: repo.branch || '(detached)' },
    { label: 'Remote', value: repo.diverged ? 'Diverged' : describeSync(repo) },
  ];
  // "clean" and "dirty" only repeat the list of changes.
  if (!['fine', 'clean-on-main', 'dirty'].includes(repo.hygiene)) {
    figures.push({
      label: 'State',
      value: hygieneStamp(repo.hygiene as BranchHygieneStatus).label,
    });
  }
  return figures;
}

export const stashTitle = ({ own, message }: Pick<GitStashEntry, 'own' | 'message'>): string =>
  own ? 'Set aside by Paper Camp' : message;

export const stashAge = (days: number): string =>
  days <= 0 ? 'today' : days === 1 ? '1 day old' : `${days} days old`;

/** Sync moves uncommitted work or changes the branch, so only then does it ask first. */
export const syncNeedsAsking = (branch: string, changed: number): boolean =>
  changed > 0 || branch !== 'main';

export function syncWarning(branch: string, changed: number): string {
  const steps = [
    branch === 'main' ? null : `This leaves ${branch || 'the detached commit'} for main.`,
    changed > 0
      ? `Your ${changed === 1 ? 'uncommitted change is' : `${changed} uncommitted changes are`} set aside while main updates, then put back. Changes in papercamp/ are committed first.`
      : null,
    changed > 0 ? 'If they clash with main, they stay in a stash.' : null,
  ];
  return steps.filter(Boolean).join(' ');
}

export const commitFacts = ({ prefix, ideaId }: Pick<GitLogCommit, 'prefix' | 'ideaId'>): string =>
  commitEyebrow([prefix, ideaId]);

export const ACTION_DONE: Record<GitAction, string> = {
  pull: 'Pulled.',
  push: 'Pushed.',
  sync: 'Synced to main.',
  'fix-divergence': 'Rebased onto the remote.',
};

export const ACTION_BUSY: Record<GitAction, string> = {
  pull: 'Pulling…',
  push: 'Pushing…',
  sync: 'Syncing…',
  'fix-divergence': 'Rebasing…',
};

export const ACTION_IDLE: Record<GitAction, string> = {
  pull: 'Pull',
  push: 'Push',
  sync: 'Sync to main',
  'fix-divergence': 'Fix divergence',
};

export const CONFLICT_MESSAGE =
  'The rebase stopped on a conflict. Hand it to an agent, or resolve it on the machine.';

export function commitEyebrow(parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(' · ');
}
