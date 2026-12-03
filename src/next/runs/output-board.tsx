import { useTaskOutput } from '@/app/features/activity/hooks/use-task-output';
import { LineBoard } from '../ui/line-board';

interface OutputBoardProps {
  taskId: string;
  live: boolean;
}

export function OutputBoard({ taskId, live }: OutputBoardProps) {
  const { lines, failed, retry } = useTaskOutput(taskId, live);
  return (
    <LineBoard
      lines={lines}
      failed={failed}
      live={live}
      label="Output"
      empty="No output yet."
      onRetry={retry}
    />
  );
}
