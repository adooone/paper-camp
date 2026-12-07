import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { isRelayedPath, relayToDaemon } from './daemon-relay';

const listen = (server: Server): Promise<number> =>
  new Promise((ready) =>
    server.listen(0, 'localhost', () => ready((server.address() as AddressInfo).port)),
  );

describe('daemon relay', () => {
  let dir: string;
  let daemon: Server;
  let front: Server;
  let frontPort: number;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'pc-relay-'));
    const root = join(dir, 'own');
    daemon = createServer((req, res) => {
      res.setHeader('content-type', 'application/json');
      res.end(
        JSON.stringify({
          url: req.url,
          host: req.headers.host,
          origin: req.headers.origin ?? null,
        }),
      );
    });
    const daemonPort = await listen(daemon);
    const paths = { registry: join(dir, 'projects.json'), state: join(dir, 'daemon.json') };
    await writeFile(
      paths.registry,
      JSON.stringify({ version: 1, projects: [{ slug: 'own', path: root, name: 'own' }] }),
    );
    await writeFile(
      paths.state,
      JSON.stringify({
        pid: process.pid,
        port: daemonPort,
        version: '0.0.0',
        startedAt: new Date(0).toISOString(),
        share: false,
        tailnet: false,
      }),
    );
    front = createServer(async (req, res) => {
      if (await relayToDaemon(root, req, res, paths)) return;
      res.end(JSON.stringify({ own: req.url }));
    });
    frontPort = await listen(front);
  });

  afterAll(async () => {
    front.close();
    daemon.close();
    await rm(dir, { recursive: true, force: true });
  });

  const get = async (path: string) =>
    (await fetch(`http://localhost:${frontPort}${path}`, {
      headers: { origin: 'http://deimos:3333' },
    }).then((response) => response.json())) as Record<string, string | null>;

  it('relays only the machine list and project paths', () => {
    expect(isRelayedPath('/api/machine/projects')).toBe(true);
    expect(isRelayedPath('/p/radio/api/package-name')).toBe(true);
    expect(isRelayedPath('/api/package-name')).toBe(false);
    expect(isRelayedPath('/next/ideas')).toBe(false);
  });

  it('forwards another project to the daemon as a local request', async () => {
    expect(await get('/p/radio/api/package-name?x=1')).toEqual({
      url: '/p/radio/api/package-name?x=1',
      host: expect.stringMatching(/^localhost:/),
      origin: null,
    });
  });

  it('answers this checkout itself, without the project prefix', async () => {
    expect(await get('/p/own/api/package-name?x=1')).toEqual({ own: '/api/package-name?x=1' });
  });
});
