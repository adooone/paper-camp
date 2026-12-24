import type { ReactElement, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NightSuggestionEntry } from '@/types/index';
import { ChunkDetail, runDismiss } from './chunk-detail';

const { toast, fixTask } = vi.hoisted(() => ({
  toast: vi.fn(),
  fixTask: { activeTask: undefined as unknown, launching: false, launchFix: vi.fn() },
}));

vi.mock('@dendelion/folk-ui', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useToast: () => ({ toast }),
}));
vi.mock('../hooks', () => ({ useFindingFixTask: () => fixTask }));

const finding = (overrides: Partial<NightSuggestionEntry> = {}): NightSuggestionEntry => ({
  date: '2026-09-10',
  check: 'bugs',
  chunk: 'src/core',
  file: 'src/core/a.ts',
  line: 12,
  commit: 'abc1234',
  severity: 'high',
  message: 'Off-by-one.',
  ...overrides,
});

type Props = { children?: ReactNode; onClick?: () => Promise<void>; disabled?: boolean };

function elements(node: ReactNode): ReactElement<Props>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const element = node as ReactElement<Props>;
  return [element, ...elements(element.props.children)];
}

const render = (findings: NightSuggestionEntry[]) =>
  elements(
    ChunkDetail({
      chunk: { date: '2026-09-10', chunk: 'src/core', findings, passCount: 2, costUsd: 0.1 },
    }),
  );

const fixAll = (tree: ReactElement<Props>[]) => {
  const button = tree.find((element) => element.props.onClick);
  if (!button?.props.onClick) throw new Error('no Fix all button');
  return { ...button.props, onClick: button.props.onClick };
};

beforeEach(() => {
  toast.mockReset();
  fixTask.launchFix.mockReset().mockResolvedValue(undefined);
  fixTask.activeTask = undefined;
});

describe('ChunkDetail', () => {
  it('lists the findings most severe first', () => {
    const messages = render([
      finding({ severity: 'normal', message: 'minor' }),
      finding({ severity: 'critical', message: 'urgent' }),
    ])
      .filter((element) => element.type === 'p')
      .map((element) => element.props.children);
    expect(messages).toEqual(['urgent', 'minor']);
  });

  it('launches the fix from Fix all', async () => {
    await fixAll(render([finding()])).onClick();
    expect(fixTask.launchFix).toHaveBeenCalledOnce();
    expect(toast).not.toHaveBeenCalled();
  });

  it('reports a launch that fails', async () => {
    fixTask.launchFix.mockRejectedValue(new Error('busy'));
    await fixAll(render([finding()])).onClick();
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Failed to launch the fix agent', variant: 'error' }),
    );
  });

  it('disables Fix all while a fix is running', () => {
    fixTask.activeTask = { status: 'running' };
    expect(fixAll(render([finding()])).disabled).toBe(true);
  });
});

describe('runDismiss', () => {
  it('stays in the dismissing state on success, since the row is about to go', async () => {
    const dismiss = vi.fn(async () => {});
    const setDismissing = vi.fn();
    await runDismiss(finding(), dismiss, { setDismissing, toast });
    expect(dismiss).toHaveBeenCalledWith(finding());
    expect(setDismissing.mock.calls).toEqual([[true]]);
  });

  it('reports a failure and re-enables the row', async () => {
    const setDismissing = vi.fn();
    await runDismiss(
      finding(),
      async () => {
        throw new Error('offline');
      },
      { setDismissing, toast },
    );
    expect(setDismissing.mock.calls).toEqual([[true], [false]]);
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: 'offline' }));
  });
});
