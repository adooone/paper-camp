import type { NightStatus } from '@/app/services/system/night-api';
import { SEVERITY_ORDER, sortedFindings } from '@/core/night-findings';
import type {
  NightFindingSeverity,
  NightHealthMap,
  NightReportGroup,
  NightSuggestionEntry,
} from '@/types/index';
import type { Figure } from '../queue/figures-panel';
import type { SideFilterOption } from '../ui/side-filter';
import type { StampMeaning } from '../ui/stamp';
import { formatWhen } from './dates';

export interface ChunkFindings {
  chunk: string;
  findings: NightSuggestionEntry[];
}

export const SEVERITY_MEANING: Record<NightFindingSeverity, StampMeaning> = {
  critical: 'failed',
  high: 'parked',
  normal: 'idle',
};

export const severityCounts = (
  findings: NightSuggestionEntry[],
): { severity: NightFindingSeverity; count: number }[] =>
  SEVERITY_ORDER.map((severity) => ({
    severity,
    count: findings.filter((finding) => finding.severity === severity).length,
  })).filter(({ count }) => count > 0);

/** The worst finding decides which area comes first, and leads it. */
export const byChunk = (findings: NightSuggestionEntry[]): ChunkFindings[] => {
  const chunks = new Map<string, NightSuggestionEntry[]>();
  for (const finding of sortedFindings(findings)) {
    chunks.set(finding.chunk, [...(chunks.get(finding.chunk) ?? []), finding]);
  }
  return [...chunks].map(([chunk, grouped]) => ({ chunk, findings: grouped }));
};

export interface NightPick {
  severity: string | null;
  check: string | null;
}

export interface NightFilters extends NightPick {
  shown: NightSuggestionEntry[];
  severities: SideFilterOption[];
  checks: SideFilterOption[];
}

/** Each filter counts what the other leaves, and one whose last finding is gone lets go. */
export function filterFindings(findings: NightSuggestionEntry[], pick: NightPick): NightFilters {
  const kept = <K extends 'severity' | 'check'>(key: K, value: string | null) =>
    value === null ? findings : findings.filter((finding) => finding[key] === value);
  const severity = kept('severity', pick.severity).length > 0 ? pick.severity : null;
  const inSeverity = kept('severity', severity);
  const check = inSeverity.some((finding) => finding.check === pick.check) ? pick.check : null;
  const checkNames = [...new Set(inSeverity.map((finding) => finding.check))].sort();
  return {
    severity,
    check,
    shown: inSeverity.filter((finding) => check === null || finding.check === check),
    severities: severityCounts(kept('check', check)).map((entry) => ({
      id: entry.severity,
      label: entry.severity,
      count: entry.count,
    })),
    checks: checkNames.map((name) => ({
      id: name,
      label: name,
      count: inSeverity.filter((finding) => finding.check === name).length,
    })),
  };
}

/** Where a finding is, without repeating the area it is listed under. */
export const findingLocation = ({ file, line, chunk }: NightSuggestionEntry): string => {
  const path = file.startsWith(`${chunk}/`) ? file.slice(chunk.length + 1) : file;
  return line ? `${path}:${line}` : path;
};

const noon = (day: string): string => `${day}T12:00:00`;

/** The day of a finding from an earlier review than the last one. */
export const foundEarlier = (finding: NightSuggestionEntry, reportDate: string): string | null =>
  finding.date === reportDate ? null : formatWhen(noon(finding.date));

export function shiftState(status: NightStatus): string {
  if (!status.enabled) return 'Off for this project';
  return status.pausedUntil === null ? 'On' : 'Paused until the next reset';
}

export function shiftFigures(
  status: NightStatus | null,
  report: NightReportGroup | undefined,
  health: NightHealthMap | undefined,
): Figure[] {
  const reviews = (health?.chunks ?? []).flatMap((chunk) => chunk.lastReviewedAt ?? []).sort();
  const last = reviews.at(-1) ?? (report ? noon(report.date) : null);
  return [
    ...(status ? [{ label: 'Status', value: shiftState(status) }] : []),
    { label: 'Last review', value: last ? formatWhen(last) : 'never' },
    ...(report && report.passCount > 0
      ? [
          { label: 'Passes', value: String(report.passCount) },
          { label: 'Cost', value: `$${report.costUsd.toFixed(2)}` },
        ]
      : []),
  ];
}
