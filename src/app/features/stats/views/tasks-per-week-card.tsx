import { EmptyState, Progress } from '@dendelion/folk-ui';
import { color } from '@dendelion/folk-ui/tokens';
import { WEEKS_SHOWN } from '@/core/stats-window';
import type { ProjectStats } from '@/types/index';
import { StatCard, StatRow } from './stat-card';

export interface TasksPerWeekCardProps {
  tasksPerWeek: ProjectStats['tasksPerWeek'];
}

export const TasksPerWeekCard = ({ tasksPerWeek }: TasksPerWeekCardProps) => {
  const weeks = tasksPerWeek.slice(-WEEKS_SHOWN);
  const max = Math.max(1, ...weeks.map((w) => w.count));
  return (
    <StatCard title="Tasks per week">
      {weeks.length === 0 && <EmptyState message="No tasks run yet." />}
      {weeks.map((week) => (
        <div key={week.week} className="flex flex-col gap-1">
          <StatRow label={week.week} value={week.count} />
          <Progress value={week.count} max={max} color={color.accentAmber} height={4} />
        </div>
      ))}
    </StatCard>
  );
};
