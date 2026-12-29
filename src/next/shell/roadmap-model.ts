import { formatFactDate, stripHorizonPrefix } from '@/app/features/roadmap/helpers';
import type {
  PlanStatus,
  ResolvedIdea,
  ResolvedRoadmap,
  ResolvedRoadmapHorizon,
  ResolvedRoadmapItem,
  RoadmapItemRef,
  RoadmapRollup,
} from '@/types/index';
import type { Figure } from '../queue/figures-panel';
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
      : `${item.rollup.done} of ${item.rollup.total} shipped`,
  ];
  if (item.rollup.open > 0) parts.push(`${item.rollup.open} open`);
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

const ideasShipped = ({ total, done }: RoadmapRollup): string =>
  total === 0 ? 'None yet' : `${done} of ${total}`;

export const itemFigures = ({ item, horizonTitle }: RoadmapItemPlace): Figure[] => {
  const created = item.ideas.map((idea) => idea.created).sort();
  const figures: Figure[] = [];
  if (horizonTitle !== null) {
    figures.push(
      { label: 'Horizon', value: stripHorizonPrefix(horizonTitle) },
      { label: 'State', value: itemStateStamp(item).label },
    );
  }
  figures.push({ label: 'Ideas shipped', value: ideasShipped(item.rollup) });
  if (created.length > 0) {
    figures.push({ label: 'First idea', value: formatFactDate(created[0]) });
  }
  if (created.length > 1) {
    figures.push({ label: 'Last idea', value: formatFactDate(created[created.length - 1]) });
  }
  if (item.shippedOn) figures.push({ label: 'Shipped', value: formatFactDate(item.shippedOn) });
  return figures;
};

export type ItemFilter = 'ready' | ResolvedRoadmapItem['state'];

const filterOf = (item: ResolvedRoadmapItem): ItemFilter =>
  item.state === 'in-progress' && item.readyToShip ? 'ready' : item.state;

const FILTERS: { id: ItemFilter; label: string }[] = [
  { id: 'in-progress', label: 'In progress' },
  { id: 'ready', label: 'Ready to ship' },
  { id: 'not-started', label: 'Not started' },
  { id: 'shipped', label: 'Shipped' },
];

export const stateOptions = (
  roadmap: ResolvedRoadmap,
): { id: ItemFilter; label: string; count: number }[] => {
  const states = roadmap.horizons.flatMap((horizon) => horizon.items).map(filterOf);
  return FILTERS.map((option) => ({
    ...option,
    count: states.filter((state) => state === option.id).length,
  })).filter((option) => option.count > 0);
};

/** With a search or a filter on, only the horizons that still hold something. */
export const visibleHorizons = (
  horizons: ResolvedRoadmapHorizon[],
  search: string,
  filter: string | null,
): ResolvedRoadmapHorizon[] => {
  if (search.trim() === '' && filter === null) return horizons;
  return horizons
    .map((horizon) => ({
      ...horizon,
      items: horizon.items.filter(
        (item) => matchesSearch(item, search) && (filter === null || filterOf(item) === filter),
      ),
    }))
    .filter((horizon) => horizon.items.length > 0);
};

export const isNameTaken = (roadmap: ResolvedRoadmap, name: string): boolean =>
  [...roadmap.horizons.flatMap((horizon) => horizon.items), ...roadmap.standingConcerns].some(
    (item) => item.name.toLowerCase() === name.trim().toLowerCase(),
  );

/** A description is one bullet in ROADMAP.md, so it can't hold a line break. */
export const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

export const ideaProgress = (idea: ResolvedIdea): string | undefined => {
  if (idea.phases.length === 0) return isClosed(idea) ? undefined : 'drafted';
  return `${idea.phases.filter((phase) => phase.done).length} / ${idea.phases.length} phases`;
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
  const { done, total } = horizon.rollup;
  const shipped = total === 0 ? 'No ideas yet' : `${done} of ${total} ideas shipped`;
  return notStarted === 0
    ? shipped
    : `${shipped} · ${notStarted} ${plural(notStarted, 'item', 'items')} not started`;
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
