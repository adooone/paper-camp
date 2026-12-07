import type { IncomingMessage, ServerResponse } from 'node:http';
import { hostname } from 'node:os';
import { join } from 'node:path';
import { invalidateCorpus, localStateDriftCount, readLocalStateDrift } from '@/core/corpus';
import { watchCorpus } from '@/core/corpus-watch';
import { describeFindings, runDoctor } from '@/core/doctor';
import { PAIRING_TOKEN_HEADER } from '@/types/index';
import { type ActivityManagerState, createActivityManager } from './activity';
import { type AgentManager, type AgentManagerState, createAgentManager } from './agent';
import { createAgentHooks } from './agent-hooks';
import { onAgentSignedIn, onAgentSignInChange } from './agent-signin';
import { isRelayedPath, relayToDaemon } from './daemon-relay';
import {
  CHECK_TIMEOUT_MS,
  createDeskCheckManager,
  type DeskCheckManager,
  type DeskCheckManagerState,
} from './desk-checks';
import {
  createDeskServiceManager,
  type DeskServiceManager,
  type DeskServiceManagerState,
} from './desk-services';
import { createGitManager } from './git';
import { createHeavySlot, type HeavySlot } from './heavy-slot';
import { HttpError, sendJson } from './http';
import type { PairCodeManager } from './pair-code';
import { createPairingManager, type PairingManager, type PairingManagerState } from './pairing';
import { cachedProbe } from './probe-cache';
import { createProjectStatsStore } from './project-stats';
import { createReadCache } from './read-cache';
import { buildRoutes } from './routes/index';

