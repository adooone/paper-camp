import { type IncomingMessage, request, type ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import { daemonStatePath, loadDaemonState } from '@/core/daemon-state';
import { defaultRegistryPath, listProjects, loadRegistry } from '@/core/machine-registry';
import { MACHINE_PROJECTS_PATH } from '@/types/index';
import { sendJson } from './http';

const PROJECT_PATH = /^\/p\/([^/]+)(\/.*)?$/;

export const isRelayedPath = (pathname: string): boolean =>
  pathname === MACHINE_PROJECTS_PATH || PROJECT_PATH.test(pathname);

async function ownSlug(root: string, registryPath: string): Promise<string | null> {
  const registry = await loadRegistry(registryPath);
  const own = listProjects(registry).find((project) => resolve(project.path) === resolve(root));
  return own?.slug ?? null;
}

function forward(req: IncomingMessage, res: ServerResponse, port: number): Promise<void> {
  return new Promise((done) => {
    const { origin: _origin, ...headers } = req.headers;
    const upstream = request(
      {
        host: 'localhost',
        port,
        method: req.method,
        path: req.url,
        headers: { ...headers, host: `localhost:${port}` },
      },
      (reply) => {
        res.writeHead(reply.statusCode ?? 502, reply.headers);
        reply.pipe(res);
        reply.on('end', done);
      },
    );
    upstream.on('error', (error) => {
      if (res.headersSent) res.end();
      else sendJson(res, 502, { error: `The paper-camp daemon did not answer: ${error.message}` });
      done();
    });
    res.on('close', () => upstream.destroy());
    req.pipe(upstream);
  });
}

/** False when the path is this checkout's own project, rewritten so the dev API answers it. */
export async function relayToDaemon(
  root: string,
  req: IncomingMessage,
  res: ServerResponse,
  paths = { registry: defaultRegistryPath(), state: daemonStatePath() },
): Promise<boolean> {
  const [pathname, query] = (req.url ?? '/').split('?');
  const project = pathname.match(PROJECT_PATH);
  if (project && project[1] === (await ownSlug(root, paths.registry))) {
    req.url = `${project[2] ?? '/'}${query === undefined ? '' : `?${query}`}`;
    return false;
  }
  const state = await loadDaemonState(paths.state);
  if (!state) {
    sendJson(res, 502, { error: 'No paper-camp daemon is running on this machine' });
    return true;
  }
  await forward(req, res, state.port);
  return true;
}
