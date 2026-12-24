import { NEXT_PATH } from '@/next/entry-path';
import { CLASSIC_DESK_PATH, deskUrl } from './desk-links';
import { rememberRoute } from './last-route-store';
import { mountPrefix } from './mount';
import { getRuntimeConnection } from './runtime-connection';

const segmentsOf = (pathname: string): string[] =>
  pathname.split('/').filter((segment) => segment !== '');

const pathOf = (...segments: (string | undefined)[]): string =>
  `/${segments.filter(Boolean).join('/')}`;

const withPrefix = (prefix: string, id: string): string =>
  /^\d+$/.test(id) ? `${prefix}-${id}` : id;

const withoutPrefix = (prefix: string, id: string): string =>
  id.replace(new RegExp(`^${prefix}-(?=\\d+$)`, 'i'), '');

/** The classic desk addresses ideas by bare number, the new one by full id; a page with
 * no twin opens the nearest list. Segments stay percent-encoded throughout. */
export function toNextPath(classicPath: string): string {
  const all = segmentsOf(classicPath);
  const [page, item, sub, subItem] = all[0] === 'project' ? all.slice(1) : all;
  switch (page) {
    case 'ideas':
      if (!item) return '/ideas';
      return sub === 'tickets' && subItem
        ? pathOf('ideas', withPrefix('IDEA', item), 'tickets', withPrefix('TICKET', subItem))
        : pathOf('ideas', withPrefix('IDEA', item));
    case 'activity':
      return pathOf('log', item, sub);
    case 'docs':
      return item === 'release-notes' ? '/docs/releases' : '/docs';
    case 'settings':
      return item === 'desk' ? '/settings/desk' : '/settings';
    case 'findings':
      return '/night';
    case 'projects':
      return '/';
    case 'roadmap':
      return pathOf('roadmap', item);
    case 'stats':
    case 'git':
    case 'chat':
      return pathOf(page);
    default:
      return '/ideas';
  }
}

export function toClassicPath(nextPath: string): string {
  const [page, item, sub, subItem] = segmentsOf(nextPath);
  switch (page) {
    case 'ideas':
      if (!item) return CLASSIC_DESK_PATH;
      return sub === 'tickets' && subItem
        ? pathOf('ideas', withoutPrefix('IDEA', item), 'tickets', withoutPrefix('TICKET', subItem))
        : pathOf('ideas', withoutPrefix('IDEA', item));
    case 'log':
      return pathOf('activity', item, sub);
    case 'docs':
      if (!item) return '/project/docs';
      return pathOf('project/docs', item === 'releases' ? 'release-notes' : 'repo-docs');
    case 'settings':
      return pathOf('project/settings', item === 'desk' ? 'desk' : undefined);
    case 'roadmap':
      return pathOf('project/roadmap', item);
    case 'stats':
      return '/project/stats';
    case 'diff':
    case 'git':
      return '/git';
    case 'chat':
      return '/chat';
    default:
      return CLASSIC_DESK_PATH;
  }
}

const currentPath = (base: string): string => window.location.pathname.slice(base.length);

const open = (path: string): void =>
  window.location.assign(deskUrl(path, mountPrefix, getRuntimeConnection()));

export const switchToNextDesk = (): void =>
  open(`${NEXT_PATH}${toNextPath(currentPath(mountPrefix))}`);

export function switchToClassicDesk(): void {
  const path = toClassicPath(currentPath(`${mountPrefix}${NEXT_PATH}`));
  // The classic desk reopens its last page when it starts at `/`.
  rememberRoute(getRuntimeConnection().runtimeUrl, path, window.localStorage);
  open(path);
}
