import type { EntityKind } from '@/types/index';

export type Screen =
  | 'projects'
  | 'ideas'
  | 'chat'
  | 'settings'
  | 'log'
  | 'git'
  | 'roadmap'
  | 'stats'
  | 'diff'
  | 'docs'
  | 'night'
  | 'queue';

export type TabId = 'projects' | 'ideas' | 'chat' | 'settings';

export const WIDE_QUERY = '(min-width: 1024px)';

export const STACK_DOCK_QUERY = '(min-width: 1199px)';

export const SCREEN_PATHS: Record<Screen, string> = {
  projects: '/',
  ideas: '/ideas',
  chat: '/chat',
  settings: '/settings',
  log: '/log',
  git: '/git',
  roadmap: '/roadmap',
  stats: '/stats',
  diff: '/diff',
  docs: '/docs',
  night: '/night',
  queue: '/queue',
};

export const DESK_SETUP_PATH: string = '/settings/desk';

export const RELEASES_PATH: string = '/docs/releases';

export const ideaPath = (id: string): string => `${SCREEN_PATHS.ideas}/${encodeURIComponent(id)}`;

export const ticketPath = (boardId: string, ticketId: string): string =>
  `${ideaPath(boardId)}/tickets/${encodeURIComponent(ticketId)}`;

interface EntityRef {
  id: string;
  kind?: EntityKind;
  parent?: string;
}

/** An idea promoted onto a board keeps its own id, and so its own `/ideas/` address. */
export const entityPath = ({ id, kind, parent }: EntityRef): string =>
  kind === 'ticket' && parent && id.startsWith('TICKET-') ? ticketPath(parent, id) : ideaPath(id);

export const roadmapItemPath = (name: string): string =>
  `${SCREEN_PATHS.roadmap}/${encodeURIComponent(name)}`;

export const runPath = (entryId: string): string =>
  `${SCREEN_PATHS.log}/${encodeURIComponent(entryId)}`;

export const servicePath = (name: string): string =>
  `${SCREEN_PATHS.log}/services/${encodeURIComponent(name)}`;

export const docPath = (name: string): string => `${SCREEN_PATHS.docs}/${encodeURIComponent(name)}`;

export const SCREEN_TITLES: Record<Screen, string> = {
  projects: 'Projects',
  ideas: 'Ideas',
  chat: 'Chat',
  settings: 'Settings',
  log: 'Log',
  git: 'Git',
  roadmap: 'Roadmap',
  stats: 'Stats',
  diff: 'Diff',
  docs: 'Docs',
  night: 'Night report',
  queue: 'Run order',
};

const SCREEN_TAB: Record<Screen, TabId> = {
  projects: 'projects',
  ideas: 'ideas',
  chat: 'chat',
  settings: 'settings',
  log: 'projects',
  git: 'projects',
  roadmap: 'projects',
  stats: 'projects',
  diff: 'projects',
  docs: 'projects',
  night: 'projects',
  queue: 'projects',
};

export const TAB_ORDER: readonly TabId[] = ['projects', 'ideas', 'chat', 'settings'];

export function screenOf(pathname: string): Screen {
  const first = pathname.split('/').find((segment) => segment !== '') ?? '';
  const match = (Object.keys(SCREEN_PATHS) as Screen[]).find(
    (screen) => SCREEN_PATHS[screen] === `/${first}`,
  );
  return match ?? 'projects';
}

export interface Crumb {
  label: string;
  path: string;
}

const CRUMB_WORDS: Record<string, string | null> = {
  tickets: null,
  services: null,
  desk: 'Desk setup',
  releases: 'Releases',
};

/** A log entry's id is `kind:uuid`; only its kind means anything to a reader. */
const ENTRY_WORDS: Record<string, string> = {
  task: 'Run',
  running: 'Run',
  notification: 'Reply',
  question: 'Question',
};

const safeDecode = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

export function crumbsOf(pathname: string, rootLabel: string): Crumb[] {
  const segments = pathname.split('/').filter((segment) => segment !== '');
  if (segments.length < 2) return [];
  const crumbs: Crumb[] = [{ label: rootLabel, path: `/${segments[0]}` }];
  let path = `/${segments[0]}`;
  for (const segment of segments.slice(1)) {
    path = `${path}/${segment}`;
    const word = CRUMB_WORDS[segment];
    if (word === null) continue;
    const text = safeDecode(segment);
    const entry = segments[0] === 'log' ? ENTRY_WORDS[text.split(':')[0]] : undefined;
    crumbs.push({ label: word ?? entry ?? text, path });
  }
  return crumbs;
}

export function tabOf(screen: Screen): TabId {
  return SCREEN_TAB[screen];
}
