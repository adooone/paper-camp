import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import type { GitStashEntry } from '@/types/index';
import { CommitSheet } from '../git/commit-sheet';
import styles from '../git/git.module.css';
import { StashSheet } from '../git/stash-sheet';
import { SyncSheet } from '../git/sync-sheet';
import { useGitScreen } from '../hooks/use-git-screen';
import { useProjectName } from '../hooks/use-project-name';
import { FiguresPanel } from '../queue/figures-panel';
import { BackHeader } from '../shell/back-header';
import {
  ACTION_BUSY,
  ACTION_IDLE,
  branchFigures,
  commitFacts,
  conflictsFirst,
  describeDivergence,
  describeEntryStatus,
  describeSync,
  type GitAction,
  hygieneStamp,
  splitPath,
  stashAge,
  stashTitle,
  syncNeedsAsking,
  syncStamp,
} from '../shell/git-model';
import { PageControls } from '../shell/page-controls';
import { relativeDay } from '../shell/repo-status';
import { ideaPath, SCREEN_PATHS, WIDE_QUERY } from '../shell/screens';
import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { LoadError } from '../ui/load-error';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Stamp } from '../ui/stamp';

const CHANGES_SHOWN = 15;

export const GitPage = () => {
  const screen = useGitScreen();
  const projectName = useProjectName();
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  const [allChanges, setAllChanges] = useState(false);
  const [asking, setAsking] = useState(false);
  const [stash, setStash] = useState<GitStashEntry | null>(null);
  const { repo, running, outcome } = screen;
  const entries = conflictsFirst(repo?.entries ?? []);
  const shown = allChanges ? entries : entries.slice(0, CHANGES_SHOWN);
  const press = (action: GitAction) => {
    if (action === 'sync' && repo && syncNeedsAsking(repo.branch, repo.entries.length)) {
      setAsking(true);
      return;
    }
    screen.run(action);
  };
  const openDiff = (path: string) => {
    screen.revealDiff(path);
    void navigate({ to: SCREEN_PATHS.diff, hash: path });
  };
  const busyLabel = (action: GitAction) =>
    running === action ? ACTION_BUSY[action] : ACTION_IDLE[action];
  const actionButton = (action: GitAction, variant: 'primary' | 'secondary' = 'primary') => (
    <Button
      label={busyLabel(action)}
      variant={variant}
      size={wide ? 'sm' : undefined}
      onPress={() => press(action)}
      disabled={running !== null}
    />
  );

  const actions = repo ? (
    <PageControls
      actions={
        <div className={styles.actions}>
          {wide ? actionButton('sync', 'secondary') : null}
          {repo.diverged ? actionButton('fix-divergence') : null}
          {repo.behind > 0 && !repo.diverged ? actionButton('pull') : null}
          {repo.ahead > 0 && !repo.diverged ? actionButton('push') : null}
          {wide ? null : actionButton('sync', 'secondary')}
        </div>
      }
    />
  ) : null;

  const notes = repo ? (
    <>
      {repo.diverged && !outcome ? (
        <div className={styles.note}>
          <Hand size="sm" color="inkSoft">
            {describeDivergence(repo, repo.entries.length)}
          </Hand>
        </div>
      ) : null}
      {outcome ? (
        <div className={styles.note} role="status">
          <Hand size="sm" color={outcome.ok ? 'good' : 'danger'}>
            {outcome.message}
          </Hand>
          {outcome.conflictedFiles?.map((path) => (
            <Hand key={path} size="xs" font="mono">
              {path}
            </Hand>
          ))}
          {outcome.conflictPrompt ? (
            <Button
              label={screen.handingOff ? 'Launching…' : 'Hand it to an agent'}
              variant="secondary"
              size="sm"
              disabled={screen.handingOff || running !== null}
              onPress={() => screen.handOff(outcome.conflictPrompt ?? '')}
            />
          ) : null}
        </div>
      ) : null}
    </>
  ) : null;

  const stashes =
    repo && repo.stashes.length > 0 ? (
      <section className={styles.list} aria-label="Stashes">
        <ListLabel>Stashes</ListLabel>
        <Rows>
          {repo.stashes.map((entry) => (
            <ListRow
              key={entry.index}
              title={stashTitle(entry)}
              eyebrow={`stash@{${entry.index}} · ${stashAge(entry.ageDays)}`}
              accessibilityLabel={`Look inside stash ${entry.index}`}
              onPress={() => setStash(entry)}
            />
          ))}
        </Rows>
      </section>
    ) : null;

  const changes = repo ? (
    <section className={styles.list} aria-label="Changes">
      <ListLabel
        trailing={
          entries.length > 0 ? (
            <span className={styles.headSide}>
              <Stamp meaning="running">{String(entries.length)}</Stamp>
              <Button
                label="Commit all…"
                size="xs"
                onPress={screen.openCommit}
                disabled={running !== null}
              />
            </span>
          ) : undefined
        }
      >
        Changes
      </ListLabel>
      {entries.length === 0 ? (
        <Rows>
          <ListRow
            title={
              <Hand size="sm" color="inkSoft">
                The working tree is clean.
              </Hand>
            }
          />
        </Rows>
      ) : (
        <Rows>
          {shown.map((entry) => {
            const stamp = describeEntryStatus(entry);
            const { name, folder } = splitPath(entry.path);
            const renamed = entry.renameSource ? `from ${entry.renameSource}` : undefined;
            return (
              <ListRow
                key={entry.path}
                title={
                  <Hand size="sm" font="mono" numberOfLines={1}>
                    {wide ? name : entry.path}
                  </Hand>
                }
                detail={renamed ?? (wide ? folder : undefined)}
                accessibilityLabel={`Open the diff of ${entry.path}`}
                onPress={() => openDiff(entry.path)}
                trailing={<Stamp meaning={stamp.meaning}>{stamp.label}</Stamp>}
              />
            );
          })}
        </Rows>
      )}
      {entries.length > CHANGES_SHOWN ? (
        <Button
          label={allChanges ? 'Show fewer' : `Show all ${entries.length}`}
          variant="secondary"
          size="sm"
          onPress={() => setAllChanges((value) => !value)}
          className={styles.more}
        />
      ) : null}
    </section>
  ) : null;

  const commits =
    screen.commits.length > 0 ? (
      <section className={styles.list} aria-label="Recent commits">
        <ListLabel>Recent commits</ListLabel>
        <Rows>
          {screen.commits.map((commit) => {
            const { ideaId } = commit;
            const day = relativeDay(commit.date);
            const facts = commitFacts(commit);
            return (
              <ListRow
                key={commit.hash}
                title={commit.subject}
                eyebrow={wide ? day : [facts, day].filter(Boolean).join(' · ')}
                detail={wide ? facts : undefined}
                accessibilityLabel={ideaId ? `${commit.subject}, open ${ideaId}` : undefined}
                onPress={ideaId ? () => void navigate({ to: ideaPath(ideaId) }) : undefined}
                trailing={
                  <>
                    {commit.tags.map((tag) => (
                      <Stamp key={tag} meaning="done">
                        {tag}
                      </Stamp>
                    ))}
                    {commit.pushed ? null : <Stamp meaning="parked">local</Stamp>}
                  </>
                }
                muted={commit.pushed}
              />
            );
          })}
        </Rows>
        {screen.hasMoreCommits ? (
          <Button
            label={screen.loadingMoreCommits ? 'Loading…' : 'Show more'}
            accessibilityLabel="Show more commits"
            variant="secondary"
            size="sm"
            disabled={screen.loadingMoreCommits}
            onPress={screen.moreCommits}
            className={styles.more}
          />
        ) : null}
      </section>
    ) : screen.commitsFailed && repo ? (
      <LoadError line="Couldn't read the commits." onRetry={() => void screen.reload()} />
    ) : null;

  return (
    <div className={styles.page}>
      <BackHeader
        onBack={() => void navigate({ to: SCREEN_PATHS.projects })}
        label={projectName ?? 'Git'}
      />
      <div className={styles.content}>
        {screen.load === 'loading' ? <SkeletonRows /> : null}
        {screen.load === 'unreachable' ? (
          <LoadError line="Couldn't reach the daemon." onRetry={() => void screen.reload()} />
        ) : null}
        {repo ? (
          <div className={styles.columns}>
            {wide ? (
              <aside className={styles.column}>
                {actions}
                <FiguresPanel title="Branch" figures={branchFigures(repo)} />
                {stashes}
              </aside>
            ) : (
              <div className={styles.list}>
                <ListLabel
                  trailing={
                    hygieneStamp(repo.hygiene).meaning === 'done' ? undefined : (
                      <Stamp meaning={hygieneStamp(repo.hygiene).meaning}>
                        {hygieneStamp(repo.hygiene).label}
                      </Stamp>
                    )
                  }
                >
                  Branch
                </ListLabel>
                <ListRow
                  title={repo.branch || '(detached)'}
                  detail={describeSync(repo)}
                  trailing={
                    syncStamp(repo).meaning === 'done' ? undefined : (
                      <Stamp meaning={syncStamp(repo).meaning}>{syncStamp(repo).label}</Stamp>
                    )
                  }
                />
                {actions}
                {notes}
              </div>
            )}
            <div className={styles.column}>
              {wide ? notes : null}
              {changes}
              {wide ? null : stashes}
              {commits}
            </div>
          </div>
        ) : null}
      </div>

      <CommitSheet
        visible={screen.committing}
        entries={repo?.entries ?? []}
        onClose={screen.closeCommit}
        suggest={screen.suggest}
        commit={screen.commit}
      />
      <SyncSheet
        visible={asking}
        branch={repo?.branch ?? ''}
        changed={repo?.entries.length ?? 0}
        onClose={() => setAsking(false)}
        onSync={() => {
          setAsking(false);
          screen.run('sync');
        }}
      />
      <StashSheet stash={stash} onClose={() => setStash(null)} />
    </div>
  );
};
