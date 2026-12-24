import { EmptyState, Progress } from '@dendelion/folk-ui';
import { color } from '@dendelion/folk-ui/tokens';
import { formatTokens } from '@/core/phase-run';
import { WEEKS_SHOWN } from '@/core/stats-window';
import type { ProjectStats } from '@/types/index';
import { StatCard, StatRow } from './stat-card';

export interface UsagePerWeekCardProps {
  usagePerWeek: ProjectStats['usagePerWeek'];
}

export const UsagePerWeekCard = ({ usagePerWeek }: UsagePerWeekCardProps) => {
  const weeks = usagePerWeek.slice(-WEEKS_SHOWN);
  const max = Math.max(1, ...weeks.map((w) => w.agentMinutes));
  return (
    <StatCard title="Usage per week">
      {weeks.length === 0 && <EmptyState message="No usage recorded yet." />}
      {weeks.map((week) => (
        <div key={week.week} className="flex flex-col gap-1">
          <StatRow label={week.week} value={`${week.agentMinutes}m`} />
          <Progress value={week.agentMinutes} max={max} color={color.accentAmber} height={4} />
          <span className="text-2xs opacity-50">
            {formatTokens(week.inputTokens)} in · {formatTokens(week.outputTokens)} out
          </span>
        </div>
      ))}
    </StatCard>
  );
};
