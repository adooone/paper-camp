import type { StatusBarState } from '@/app/hooks/use-status-bar';
import { DESK_SETUP_PATH, SCREEN_PATHS } from './screens';

export interface StatusItem {
  id: 'branch' | 'changes' | 'failing' | 'setup' | 'signin' | 'chat';
  label: string;
  tone: 'plain' | 'warn' | 'fail';
  path: string;
}

export function repoItems(
  facts: Pick<StatusBarState, 'gitBranch' | 'gitAhead' | 'changedFileCount'>,
): StatusItem[] {
  const items: StatusItem[] = [];
  if (facts.gitBranch) {
    const ahead = facts.gitAhead > 0 ? ` ↑${facts.gitAhead}` : '';
    items.push({
      id: 'branch',
      label: `${facts.gitBranch}${ahead}`,
      tone: 'plain',
      path: SCREEN_PATHS.git,
    });
  }
  if (facts.changedFileCount > 0) {
    items.push({
      id: 'changes',
      label: `${facts.changedFileCount} changed`,
      tone: 'plain',
      path: SCREEN_PATHS.diff,
    });
  }
  return items;
}

export function attentionItems(
  facts: Pick<
    StatusBarState,
    'failingCheckCount' | 'capabilityGapCount' | 'agentNotSignedIn' | 'unansweredChatQuestionCount'
  >,
): StatusItem[] {
  const items: StatusItem[] = [];
  if (facts.failingCheckCount > 0) {
    items.push({
      id: 'failing',
      label: `${facts.failingCheckCount} failing`,
      tone: 'fail',
      path: DESK_SETUP_PATH,
    });
  }
  if (facts.capabilityGapCount > 0) {
    items.push({
      id: 'setup',
      label: `Setup (${facts.capabilityGapCount})`,
      tone: 'warn',
      path: DESK_SETUP_PATH,
    });
  }
  if (facts.agentNotSignedIn) {
    items.push({
      id: 'signin',
      label: 'Agent not signed in',
      tone: 'warn',
      path: SCREEN_PATHS.settings,
    });
  }
  if (facts.unansweredChatQuestionCount > 0) {
    items.push({
      id: 'chat',
      label: `${facts.unansweredChatQuestionCount} in chat`,
      tone: 'warn',
      path: SCREEN_PATHS.chat,
    });
  }
  return items;
}
