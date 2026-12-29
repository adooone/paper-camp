import { useTaskOutput } from '@/app/features/activity/hooks/use-task-output';
import { RUN_OUTPUT_DAYS } from '@/core/run-rows';
import { Hand } from '../ui/hand';
import { LineBoard } from '../ui/line-board';

interface OutputBoardProps {
  taskId: string;
  live: boolean;
  expired?: boolean;
}

export function OutputBoard({ taskId, live, expired }: OutputBoardProps) {
  const { lines, failed, retry } = useTaskOutput(taskId, live);
  if (!live && !failed && !lines?.length) {
    return lines ? (
      <Hand size="sm" color="inkSoft">
        {expired
          ? `The output of this run is gone: it is kept for ${RUN_OUTPUT_DAYS} days.`
          : 'This run left no output.'}
      </Hand>
    ) : null;
  }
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