export interface ApiMiddleware {
  (req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void>;
  agent: AgentManager;
  services: DeskServiceManager;
  checks: DeskCheckManager;
  pairing: PairingManager;
  getServiceState: () => DeskServiceManagerState;
  getCheckState: () => DeskCheckManagerState;
  getPairingState: () => PairingManagerState;
  getActivityState: () => ActivityManagerState;
  getLastRequestAt: () => number | null;
  getLocalStateDriftCount: () => Promise<number>;
  close: () => void;
}

// Trusted because a DNS-rebinding attacker controls their own public domain,
// never the victim's real hostname, so accepting it can't widen the rebinding surface.
const SELF_HOSTNAMES = new Set(
  (() => {
    try {
      const h = hostname().toLowerCase();
      return [h, h.split('.')[0]];
    } catch {
      return [];
    }
  })(),
);

export function hostOf(value: string | undefined): string {
  if (!value) return '';
  const h = value.trim().toLowerCase();
  if (h.startsWith('[')) return h.slice(1, h.indexOf(']')); // [::1]:3333
  return h.split(':')[0];
}

// Reaching loopback proves the caller is a process on this machine, the one
// case a missing Origin can still stand in for the pairing token.
export function isLoopbackHost(host: string): boolean {
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

/** Hosts only a device already inside this machine's own network can reach at all —
 *  reaching one is evidence in itself, the same way loopback is. */
function isNetworkScopedHost(host: string): boolean {
  if (!host) return false;
  if (isLoopbackHost(host)) return true;
  if (SELF_HOSTNAMES.has(host)) return true;
  if (host.endsWith('.ts.net') || host.endsWith('.local')) return true; // Tailscale / mDNS
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    return (
      a === 10 || // 10.0.0.0/8
      a === 127 || // loopback
      (a === 192 && b === 168) || // 192.168.0.0/16
      (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12
      (a === 100 && b >= 64 && b <= 127) // Tailscale CGNAT 100.64.0.0/10
    );
  }
  return false;
}

// PAPERCAMP_ALLOWED_HOSTS is how a --share tunnel host gets in (dev-server.ts) — an
// address anyone on the internet can reach, unlike every network-scoped host above.
function isAllowListedHost(host: string): boolean {
  if (!host) return false;
  const extra = process.env.PAPERCAMP_ALLOWED_HOSTS;
  return (
    extra
      ?.split(',')
      .map((s) => s.trim().toLowerCase())
      .includes(host) ?? false
  );
}

/** Hosts that actually point at this machine — network-scoped, or explicitly
 *  allow-listed. This API runs git and launches auto-permission agents, so anything
 *  else is rejected to block DNS-rebinding. */
export function isTrustedHost(host: string): boolean {
  return isNetworkScopedHost(host) || isAllowListedHost(host);
}

/** Blocks DNS-rebinding (foreign Host) and cross-origin reads/writes alike (foreign
 *  Origin). Once any hosted page can attempt a loopback request, "arrived from
 *  loopback" stops being evidence the caller is the user's own client — so a
 *  paired origin (established via /api/pair's shared token) is trusted the same
 *  as a LAN/Tailscale one. A missing Origin is trusted on any network-scoped host —
 *  loopback, LAN, Tailscale, mDNS — the same way it is on loopback, since nothing
 *  outside that boundary can reach the host at all. Only a host trusted purely via
 *  PAPERCAMP_ALLOWED_HOSTS (a --share tunnel) is reachable by literally anyone, so a
 *  missing Origin there falls back to `Sec-Fetch-Site: same-origin` — a header only
 *  the browser itself can set truthfully — and failing that, the pairing token.
 *  Returns true if the request should be rejected. */
export function isForbiddenRequest(
  req: {
    headers: {
      host?: string;
      origin?: string;
      'sec-fetch-site'?: string;
      [PAIRING_TOKEN_HEADER]?: string;
    };
    method?: string;
  },
  isPairedOrigin: (origin: string) => boolean = () => false,
  pairingToken?: string,
): boolean {
  const host = hostOf(req.headers.host);
  if (!isTrustedHost(host)) return true;
  const origin = req.headers.origin;
  if (origin) {
    let originHost = 'invalid';
    try {
      originHost = hostOf(new URL(origin).host);
    } catch {}
    return !isTrustedHost(originHost) && !isPairedOrigin(origin);
  }
  if (isNetworkScopedHost(host)) return false;
  if (req.headers['sec-fetch-site'] === 'same-origin') return false;
  const token = req.headers[PAIRING_TOKEN_HEADER];
  return !pairingToken || token !== pairingToken;
}

const DRIFT_TTL_MS = 30_000;

const CORS_METHODS = 'GET, POST, PUT, PATCH, DELETE, OPTIONS';

/** Lets a hosted https client read /api responses. Reflects the request's own
 *  Origin rather than `*` (incompatible with credentials) or a fixed value (there's
 *  no known client origin yet — that arrives with pairing). This only affects what
 *  JS may read; isForbiddenRequest above still gates which requests are answered. */
export function applyCorsHeaders(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;
  if (!origin) return;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
}

/** Answers the CORS/Private Network Access preflight Chrome sends before a public
 *  page may fetch a private-network address like localhost — without an explicit
 *  Access-Control-Allow-Private-Network, the browser refuses the real request. */
export function handlePreflight(req: IncomingMessage, res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Methods', CORS_METHODS);
  const requestHeaders = req.headers['access-control-request-headers'];
  if (requestHeaders) res.setHeader('Access-Control-Allow-Headers', requestHeaders);
  if (req.headers['access-control-request-private-network'] === 'true') {
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
  }
  res.statusCode = 204;
  res.end();
}

export interface ApiMiddlewareOptions {
  agentState?: AgentManagerState;
  serviceState?: DeskServiceManagerState;
  checkState?: DeskCheckManagerState;
  pairingState?: PairingManagerState;
  activityState?: ActivityManagerState;
  onPaired?: (origin: string) => void;
  isMachineBusy?: () => boolean;
  pairCode?: PairCodeManager;
  heavySlot?: HeavySlot;
  relayDaemon?: boolean;
}

export function createApiMiddleware(
  root: string,
  options: ApiMiddlewareOptions = {},
): ApiMiddleware {
  const {
    agentState,
    serviceState,
    checkState,
    pairingState,
    activityState,
    onPaired,
    isMachineBusy,
    pairCode,
    heavySlot = createHeavySlot(),
    relayDaemon = false,
  } = options;
  const activity = createActivityManager(root, activityState);
  const stats = createProjectStatsStore(root);
  const doctor = createReadCache(async () =>
    describeFindings(await runDoctor(join(root, 'papercamp'))),
  );
  activity.onChange((areas) => {
    doctor.drop();
    if (areas.includes('corpus')) stats.schedule();
  });
  const closeWatcher = watchCorpus(root, () => {
    invalidateCorpus(root);
    doctor.drop();
    stats.schedule();
  });
  const git = createGitManager(root, () => activity.notifyChanged(['git', 'corpus']));
  const publish = (payload: { type: string } & Record<string, unknown>) =>
    activity.publish(payload);
  const services = createDeskServiceManager(root, publish, serviceState);
  const checks = createDeskCheckManager(
    root,
    async () => ({ headSha: await git.getHeadSha(), treeHash: await git.getTreeHash() }),
    publish,
    checkState,
    CHECK_TIMEOUT_MS,
    heavySlot,
  );
  const pairing = createPairingManager(pairingState, onPaired);
  const hooks = createAgentHooks(root, git);
  const agent = createAgentManager(root, hooks, {
    onCorpusChanged: () => {
      activity.notifyChanged(['corpus', 'tasks']);
    },
    state: agentState,
    isMachineBusy,
    publish,
  });
  onAgentSignInChange(() => activity.publish({ type: 'agent-auth' }));
  onAgentSignedIn(() => {
    agent
      .resumeAfterSignIn(
        () => checks.runChecksAndWait(),
        () => checks.getCachedOrRunChecks(),
      )
      .catch((err) => console.error('papercamp: could not resume after sign-in:', err));
  });

  const routes = buildRoutes({
    root,
    activity,
    agent,
    git,
    services,
    checks,
    pairing,
    pairCode,
    stats,
    doctor,
  });

  let lastRequestAt: number | null = null;

  const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const pathname = (req.url ?? '').split('?')[0];

    // Only guard our own /api surface — static assets / Vite HMR fall through to
    // next() untouched so the SPA still loads from any interface.
    const relayed = relayDaemon && isRelayedPath(pathname);
    if (pathname.startsWith('/api/') || relayed) {
      applyCorsHeaders(req, res);
      // Preflight carries no credentials and changes nothing, so it's answered before
      // the Host/Origin gate — otherwise an unpaired origin could never reach /api/pair.
      if (req.method === 'OPTIONS') {
        handlePreflight(req, res);
        return;
      }
      // /api/pair is how an origin becomes trusted, so it can't require Origin trust
      // itself — only a real Host; its own token check stands in for the Origin gate.
      const forbidden =
        pathname === '/api/pair'
          ? !isTrustedHost(hostOf(req.headers.host))
          : isForbiddenRequest(req, pairing.isPairedOrigin, pairing.token);
      if (forbidden) {
        sendJson(res, 403, { error: 'Forbidden: request failed the Host/Origin check' });
        return;
      }
      lastRequestAt = Date.now();
    }

    if (relayed && (await relayToDaemon(root, req, res))) return;
    const routePath = (req.url ?? '').split('?')[0];
    const route = routes.find((r) => r.method === req.method && r.path === routePath);
    if (!route) {
      next();
      return;
    }
    try {
      await route.handle(req, res);
    } catch (error) {
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.message });
      } else {
        sendJson(res, 500, { error: (error as Error).message });
      }
    }
  };

  (handler as ApiMiddleware).agent = agent;
  (handler as ApiMiddleware).services = services;
  (handler as ApiMiddleware).checks = checks;
  (handler as ApiMiddleware).pairing = pairing;
  (handler as ApiMiddleware).getServiceState = services.getState;
  (handler as ApiMiddleware).getCheckState = checks.getState;
  (handler as ApiMiddleware).getPairingState = pairing.getState;
  (handler as ApiMiddleware).getActivityState = activity.getState;
  (handler as ApiMiddleware).getLastRequestAt = () => lastRequestAt;
  (handler as ApiMiddleware).getLocalStateDriftCount = () =>
    cachedProbe(
      `drift:${root}`,
      DRIFT_TTL_MS,
      async () => localStateDriftCount(await readLocalStateDrift(root)),
      { onChange: () => activity.notifyChanged('git') },
    );
  (handler as ApiMiddleware).close = () => {
    closeWatcher();
    stats.close();
    activity.close();
  };
  return handler as ApiMiddleware;
}
