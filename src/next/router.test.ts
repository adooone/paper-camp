import { describe, expect, it } from 'vitest';
import { router } from './router';

describe('/next routes', () => {
  it('has a counterpart for every page of the classic desk', () => {
    const paths = Object.keys(router.routesByPath);
    for (const path of [
      '/ideas',
      '/ideas/$ideaId',
      '/ideas/$ideaId/tickets/$ticketId',
      '/roadmap',
      '/roadmap/$item',
      '/log',
      '/log/$entryId',
      '/log/services/$name',
      '/docs',
      '/docs/$doc',
      '/docs/releases',
      '/settings',
      '/settings/desk',
      '/stats',
      '/git',
      '/chat',
      '/night',
      '/queue',
    ]) {
      expect(paths).toContain(path);
    }
  });

  it.each([
    ['/roadmap/Run%20%26%20monitor', '/roadmap/$item', { item: 'Run & monitor' }],
    ['/roadmap/50%25%20off', '/roadmap/$item', { item: '50% off' }],
    [
      '/ideas/IDEA-7/tickets/TICKET-2',
      '/ideas/$ideaId/tickets/$ticketId',
      { ideaId: 'IDEA-7', ticketId: 'TICKET-2' },
    ],
    ['/log/services/app', '/log/services/$name', { name: 'app' }],
    ['/log/task%3Aabc', '/log/$entryId', { entryId: 'task:abc' }],
    ['/docs/releases', '/docs/releases', {}],
  ])('reads %s', (pathname, path, params) => {
    const match = router.matchRoutes(pathname, {}).at(-1);
    expect(match?.fullPath).toBe(path);
    expect(match?.params).toEqual(params);
  });
});
