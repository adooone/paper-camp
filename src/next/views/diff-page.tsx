import { useNavigate, useRouterState } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import styles from '../diff/diff.module.css';
import { FileDiff } from '../diff/file-diff';
import { FileNav } from '../diff/file-nav';
import { CommitSheet } from '../git/commit-sheet';
import { useDiffScreen } from '../hooks/use-diff-screen';
import { useProjectName } from '../hooks/use-project-name';
import { useScrollSpy } from '../hooks/use-scroll-spy';
import { BackHeader } from '../shell/back-header';
import { diffSummary } from '../shell/diff-model';
import { PageControls } from '../shell/page-controls';
import { SCREEN_PATHS, WIDE_QUERY } from '../shell/screens';
import { Button } from '../ui/button';
import { chalkSurface } from '../ui/chalk-surface';
import { EmptyState } from '../ui/empty-state';
import { Hand } from '../ui/hand';
import { LoadError } from '../ui/load-error';
import { SkeletonRows } from '../ui/skeleton-rows';

export const DiffPage = () => {
  const screen = useDiffScreen();
  const projectName = useProjectName();
  const navigate = useNavigate();
  const file = useRouterState({ select: (state) => state.location.hash });
  const target = useRef<HTMLElement>(null);
  const reached = useRef('');
  const board = useRef<HTMLDivElement>(null);
  const wide = useMediaQuery(WIDE_QUERY);
  useScrollSpy(board, screen.files, screen.reach);
  const jump = (path: string) => {
    screen.expand(path);
    const sections = board.current?.querySelectorAll<HTMLElement>('[data-spy]') ?? [];
    Array.from(sections)
      .find((section) => section.dataset.spy === path)
      ?.scrollIntoView({ block: 'start' });
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: the target section exists only once the files are listed.
  useEffect(() => {
    if (!target.current || reached.current === file) return;
    reached.current = file;
    target.current.scrollIntoView({ block: 'start' });
  }, [file, screen.files]);

  return (
    <div className={styles.page}>
      <BackHeader
        onBack={() => void navigate({ to: SCREEN_PATHS.projects })}
        label={projectName ?? 'Diff'}
      />
      <div className={styles.content}>
        {screen.load === 'loading' ? <SkeletonRows /> : null}
        {screen.load === 'unreachable' ? (
          <LoadError
            line="Couldn't load the working-tree diff."
            onRetry={() => void screen.reload()}
          />
        ) : null}
        {screen.load === 'ready' && screen.files.length === 0 ? (
          <EmptyState
            title="Nothing to review"
            line="The working tree is clean."
            actionLabel="Open git"
            onAction={() => void navigate({ to: SCREEN_PATHS.git })}
          />
        ) : null}
        {screen.load === 'ready' && screen.files.length > 0 ? (
          <div className={styles.columns}>
            {wide ? (
              <FileNav groups={screen.groups} current={screen.current} onOpen={jump} />
            ) : null}
            <div className={styles.main}>
              <div className={styles.bar}>
                <Hand size="sm" color="inkSoft">
                  {diffSummary(screen.files)}
                </Hand>
                <PageControls
                  actions={
                    <div className={styles.actions}>
                      {wide ? (
                        <Button
                          label={screen.allHidden ? 'Show all' : 'Hide all'}
                          variant="ghost"
                          size="sm"
                          onPress={screen.toggleAllHidden}
                        />
                      ) : null}
                      <Button
                        label={screen.allStaged ? 'Unstage all' : 'Stage all'}
                        variant="secondary"
                        size="sm"
                        onPress={screen.toggleAll}
                        disabled={screen.bulkPending}
                      />
                      {screen.staged.length > 0 ? (
                        <Button
                          label={`Commit ${screen.staged.length}…`}
                          accessibilityLabel={`Commit ${screen.staged.length} staged`}
                          size="sm"
                          onPress={screen.openCommit}
                        />
                      ) : null}
                    </div>
                  }
                />
              </div>
              <div ref={board} className={wide ? styles.cards : `${styles.board} ${chalkSurface}`}>
                {screen.files.map((entry) => (
                  <FileDiff
                    key={entry.path}
                    sectionRef={entry.path === file ? target : undefined}
                    entry={entry}
                    collapsed={screen.isCollapsed(entry)}
                    pending={screen.isPending(entry.path)}
                    onToggleCollapsed={() => screen.toggleCollapsed(entry)}
                    onToggleStaged={() => screen.toggleStaged(entry)}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
      <CommitSheet
        visible={screen.committing}
        entries={screen.staged}
        scope="Only the staged files go into this commit, each one whole."
        onClose={screen.closeCommit}
        suggest={screen.suggest}
        commit={screen.commit}
      />
    </div>
  );
};
