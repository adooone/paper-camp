import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { BatchPreviewItem } from '@/app/services/batch-api';
import type { QueueScreenState } from '../hooks/use-queue-screen';
import { QueuePage } from './queue-page';

const useQueueScreen = vi.hoisted(() => vi.fn());

vi.mock('../hooks/use-queue-screen', () => ({ useQueueScreen }));
vi.mock('../hooks/use-project-name', () => ({ useProjectName: () => 'demo' }));
vi.mock('@/app/hooks/use-media-query', () => ({ useMediaQuery: () => true }));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }));

const item: BatchPreviewItem = {
  id: 'IDEA-1',
  title: 'First idea',
  readiness: { ready: true },
  phaseCount: 2,
  costEstimateUsd: 1.5,
};

const renderPage = (state: Partial<QueueScreenState>) => {
  useQueueScreen.mockReturnValue({ picked: new Set(['IDEA-1']), preview: null, ...state });
  return renderToStaticMarkup(<QueuePage />);
};

describe('QueuePage', () => {
  it('offers a retry when the order could not be loaded', () => {
    const html = renderPage({ load: 'unreachable' });
    expect(html).toContain('Couldn&#x27;t load the run order.');
    expect(html).toContain('Try again');
  });

  it('sums up the run beside the order', () => {
    const preview = {
      order: [item],
      backlog: [],
      readyCount: 1,
      git: { level: 'dirty', dirty: true },
    } as unknown as QueueScreenState['preview'];
    const html = renderPage({ load: 'ready', preview });
    expect(html).toContain('aria-label="This run"');
    expect(html).toContain('~$1.50');
    expect(html).toContain('Uncommitted changes');
  });
});
