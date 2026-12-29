import { useMatchRoute, useNavigate, useParams } from '@tanstack/react-router';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import { DocResults } from '../docs/doc-results';
import styles from '../docs/docs.module.css';
import { useDocsScreen } from '../hooks/use-docs-screen';
import { useProjectName } from '../hooks/use-project-name';
import { BackHeader } from '../shell/back-header';
import { formatWhen } from '../shell/dates';
import { LATEST_RELEASES } from '../shell/docs-model';
import { PageControls } from '../shell/page-controls';
import { docPath, RELEASES_PATH, SCREEN_PATHS, WIDE_QUERY } from '../shell/screens';
import { Button } from '../ui/button';
import { Field } from '../ui/form';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { LoadError } from '../ui/load-error';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Split } from '../ui/split';
import { DocColumn } from './doc-column';
import { ReleasesColumn } from './releases-column';

export const DocsPage = () => {
  const screen = useDocsScreen();
  const projectName = useProjectName();
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  const { doc } = useParams({ strict: false }) as { doc?: string };
  const releases = useMatchRoute()({ to: RELEASES_PATH }) !== false;
  const versions = screen.releaseVersions;
  const open = (name: string, id = '') =>
    void navigate({ to: docPath(name), hash: id || undefined });
  const openReleases = (version?: string) => void navigate({ to: RELEASES_PATH, hash: version });

  const latest = wide ? (
    <aside className={styles.group} aria-label="Latest releases">
      <ListLabel>Latest releases</ListLabel>
      <Rows>
        {versions.slice(0, LATEST_RELEASES).map((version) => {
          const date = screen.releaseDates.get(version);
          return (
            <ListRow
              key={version}
              title={version}
              trailing={
                date ? (
                  <Hand size="xs" color="inkSoft">
                    {formatWhen(date)}
                  </Hand>
                ) : undefined
              }
              accessibilityLabel={`Open release ${version}`}
              onPress={() => openReleases(version)}
            />
          );
        })}
      </Rows>
      <Button
        label={`All ${versions.length} releases`}
        variant="ghost"
        size="sm"
        onPress={() => openReleases()}
        className={styles.allReleases}
      />
    </aside>
  ) : (
    <div className={styles.group}>
      <ListLabel>Release notes</ListLabel>
      <ListRow
        title="Releases"
        detail={`${versions.length} so far, newest first`}
        accessibilityLabel="Open the releases"
        onPress={() => openReleases()}
      />
    </div>
  );

  const docRows = (
    <div className={styles.group}>
      <ListLabel>In this repository</ListLabel>
      {screen.docs.length === 0 ? (
        <div className={styles.note}>
          <Hand size="sm" color="inkSoft">
            No README, USAGE, MAIN, CHANGELOG or LICENSE file at the project root yet.
          </Hand>
        </div>
      ) : (
        <Rows>
          {screen.docs.map(({ name, title, lead }) => (
            <ListRow
              key={name}
              title={title}
              detail={
                lead ? (
                  <Hand size="sm" color="inkSoft" className={styles.lead}>
                    {lead}
                  </Hand>
                ) : undefined
              }
              trailing={
                title === name ? undefined : (
                  <Hand size="xs" color="inkFaint">
                    {name}
                  </Hand>
                )
              }
              accessibilityLabel={`Open ${name}`}
              onPress={() => open(name)}
            />
          ))}
        </Rows>
      )}
    </div>
  );

  const list = (
    <div className={styles.page}>
      <BackHeader
        onBack={() => void navigate({ to: SCREEN_PATHS.projects })}
        label={projectName ?? 'Docs'}
      />
      <div className={styles.content}>
        <PageControls
          actions={
            <Field
              type="search"
              label="Search docs"
              value={screen.query}
              onChange={screen.setQuery}
              placeholder="Search docs…"
            />
          }
        />
        {screen.load === 'loading' ? <SkeletonRows /> : null}
        {screen.load === 'unreachable' ? (
          <LoadError line="Couldn't load the docs." onRetry={screen.reload} />
        ) : null}
        {screen.load === 'ready' ? (
          <div className={versions.length > 0 ? styles.columns : styles.main}>
            {wide && versions.length > 0 ? latest : null}
            <div className={styles.main}>
              {screen.query.trim() ? (
                <DocResults matches={screen.matches} query={screen.query} onOpen={open} />
              ) : (
                docRows
              )}
            </div>
            {!wide && versions.length > 0 && !screen.query.trim() ? latest : null}
          </div>
        ) : null}
      </div>
    </div>
  );

  const detail = releases ? (
    <ReleasesColumn screen={screen} />
  ) : doc ? (
    <DocColumn name={doc} screen={screen} />
  ) : null;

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
