import { useNavigate } from '@tanstack/react-router';
import { useMemo } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import { DocReader } from '../docs/doc-reader';
import styles from '../docs/docs.module.css';
import { useDocsNav } from '../hooks/use-docs-nav';
import type { DocsScreenState } from '../hooks/use-docs-screen';
import { BackHeader } from '../shell/back-header';
import { SCREEN_PATHS, WIDE_QUERY } from '../shell/screens';
import { EmptyState } from '../ui/empty-state';
import { LoadError } from '../ui/load-error';
import { SkeletonRows } from '../ui/skeleton-rows';

interface DocColumnProps {
  name: string;
  screen: DocsScreenState;
}

export const DocColumn = ({ name, screen }: DocColumnProps) => {
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  const { docs, load } = screen;
  const doc = docs.find((candidate) => candidate.name === name);
  const names = useMemo(() => docs.map((candidate) => candidate.name), [docs]);
  const nav = useDocsNav(docs, name, screen.releaseVersions.length);
  const toDocs = () => void navigate({ to: SCREEN_PATHS.docs });

  return (
    <div className={styles.page}>
      <BackHeader onBack={toDocs} label="Docs" />
      <div className={styles.content}>
        {load === 'loading' ? <SkeletonRows /> : null}
        {load === 'unreachable' ? (
          <LoadError line="Couldn't load the docs." onRetry={screen.reload} />
        ) : null}
        {load === 'ready' && !doc ? (
          <EmptyState
            title="Couldn't find this doc"
            line="It is no longer in the repository."
            actionLabel="Back to the docs"
            onAction={toDocs}
          />
        ) : null}
        {doc ? <DocReader key={name} doc={doc} names={names} nav={nav} wide={wide} /> : null}
      </div>
    </div>
  );
};
