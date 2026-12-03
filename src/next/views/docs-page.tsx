import { useMatchRoute, useNavigate, useParams } from '@tanstack/react-router';
import styles from '../docs/docs.module.css';
import { useDocsScreen } from '../hooks/use-docs-screen';
import { useProjectName } from '../hooks/use-project-name';
import { BackHeader } from '../shell/back-header';
import { resultsLine } from '../shell/docs-model';
import { docPath, RELEASES_PATH, SCREEN_PATHS } from '../shell/screens';
import { EmptyState } from '../ui/empty-state';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Split } from '../ui/split';
import { Stamp } from '../ui/stamp';
import { DocColumn } from './doc-column';
import { ReleasesColumn } from './releases-column';

const Chevron = () => (
  <Hand size="lg" color="inkFaint">
    ›
  </Hand>
);

export const DocsPage = () => {
  const screen = useDocsScreen();
  const projectName = useProjectName();
  const navigate = useNavigate();
  const searching = screen.query.trim() !== '';
  const { doc } = useParams({ strict: false }) as { doc?: string };
  const releases = useMatchRoute()({ to: RELEASES_PATH }) !== false;
  const open = (name: string) => () => void navigate({ to: docPath(name) });

  const list = (
    <div className={styles.page}>
      <BackHeader
        onBack={() => void navigate({ to: SCREEN_PATHS.projects })}
        label={projectName ?? 'Docs'}
      />
      <div className={styles.content}>
        {/* folk-ui's Input is a sketched field; the phone's search is a plain stroked input. */}
        <input
          type="search"
          value={screen.query}
          onChange={(event) => screen.setQuery(event.target.value)}
          placeholder="Search docs…"
          aria-label="Search docs"
          className={styles.search}
        />
        {screen.load === 'loading' ? <SkeletonRows /> : null}
        {screen.load === 'ready' && searching ? (
          screen.matches.length === 0 ? (
            <EmptyState
              title="No results"
              line={`Nothing in the docs matches "${screen.query.trim()}".`}
            />
          ) : (
            <div className={styles.group}>
              <ListLabel>{resultsLine(screen.matches.length, screen.query)}</ListLabel>
              <Rows>
                {screen.matches.map((match) => (
                  <ListRow
                    key={match.name}
                    title={match.name}
                    detail={match.snippet}
                    selected={match.name === doc}
                    accessibilityLabel={`Open ${match.name}`}
                    onPress={open(match.name)}
                  />
                ))}
              </Rows>
            </div>
          )
        ) : null}
        {screen.load === 'ready' && !searching ? (
          <>
            <div className={styles.group}>
              <ListLabel>Repo docs</ListLabel>
              {screen.docs.length === 0 ? (
                <div className={styles.note}>
                  <Hand size="sm" color="inkSoft">
                    No docs in the repository yet.
                  </Hand>
                </div>
              ) : null}
              {screen.docs.length > 0 ? (
                <Rows>
                  {screen.docs.map(({ name }) => (
                    <ListRow
                      key={name}
                      title={name}
                      trailing={<Chevron />}
                      selected={name === doc}
                      accessibilityLabel={`Open ${name}`}
                      onPress={open(name)}
                    />
                  ))}
                </Rows>
              ) : null}
            </div>
            <div className={styles.group}>
              <ListLabel>Release notes</ListLabel>
              <ListRow
                title="Releases"
                detail="Every release, newest first"
                trailing={
                  screen.releaseVersions.length > 0 ? (
                    <Stamp meaning="idle">{String(screen.releaseVersions.length)}</Stamp>
                  ) : (
                    <Chevron />
                  )
                }
                selected={releases}
                accessibilityLabel="Open the releases"
                onPress={() => void navigate({ to: RELEASES_PATH })}
              />
            </div>
          </>
        ) : null}
      </div>
    </div>
  );

  const detail = releases ? (
    <ReleasesColumn />
  ) : doc ? (
    <DocColumn name={doc} />
  ) : (
    <EmptyState title="Pick a doc" line="It opens here." />
  );

  return (
    <Split
      listLabel="Docs"
      detailLabel="Document"
      list={list}
      detail={detail}
      detailOpen={Boolean(doc) || releases}
    />
  );
};
