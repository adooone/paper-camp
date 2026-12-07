import type { StatusBarState } from '@/app/hooks/use-status-bar';
import { DESK_SETUP_PATH, SCREEN_PATHS } from './screens';

type StatusTone = 'plain' | 'quiet' | 'warn' | 'fail' | 'running';

export interface StatusItem {
  id: string;
  label: string;
  tone: StatusTone;
  path?: string;
}

type StatusFacts = Pick<
  StatusBarState,
  | 'gitBranch'
  | 'gitAhead'
  | 'changedFileCount'
  | 'failingCheckCount'
  | 'agentNotSignedIn'
  | 'capabilityGapCount'
  | 'unreadNotificationCount'
  | 'unansweredChatQuestionCount'
>;

export function repoItems(facts: StatusFacts): StatusItem[] {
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
  items.push(
    facts.changedFileCount > 0
      ? {
          id: 'changes',
          label: `${facts.changedFileCount} changed`,
          tone: 'plain',
          path: SCREEN_PATHS.diff,
        }
      : { id: 'changes', label: 'clean', tone: 'quiet' },
  );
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
  return items;
}

export function attentionItems(facts: StatusFacts): StatusItem[] {
  const items: StatusItem[] = [];
  if (facts.unansweredChatQuestionCount > 0) {
    items.push({
      id: 'chat',
      label: `${facts.unansweredChatQuestionCount} in chat`,
      tone: 'warn',
      path: SCREEN_PATHS.chat,
    });
  }
  if (facts.unreadNotificationCount > 0) {
    items.push({
      id: 'unread',
      label: `${facts.unreadNotificationCount} unread`,
      tone: 'plain',
      path: SCREEN_PATHS.log,
    });
  }
  return items;
}
