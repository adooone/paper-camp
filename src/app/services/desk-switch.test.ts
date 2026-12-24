import { describe, expect, it } from 'vitest';
import { router as classicRouter } from '@/app/router';
import { router as nextRouter } from '@/next/router';
import { toClassicPath, toNextPath } from './desk-switch';

const PAIRS: [classic: string, next: string][] = [
  ['/', '/ideas'],
  ['/ideas/195', '/ideas/IDEA-195'],
  ['/ideas/195/tickets/2', '/ideas/IDEA-195/tickets/TICKET-2'],
  ['/activity', '/log'],
  ['/activity/task%3Aabc', '/log/task%3Aabc'],
  ['/activity/services/app', '/log/services/app'],
  ['/chat', '/chat'],
  ['/git', '/git'],
  ['/project/stats', '/stats'],
  ['/project/docs', '/docs'],
  ['/project/docs/release-notes', '/docs/releases'],
  ['/project/settings', '/settings'],
  ['/project/settings/desk', '/settings/desk'],
  ['/project/roadmap', '/roadmap'],
  ['/project/roadmap/Run%20%26%20monitor', '/roadmap/Run%20%26%20monitor'],
];

describe('switching desks', () => {
  it.each(PAIRS)('pairs %s with %s both ways', (classic, next) => {
    expect(toNextPath(classic)).toBe(next);
    expect(toClassicPath(next)).toBe(classic);
  });

  it.each([
    ['/project/docs/repo-docs', '/docs'],
    ['/project/settings/night', '/settings'],
    ['/findings/chunk/src%2Fapp', '/night'],
    ['/projects', '/'],
    ['/unknown', '/ideas'],
  ])('opens the nearest new page for %s', (classic, next) => {
    expect(toNextPath(classic)).toBe(next);
  });

  it.each([
    ['/', '/'],
    ['/diff', '/git'],
    ['/night', '/'],
    ['/queue', '/'],
    ['/docs/docs%2FUSAGE.md', '/project/docs/repo-docs'],
  ])('opens the nearest classic page for %s', (next, classic) => {
    expect(toClassicPath(next)).toBe(classic);
  });

  it('keeps the full id of a ticket addressed as an idea', () => {
    expect(toClassicPath('/ideas/TICKET-2')).toBe('/ideas/TICKET-2');
  });

  it('only ever lands on routes that exist', () => {
    for (const [classic, next] of PAIRS) {
      expect(classicRouter.getMatchedRoutes(classic)[2], classic).toBeDefined();
      expect(nextRouter.getMatchedRoutes(next)[2], next).toBeDefined();
    }
  });
});
