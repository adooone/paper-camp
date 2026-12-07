import { branchEntityId } from '@/app/utils/branch-entity-id';
import type { EntityDetailEntry, PlanStatus } from '@/types/index';
import { ALLOWED_TRANSITIONS } from './idea-model';

const ACTIVE: readonly PlanStatus[] = ['planned', 'in-progress', 'review'];

const phasesFinished = (idea: EntityDetailEntry): boolean =>
  idea.phases.length > 0 &&
  idea.phases.every((phase) => phase.done) &&
  (idea.fixes ?? []).every((fix) => fix.done);

export const canBranch = (
  idea: EntityDetailEntry,
  status: PlanStatus,
  branch: string | null,
): boolean =>
  idea.kind !== 'board' && ACTIVE.includes(status) && branchEntityId(branch) !== idea.id;

export type CompletionRoute = 'pr' | 'direct';

/** A review idea with a PR merges through it; one that never opened a PR completes on main. */
export const completionRoute = (
  idea: EntityDetailEntry,
  status: PlanStatus,
): CompletionRoute | null => {
  if (status !== 'review') return null;
  if (idea.pr) return 'pr';
  return idea.kind === 'board' || phasesFinished(idea) ? 'direct' : null;
};

export const prCompletionMissing = (
  idea: EntityDetailEntry,
  ciGreen: boolean | null | undefined,
  changedFiles: number,
): string[] => {
  const missing: string[] = [];
  if (changedFiles > 0) missing.push('commit or stash the changes');
  if (!phasesFinished(idea)) missing.push('finish the phases');
  if (idea.pr?.reviewDecision === 'changes-requested') {
    missing.push('address the requested changes');
  }
  if (ciGreen !== true) missing.push('wait for CI');
  return missing;
};

export const moveTargets = (status: PlanStatus): PlanStatus[] =>
  ALLOWED_TRANSITIONS[status].filter((target) => target !== 'done' && target !== 'dropped');

export const canDrop = (status: PlanStatus): boolean =>
  ALLOWED_TRANSITIONS[status].includes('dropped');

export const hasRunOrder = (status: PlanStatus): boolean => ACTIVE.includes(status);

export const parseOrder = (text: string): number | null => {
  const trimmed = text.trim();
  const value = Number(trimmed);
  return trimmed !== '' && Number.isInteger(value) && value >= 1 ? value : null;
};

export const waitingNote = (missing: readonly string[]): string | undefined =>
  missing.length > 0 ? `Waiting on ${missing.join(', ')}` : undefined;
