import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { dirname, join } from 'node:path';
import {
  MACHINE_NIGHT_PATH,
  MACHINE_PROJECTS_PATH,
  type MachineNightGateResponse,
  type MachineProjectSummary,
} from '../../types/index';
import { machineConfigDir } from '../machine-registry';
import { formatDuration } from '../phase-run';

export type UpdateEvent =
  | { kind: 'hooked'; version: string; at: string }
  | { kind: 'boot check current' }
  | { kind: 'failed'; version: string; output: string };

export interface DaemonState {
  pid: number;
  port: number;
  version: string;
  startedAt: string;
  share: boolean;
  tailnet: boolean;
  updateEvent?: UpdateEvent;
  updatePendingVersion?: string | null;
  tailnetName?: string;
}

export function daemonStatePath(): string {
  return join(machineConfigDir(), 'daemon.json');
}

export function daemonLogPath(): string {
  return join(machineConfigDir(), 'daemon.log');
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string';
}

function isUpdateEvent(value: unknown): value is UpdateEvent {
  const v = value as { kind?: unknown; version?: unknown; at?: unknown; output?: unknown } | null;
  if (typeof v !== 'object' || v === null) return false;
  switch (v.kind) {
    case 'hooked':
      return typeof v.version === 'string' && typeof v.at === 'string';
    case 'boot check current':
      return true;
    case 'failed':
      return typeof v.version === 'string' && typeof v.output === 'string';
    default:
      return false;
  }
}

function isDaemonState(value: unknown): value is DaemonState {
  const v = value as Partial<DaemonState> | null;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof v.pid === 'number' &&
    typeof v.port === 'number' &&
    typeof v.version === 'string' &&
    typeof v.startedAt === 'string' &&
    typeof v.share === 'boolean' &&
    typeof v.tailnet === 'boolean' &&
    (v.updateEvent === undefined || isUpdateEvent(v.updateEvent)) &&
    (v.updatePendingVersion === undefined ||
      v.updatePendingVersion === null ||
      typeof v.updatePendingVersion === 'string') &&
    isOptionalString(v.tailnetName)
  );
}

/** Resolves `undefined` on a missing or malformed file — same first-boot and
 * stale-file shape every other config-dir reader resolves to. */
export async function loadDaemonState(path: string): Promise<DaemonState | undefined> {
  let raw: string;
  try {
    raw = await readFile(path, 'utf-8');
  } catch {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return isDaemonState(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

const PROBE_TIMEOUT_MS = 2_000;

export async function fetchMachineProjects(port: number): Promise<MachineProjectSummary[] | null> {
  try {
    const response = await fetch(`http://localhost:${port}${MACHINE_PROJECTS_PATH}`, {
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { projects: MachineProjectSummary[] };
    return body.projects;
  } catch {
    return null;
  }
}

/** A response at all is proof the port is a live daemon, not just a live pid
 * (pids get reused, ports get taken by something else). */
export async function probeMachineEndpoint(port: number): Promise<boolean> {
  return (await fetchMachineProjects(port)) !== null;
}

export async function fetchMachineNightGate(
  port: number,
): Promise<MachineNightGateResponse | null> {
  try {
    const response = await fetch(`http://localhost:${port}${MACHINE_NIGHT_PATH}`, {
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return (await response.json()) as MachineNightGateResponse;
  } catch {
    return null;
  }
}

type ProbeOutcome = 'answered' | 'gone' | 'slow';

async function probeDaemon(port: number, timeoutMs: number): Promise<ProbeOutcome> {
  try {
    const response = await fetch(`http://localhost:${port}${MACHINE_PROJECTS_PATH}`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    await response.body?.cancel();
    return response.ok ? 'answered' : 'gone';
  } catch (error) {
    return (error as Error).name === 'TimeoutError' ? 'slow' : 'gone';
  }
}

const REUSED_PID_PROBE_TIMEOUT_MS = 15_000;
const TCP_CONNECT_TIMEOUT_MS = 5_000;

function isPortListening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ port, host: '127.0.0.1' });
    const settle = (listening: boolean) => {
      socket.destroy();
      resolve(listening);
    };
    socket.setTimeout(TCP_CONNECT_TIMEOUT_MS, () => settle(false));
    socket.once('connect', () => settle(true));
    socket.once('error', () => settle(false));
  });
}

/** The one truth every lifecycle command reads: a state file, a live pid, and
 * a listening port. The file goes only when the pid is dead, nothing listens,
 * or the port answers as something other than a daemon. A daemon too busy to
 * answer the HTTP probe is still running — deleting its file would orphan it
 * from every CLI and MCP client. */
export async function readRunningDaemonState(
  path: string,
  httpTimeoutMs: number = REUSED_PID_PROBE_TIMEOUT_MS,
): Promise<DaemonState | null> {
  const state = await loadDaemonState(path);
  if (state === undefined || !isProcessAlive(state.pid) || !(await isPortListening(state.port))) {
    await removeDaemonState(path);
    return null;
  }
  const outcome = await probeDaemon(state.port, httpTimeoutMs);
  if (outcome === 'gone') {
    await removeDaemonState(path);
    return null;
  }
  return state;
}

export function formatDaemonStatusLine(state: DaemonState): string {
  const uptime = formatDuration(Date.now() - Date.parse(state.startedAt));
  const flags = [state.share && 'share', state.tailnet && 'tailnet'].filter(Boolean).join(', ');
  return (
    `paper-camp: daemon running — pid ${state.pid}, port ${state.port}, ` +
    `v${state.version}, up ${uptime}${flags ? `, ${flags}` : ''}`
  );
}

function formatClockTime(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatUpdateStatusLine(state: DaemonState): string {
  if (state.updatePendingVersion) {
    return `paper-camp: update to ${state.updatePendingVersion} pending, waiting for idle`;
  }
  const event = state.updateEvent;
  if (!event) return 'paper-camp: no update check yet';
  switch (event.kind) {
    case 'hooked':
      return `paper-camp: hooked ${event.version} at ${formatClockTime(event.at)}`;
    case 'boot check current':
      return 'paper-camp: boot check current';
    case 'failed':
      return `paper-camp: ${event.version} installed but did not take effect — run \`paper-camp update\``;
  }
}

export const PAIR_HINT = 'Run `paper-camp pair` to connect a device.';

export function formatDaemonTailnetLine(tailnetName: string | undefined): string {
  const lines = tailnetName ? [`Tailnet  ${tailnetName}`] : [];
  lines.push(PAIR_HINT);
  return lines.join('\n');
}

/** Written to a sibling temp path and renamed into place, so a crash mid-write
 * never leaves a stale-file reader a truncated file to trip over. */
export async function writeDaemonState(path: string, state: DaemonState): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const tmpPath = `${path}.${randomBytes(6).toString('hex')}.tmp`;
  await writeFile(tmpPath, `${JSON.stringify(state, null, 2)}\n`, 'utf-8');
  await rename(tmpPath, path);
}

export async function removeDaemonState(path: string): Promise<void> {
  await rm(path, { force: true });
}
