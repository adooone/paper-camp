import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { FileDiffEntry } from '@/types/index';
import { DiffPage } from './diff-page';

const mocks = vi.hoisted(() => ({ screen: {} as unknown, wide: true }));

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => () => {},
  useRouterState: () => '',
}));
vi.mock('@/app/hooks/use-media-query', () => ({ useMediaQuery: () => mocks.wide }));
vi.mock('../hooks/use-diff-screen', () => ({ useDiffScreen: () => mocks.screen }));
vi.mock('../hooks/use-project-name', () => ({ useProjectName: () => 'paper-camp' }));

const file = (path: string, staged: boolean): FileDiffEntry => ({
  path,
  status: ' M',
  staged,
  binary: false,
  additions: 1,
  deletions: 1,
  contentKind: 'diff',
  patch: 'diff --git a/x b/x\nindex 1..2\n@@ -4 +4 @@ run()\n-old <b>\n+new\n',
});

const render = (files: FileDiffEntry[], wide = true) => {
  mocks.wide = wide;
  mocks.screen = {
    load: 'ready',
    files,
    groups: [{ dir: 'src/', entries: files }],
    staged: files.filter((entry) => entry.staged),
    current: files[0]?.path ?? null,
    isCollapsed: () => false,
    isPending: () => false,
  };
  return renderToStaticMarkup(<DiffPage />);
};

describe('DiffPage', () => {
  it('shows numbered, signed lines and none of the git preamble', () => {
    const html = render([file('src/a.ts', false)]);
    expect(html).toMatch(/data-line="4"[^>]*>− old &lt;b&gt;</);
    expect(html).toMatch(/data-line="4"[^>]*>\+ new</);
    expect(html).toContain('run()');
    expect(html).not.toContain('diff --git');
  });

  it('offers a commit only once something is staged', () => {
    expect(render([file('src/a.ts', false)])).not.toContain('Commit 1');
    expect(render([file('src/a.ts', true), file('src/b.ts', false)])).toContain('Commit 1…');
  });

  it('lists the files to jump to on a wide screen only', () => {
    const files = [file('src/a.ts', false)];
    expect(render(files)).toContain('aria-label="Changed files"');
    expect(render(files, false)).not.toContain('aria-label="Changed files"');
  });
});
