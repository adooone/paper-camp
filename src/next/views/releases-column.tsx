import { useNavigate, useRouterState } from '@tanstack/react-router';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useReleaseNotes } from '@/app/features/docs/hooks/use-release-notes';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import { linkedComponents } from '../chat/linked-components';
import { DocMarkdown } from '../docs/doc-markdown';
import { DocSheet } from '../docs/doc-sheet';
import styles from '../docs/docs.module.css';
import { useDocsNav } from '../hooks/use-docs-nav';
import type { DocsScreenState } from '../hooks/use-docs-screen';
import { useScrollSpy } from '../hooks/use-scroll-spy';
import { BackHeader } from '../shell/back-header';
import { formatWhen } from '../shell/dates';
import { RELEASES_PAGE_SIZE, releaseMarkdown } from '../shell/docs-model';
import { ideaPath, RELEASES_PATH, SCREEN_PATHS, WIDE_QUERY } from '../shell/screens';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';
import { Hand } from '../ui/hand';
import { LoadError } from '../ui/load-error';
import { SideNav } from '../ui/side-nav';
import { SkeletonRows } from '../ui/skeleton-rows';

interface ReleaseSheetProps {
  version: string;
  date?: string;
}

const ReleaseSheet = memo(function ReleaseSheet({ version, date }: ReleaseSheetProps) {
  const navigate = useNavigate();
  const notes = useReleaseNotes(version);
  const components = useMemo(
    () => linkedComponents((id) => void navigate({ to: ideaPath(id) })),
    [navigate],
  );
  return (
    <div data-spy={version}>
      <DocSheet title={version} note={date}>
        {notes.status === 'loading' ? <SkeletonRows count={2} /> : null}
        {notes.status === 'missing' || (notes.status === 'ready' && notes.sections.length === 0) ? (
          <Hand size="sm" color="inkSoft">
            No release notes recorded for {version}.
          </Hand>
        ) : null}
        {notes.status === 'ready' && notes.sections.length > 0 ? (
          <DocMarkdown components={components}>{releaseMarkdown(notes.sections)}</DocMarkdown>
        ) : null}
      </DocSheet>
    </div>
  );
});

export const ReleasesColumn = ({ screen }: { screen: DocsScreenState }) => {
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  const picked = useRouterState({ select: (state) => state.location.hash });
  const [shown, setShown] = useState(RELEASES_PAGE_SIZE);
  const [reached, setReached] = useState('');
  const { releaseVersions: versions, releasesLoad: load } = screen;
  const nav = useDocsNav(screen.docs, RELEASES_PATH, versions.length);
  // Each release is a slow read of its own, so an old one opens the list there, not all before it.
  const start = Math.max(0, versions.indexOf(picked));
  const end = Math.min(versions.length, start + shown);
  const body = useRef<HTMLDivElement>(null);
  useScrollSpy(body, `${versions.length}:${start}:${end}`, setReached);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another starting release is another page.
  useEffect(() => {
    setShown(RELEASES_PAGE_SIZE);
    setReached('');
    window.scrollTo({ top: 0 });
  }, [picked]);

  const when = (version: string) => {
    const date = screen.releaseDates.get(version);
    return date ? formatWhen(date) : undefined;
  };
  const current = reached || versions[start];

  return (
    <div className={styles.page}>
      <BackHeader onBack={() => void navigate({ to: SCREEN_PATHS.docs })} label="Docs" />
      <div className={styles.content}>
        {load === 'loading' ? <SkeletonRows /> : null}
        {load === 'unreachable' ? (
          <LoadError line="Couldn't load the releases." onRetry={screen.reload} />
        ) : null}
        {load === 'ready' && versions.length === 0 ? (
          <EmptyState title="No releases yet" line="Published versions will be listed here." />
        ) : null}
        {versions.length > 0 ? (
          <div className={styles.columns}>
            {wide ? (
              <SideNav
                label="Docs and versions"
                groups={[
                  nav,
                  {
                    title: 'Versions',
                    items: versions.map((version) => ({
                      id: version,
                      label: version,
                      trailing: when(version),
                      current: version === current,
                      onOpen: () => void navigate({ to: RELEASES_PATH, hash: version }),
                    })),
                  },
                ]}
              />
            ) : null}
            <div ref={body} className={styles.main}>
              {start > 0 ? (
                <div className={styles.centered}>
                  <Button
                    label={`Back to the newest (${start} newer)`}
                    variant="secondary"
                    size="sm"
                    onPress={() => void navigate({ to: RELEASES_PATH })}
                  />
                </div>
              ) : null}
              {versions.slice(start, end).map((version) => (
                <ReleaseSheet key={version} version={version} date={when(version)} />
              ))}
              {versions.length > end ? (
                <div className={styles.centered}>
                  <Button
                    label={`Show older releases (${versions.length - end})`}
                    variant="secondary"
                    size="sm"
                    onPress={() => setShown((count) => count + RELEASES_PAGE_SIZE)}
                  />
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
