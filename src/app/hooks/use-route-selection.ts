import { useParams } from '@tanstack/react-router';
import { useAppStore } from '@/app/stores/app-store';
import { detailToPlan, entityToIdea } from '@/core/entity-view';
import type {
  IdeaEntry,
  NightReportGroup,
  NightSuggestionEntry,
  PlanEntry,
  ResolvedRoadmapItem,
} from '@/types/index';
import { useEntity } from './use-entity';
import { useNightReport } from './use-night-report';
import { useWorklist } from './use-worklist';

const DOC_SECTIONS = ['repo-docs', 'release-notes'] as const;
type DocSection = (typeof DOC_SECTIONS)[number];

const SETTINGS_SECTIONS = [
  'setup',
  'merge-policy',
  'desk',
  'toolbar',
  'night',
  'notifications',
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

// URLs carry bare numbers, never prefixed ids: /ideas/195, /ideas/195/tickets/2. A number
// alone can't distinguish TICKET-2 from IDEA-2, so the route shape does — not the id.
export function bareId(id: string | null | undefined): string | null {
  return id?.match(/\d+$/)?.[0] ?? null;
}

const NUMERIC_PARAM = /^\d+$/;

// id is the routing key; an id-less entry (the legacy case its optional type
// still allows) falls back to matching by title, exactly as before ids existed.
export function resolveByIdOrTitle<T extends { id?: string | null; title: string }>(
  entries: T[],
  routeParam: string,
  prefix = 'IDEA',
): T | null {
  if (NUMERIC_PARAM.test(routeParam)) {
    const byId = entries.find(
      (entry) => entry.id?.toUpperCase() === `${prefix}-${routeParam}`.toUpperCase(),
    );
    if (byId) return byId;
  }
  // Pre-id entries, and the full-id links a previous routing scheme emitted.
  const param = routeParam.toUpperCase();
  return (
    entries.find((entry) => entry.id?.toUpperCase() === param) ??
    entries.find((entry) => !entry.id && entry.title === routeParam) ??
    null
  );
}

// Link builders' counterpart to resolveByIdOrTitle: bare numeric id when present,
// URL-encoded title as the id-less fallback.
export function entityRouteParam(id: string | null | undefined, title: string): string {
  return bareId(id) ?? encodeURIComponent(title);
}

export type EntityLink =
  | { to: '/ideas/$ideaId'; params: { ideaId: string } }
  | { to: '/ideas/$ideaId/tickets/$ticketId'; params: { ideaId: string; ticketId: string } };

/** The one place an entity becomes a URL. A ticket minted as `TICKET-N` nests under
 *  its board so the number stays unambiguous; an idea promoted onto a board kept its
 *  own id (IDEA-201) and so keeps its own `/ideas/:n` address. */
export function entityLink(entity: {
  id?: string | null;
  title: string;
  entityKind?: string;
  idea?: string;
}): EntityLink {
  const ticketNumber = entity.id?.startsWith('TICKET-') ? bareId(entity.id) : null;
  const boardNumber = bareId(entity.idea);
  if (entity.entityKind === 'ticket' && ticketNumber && boardNumber) {
    return {
      to: '/ideas/$ideaId/tickets/$ticketId',
      params: { ideaId: boardNumber, ticketId: ticketNumber },
    };
  }
  return { to: '/ideas/$ideaId', params: { ideaId: entityRouteParam(entity.id, entity.title) } };
}

/** `entityLink`'s path as a plain string, for a `window.location.assign` to another
 * project's mount rather than this router's own `navigate` (IDEA-291). */
export function entityPath(entity: {
  id?: string | null;
  title: string;
  entityKind?: string;
  idea?: string;
}): string {
  const link = entityLink(entity);
  return link.to === '/ideas/$ideaId/tickets/$ticketId'
    ? `/ideas/${link.params.ideaId}/tickets/${link.params.ticketId}`
    : `/ideas/${link.params.ideaId}`;
}

export function useActivePlan(): PlanEntry | null {
  const { planId, ideaId, ticketId } = useParams({ strict: false });
  const { worklist } = useWorklist();
  const rows = (worklist ?? []).filter((row) => row.kind !== 'note');
  const row = (() => {
    if (typeof ticketId === 'string') {
      return resolveByIdOrTitle(rows, decodeURIComponent(ticketId), 'TICKET');
    }
    // `/ideas/:n` serves both — a plan-bearing idea resolves here, a note falls through
    // to useActiveIdea below.
    const param = typeof ideaId === 'string' ? ideaId : planId;
    return typeof param === 'string' ? resolveByIdOrTitle(rows, decodeURIComponent(param)) : null;
  })();
  const { data } = useEntity(row?.id);
  return row && data ? detailToPlan(data) : null;
}

export function useActiveIdea(): IdeaEntry | null {
  const { ideaId } = useParams({ strict: false });
  const { worklist } = useWorklist();
  const row =
    typeof ideaId === 'string'
      ? resolveByIdOrTitle(
          (worklist ?? []).filter((entry) => entry.kind === 'note'),
          decodeURIComponent(ideaId),
        )
      : null;
  const { data } = useEntity(row?.id);
  return row && data ? entityToIdea(data) : null;
}

export function chunkRouteParam(chunk: string): string {
  return encodeURIComponent(chunk);
}

export interface ActiveNightChunk {
  date: string;
  chunk: string;
  findings: NightSuggestionEntry[];
  passCount: number;
  costUsd: number;
}

export function resolveNightChunk(
  nightReport: NightReportGroup[],
  chunkParam: string,
): ActiveNightChunk | null {
  const chunkName = decodeURIComponent(chunkParam);
  // The route has no date, and the same chunk can recur across night groups —
  // pick the most recent group with findings for it, not the first match.
  const match = nightReport
    .map((group) => ({ group, findings: group.findings.filter((f) => f.chunk === chunkName) }))
    .filter(({ findings }) => findings.length > 0)
    .sort((a, b) => (a.group.date < b.group.date ? 1 : -1))[0];
  if (!match) return null;
  return {
    date: match.group.date,
    chunk: chunkName,
    findings: match.findings,
    passCount: match.group.passCount,
    costUsd: match.group.costUsd,
  };
}

export function useActiveNightChunk(): ActiveNightChunk | null {
  const { chunk: chunkParam } = useParams({ strict: false });
  const nightReport = useNightReport();
  return typeof chunkParam === 'string' ? resolveNightChunk(nightReport, chunkParam) : null;
}

export interface ActiveRoadmapItem {
  item: ResolvedRoadmapItem;
  horizonTitle: string | null;
}

/** Horizon items and standing concerns share `/roadmap/$item`; a concern resolves
 *  with no horizon, which is how the breadcrumb knows to skip that segment. */
export function useActiveRoadmapItem(): ActiveRoadmapItem | null {
  const { item: itemParam } = useParams({ strict: false });
  const roadmap = useAppStore((s) => s.roadmap);
  if (typeof itemParam !== 'string' || !roadmap) return null;
  const name = decodeURIComponent(itemParam);
  for (const horizon of roadmap.horizons) {
    const item = horizon.items.find((candidate) => candidate.name === name);
    if (item) return { item, horizonTitle: horizon.title };
  }
  const concern = roadmap.standingConcerns.find((candidate) => candidate.name === name);
  return concern ? { item: concern, horizonTitle: null } : null;
}

function useActiveDocSection(): DocSection | null {
  const { section } = useParams({ strict: false });
  return DOC_SECTIONS.includes(section as DocSection) ? (section as DocSection) : null;
}

/** null means the bare `/settings` general section. */
export function useActiveSettingsSection(): SettingsSection | null {
  const { section } = useParams({ strict: false });
  return SETTINGS_SECTIONS.includes(section as SettingsSection)
    ? (section as SettingsSection)
    : null;
}

// For bare `/docs` with no section, falls back to the pre-selected repo doc
// (MAIN.md or README.md; see loadRepoDocs) so `/docs` lands on content, not a placeholder.
export function useResolvedDocSection(): DocSection | null {
  const routeSection = useActiveDocSection();
  const activeDocTitle = useAppStore((s) => s.activeDocTitle);
  const repoDocs = useAppStore((s) => s.repoDocs);
  return (
    routeSection ??
    (activeDocTitle && repoDocs.some((f) => f.name === activeDocTitle) ? 'repo-docs' : null)
  );
}
