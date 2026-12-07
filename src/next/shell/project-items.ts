import type { HubMachine, HubProjectRow, ProjectRowStamp } from '@/app/services/hub-machines';
import type { StampMeaning } from '../ui/stamp';
import { relativeDay } from './repo-status';

export type ProjectTone = 'blue' | 'green' | 'rose' | 'amber' | 'slate';

const TONES: readonly ProjectTone[] = ['blue', 'green', 'rose', 'amber', 'slate'];

export interface ProjectSwitcherItem {
  id: string;
  row: HubProjectRow;
  machineUrl: string;
  machineName: string;
  projectName: string;
  stamp: { meaning: StampMeaning; label: string } | null;
  monogram: string;
  tone: ProjectTone;
  detail: string;
}

export const projectName = (packageName: string): string => packageName.replace(/^@[^/]+\//, '');

const rowName = (row: HubProjectRow): string =>
  row.label ?? (row.packageName ? projectName(row.packageName) : row.slug);

const stampOf = (stamp: ProjectRowStamp): ProjectSwitcherItem['stamp'] => {
  switch (stamp.kind) {
    case 'running':
      return { meaning: 'running', label: 'running' };
    case 'interrupted':
      return { meaning: 'failed', label: 'interrupted' };
    case 'missing':
      return { meaning: 'failed', label: 'missing' };
    case 'loading':
      return { meaning: 'parked', label: 'loading' };
    case 'idle':
      return null;
  }
};

export const monogramOf = (name: string): string =>
  name.match(/[a-z0-9]/i)?.[0].toUpperCase() ?? '·';

export const toneOf = (slug: string): ProjectTone => {
  let hash = 0;
  for (const char of slug) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
};

const statusLine = (row: HubProjectRow, now: number): string => {
  const { stamp } = row;
  switch (stamp.kind) {
    case 'running': {
      const id = row.active?.id ?? stamp.ideaId;
      if (!id) return 'An agent is working';
      return row.active?.title ? `${id} · ${row.active.title}` : id;
    }
    case 'interrupted':
      return `${stamp.count} ${stamp.count === 1 ? 'run' : 'runs'} stopped midway`;
    case 'missing':
      return 'Folder not found on the machine';
    case 'loading':
      return 'Checking…';
    case 'idle':
      return row.lastOpenedAt ? `Opened ${relativeDay(row.lastOpenedAt, now)}` : 'Idle';
  }
};

export function projectDetail(row: HubProjectRow, now = Date.now()): string {
  const drift = row.driftCount && row.stamp.kind !== 'missing' ? `${row.driftCount} drift` : null;
  return [statusLine(row, now), drift].filter(Boolean).join(' · ');
}

export function switcherItems(machines: HubMachine[], now = Date.now()): ProjectSwitcherItem[] {
  return machines.flatMap((machine) =>
    machine.projects.map((row) => {
      const projectName = rowName(row);
      return {
        id: row.runtimeUrl,
        row,
        machineUrl: machine.machineUrl,
        machineName: machine.host,
        projectName,
        stamp: stampOf(row.stamp),
        monogram: monogramOf(projectName),
        tone: toneOf(row.slug),
        detail: projectDetail(row, now),
      };
    }),
  );
}

const openedAt = (item: ProjectSwitcherItem): number =>
  item.row.lastOpenedAt ? Date.parse(item.row.lastOpenedAt) || 0 : 0;

export function switcherOrder(
  items: readonly ProjectSwitcherItem[],
  currentId: string | null,
): ProjectSwitcherItem[] {
  const rank = (item: ProjectSwitcherItem) =>
    item.id === currentId ? 0 : item.row.stamp.kind === 'running' ? 1 : 2;
  return [...items].sort(
    (a, b) =>
      rank(a) - rank(b) || openedAt(b) - openedAt(a) || a.projectName.localeCompare(b.projectName),
  );
}

export interface SwitcherGroup {
  machineUrl: string;
  machineName: string;
  items: ProjectSwitcherItem[];
}

export function switcherGroups(items: readonly ProjectSwitcherItem[]): SwitcherGroup[] {
  const groups = new Map<string, SwitcherGroup>();
  for (const item of items) {
    const group = groups.get(item.machineUrl) ?? {
      machineUrl: item.machineUrl,
      machineName: item.machineName,
      items: [],
    };
    group.items.push(item);
    groups.set(item.machineUrl, group);
  }
  return [...groups.values()];
}

export function switcherSubtitle(
  items: readonly ProjectSwitcherItem[],
  machine: string | null,
): string {
  const count = `${items.length} ${items.length === 1 ? 'project' : 'projects'}`;
  if (machine) return `${machine} · ${count}`;
  const machines = new Set(items.map((item) => item.machineUrl)).size;
  return machines > 1 ? `${count} on ${machines} machines` : count;
}
