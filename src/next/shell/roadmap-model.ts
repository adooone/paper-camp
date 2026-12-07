import { formatFactDate } from '@/app/features/roadmap/helpers';
import type {
  PlanStatus,
  ResolvedIdea,
  ResolvedRoadmap,
  ResolvedRoadmapHorizon,
  ResolvedRoadmapItem,
  RoadmapItemRef,
  RoadmapRollup,
} from '@/types/index';
import type { StampMeaning } from '../ui/stamp';

interface LabelledStamp {
  label: string;
  meaning: StampMeaning;
}

const ITEM_STATE: Record<ResolvedRoadmapItem['state'], LabelledStamp> = {
  'not-started': { label: 'not started', meaning: 'idle' },
  'in-progress': { label: 'in progress', meaning: 'parked' },
  shipped: { label: 'shipped', meaning: 'done' },
};

const IDEA_STATUS: Record<PlanStatus, LabelledStamp> = {
  idea: { label: 'idea', meaning: 'idle' },
  planned: { label: 'planned', meaning: 'running' },
  'in-progress': { label: 'in progress', meaning: 'parked' },
  review: { label: 'review', meaning: 'parked' },
  done: { label: 'done', meaning: 'done' },
  dropped: { label: 'dropped', meaning: 'failed' },
};

const plural = (count: number, one: string, many: string): string => (count === 1 ? one : many);

export const itemStateStamp = (item: ResolvedRoadmapItem): LabelledStamp => {
  if (item.state === 'in-progress' && item.readyToShip) {
    return { label: 'ready to ship', meaning: 'running' };
  }
  return ITEM_STATE[item.state];
};

/** A row stamps only what is unusual: an item whose ideas all shipped but is not marked shipped yet. */
export const itemExceptionStamp = (item: ResolvedRoadmapItem): LabelledStamp | null =>
  item.state === 'in-progress' && item.readyToShip ? itemStateStamp(item) : null;

export const ideaStatusStamp = (status: PlanStatus): LabelledStamp => IDEA_STATUS[status];

export const rollupFigure = (rollup: RoadmapRollup): string =>
  rollup.total === 0 ? '—' : `${rollup.done}/${rollup.total}`;

export const itemDetail = (item: ResolvedRoadmapItem): string => {
  const parts = [
    item.rollup.total === 0
      ? 'No ideas yet'
      : `${item.rollup.done} of ${item.rollup.total} shipped · ${item.rollup.open} open`,
  ];
  if (item.candidates.length > 0) {
    parts.push(
      `${item.candidates.length} ${plural(item.candidates.length, 'thought', 'thoughts')}`,
    );
  }
  return parts.join(' · ');
};

export interface RoadmapItemPlace {
  item: ResolvedRoadmapItem;
  horizonTitle: string | null;
}

/** A standing concern has no horizon, and the roadmap file can't address edits to it. */
export const findItem = (roadmap: ResolvedRoadmap, name: string): RoadmapItemPlace | null => {
  for (const horizon of roadmap.horizons) {
    const item = horizon.items.find((candidate) => candidate.name === name);
    if (item) return { item, horizonTitle: horizon.title };
  }
  const item = roadmap.standingConcerns.find((candidate) => candidate.name === name);
  return item ? { item, horizonTitle: null } : null;
};

const isClosed = (idea: ResolvedIdea): boolean =>
  idea.status === 'done' || idea.status === 'dropped';

export const openIdeas = (item: ResolvedRoadmapItem): ResolvedIdea[] =>
  item.ideas
    .filter((idea) => !isClosed(idea))
    .sort((a, b) => Number(b.status === 'in-progress') - Number(a.status === 'in-progress'));

export const closedIdeas = (item: ResolvedRoadmapItem): ResolvedIdea[] =>
  item.ideas.filter(isClosed);

export const itemFacts = (place: RoadmapItemPlace): string => {
  const created = place.item.ideas.map((idea) => idea.created).sort();
  return [
    place.horizonTitle,
    created.length > 0 ? `since ${formatFactDate(created[0])}` : null,
    created.length > 1 ? `last idea ${formatFactDate(created[created.length - 1])}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
};

export const NO_SUBJECT = '';

export const subjectChoices = (
  subjects: readonly string[],
  itemName: string,
): { value: string; label: string }[] =>
  [...new Set([itemName, ...subjects])]
    .map((value) => ({ value, label: value }))
    .concat({ value: NO_SUBJECT, label: 'No subject' });

export const horizonSummary = (horizon: ResolvedRoadmapHorizon): string => {
  const notStarted = horizon.items.filter((item) => item.state === 'not-started').length;
  return `${horizon.rollup.done} of ${horizon.rollup.total} ideas shipped · ${notStarted} ${plural(notStarted, 'item', 'items')} not started`;
};

export const openUnfiled = (unfiled: RoadmapItemRef[]): RoadmapItemRef[] =>
  unfiled.filter((entity) => entity.status !== 'done' && entity.status !== 'dropped');

export const plainInline = (markdown: string): string =>
  markdown
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|`)([\s\S]+?)\1/g, '$2')
    .replace(/(^|[^\w*])[*_]([^*_\s][^*_]*?)[*_](?=[^\w*]|$)/g, '$1$2');

export const goalLine = (goal: string): string => {
  const trimmed = plainInline(goal.trim()).replace(/\s+/g, ' ');
  const end = trimmed.search(/[.!?](\s|$)/);
  return end === -1 ? trimmed : trimmed.slice(0, end + 1);
};

export const matchesSearch = (item: ResolvedRoadmapItem, search: string): boolean => {
  const needle = search.trim().toLowerCase();
  if (!needle) return true;
  return (
    item.name.toLowerCase().includes(needle) ||
    item.description.toLowerCase().includes(needle) ||
    item.candidates.some((candidate) => candidate.toLowerCase().includes(needle))
  );
};
