import { useNavigate } from '@tanstack/react-router';
import { CommitSheet } from '../git/commit-sheet';
import styles from '../git/git.module.css';
import { useGitScreen } from '../hooks/use-git-screen';
import { useProjectName } from '../hooks/use-project-name';
import { BackHeader } from '../shell/back-header';
import {
  ACTION_BUSY,
  ACTION_IDLE,
  commitEyebrow,
  describeDivergence,
  describeEntryStatus,
  describeSync,
  type GitAction,
  hygieneStamp,
  syncStamp,
} from '../shell/git-model';
import { relativeDay } from '../shell/repo-status';
import { SCREEN_PATHS } from '../shell/screens';
import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { Stamp } from '../ui/stamp';

export const GitPage = () => {
  const screen = useGitScreen();
  const projectName = useProjectName();
  const navigate = useNavigate();
  const { repo, running, outcome } = screen;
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
      onPress={() => screen.run(action)}
      disabled={running !== null}
    />
  );

  return (
    <div className={styles.page}>
      <BackHeader
        onBack={() => void navigate({ to: SCREEN_PATHS.projects })}
        label={projectName ?? 'Git'}
      />
      <div className={styles.content}>
        <div className={styles.column}>
          {screen.load === 'loading' ? (
            <div className={styles.note}>
              <Hand size="sm" color="inkSoft">
                Asking the daemon about the repository…
              </Hand>
            </div>
          ) : null}
          {screen.load === 'unreachable' ? (
            <div className={styles.note}>
              <Hand size="sm" color="inkSoft">
                Couldn't reach the daemon.
              </Hand>
              <Button
                label="Try again"
                variant="secondary"
                size="sm"
                onPress={() => void screen.reload()}
                className={styles.inline}
              />
            </div>
          ) : null}

          {repo ? (
            <>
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
                <div className={styles.actions}>
                  {repo.diverged ? actionButton('fix-divergence') : null}
                  {repo.behind > 0 && !repo.diverged ? actionButton('pull') : null}
                  {repo.ahead > 0 && !repo.diverged ? actionButton('push') : null}
                  {actionButton('sync', 'secondary')}
                </div>
                {repo.diverged && !outcome ? (
                  <div className={styles.note}>
                    <Hand size="sm" color="inkSoft">
                      {describeDivergence(repo, repo.entries.length)}
                    </Hand>
                  </div>
                ) : null}
                {outcome ? (
                  <div className={styles.note}>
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
              </div>

              <div className={styles.list}>
                <ListLabel
                  trailing={
                    repo.entries.length > 0 ? (
                      <span className={styles.headSide}>
                        <Stamp meaning="running">{String(repo.entries.length)}</Stamp>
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
                {repo.entries.length === 0 ? (
                  <div className={styles.note}>
                    <Hand size="sm" color="inkSoft">
                      The working tree is clean.
                    </Hand>
                  </div>
                ) : (
                  <Rows>
                    {repo.entries.map((entry) => {
                      const stamp = describeEntryStatus(entry);
                      return (
                        <ListRow
                          key={entry.path}
                          title={
                            <Hand size="sm" font="mono" numberOfLines={1}>
                              {entry.path}
                            </Hand>
                          }
                          detail={entry.renameSource ? `from ${entry.renameSource}` : undefined}
                          accessibilityLabel={`Open the diff of ${entry.path}`}
                          onPress={() => openDiff(entry.path)}
                          trailing={<Stamp meaning={stamp.meaning}>{stamp.label}</Stamp>}
                        />
                      );
                    })}
                  </Rows>
                )}
              </div>

              {repo.stashes.length > 0 ? (
                <div className={styles.list}>
                  <ListLabel>Stashes</ListLabel>
                  <Rows>
                    {repo.stashes.map((stash) => (
                      <ListRow
                        key={stash.index}
                        title={stash.message}
                        eyebrow={
                          stash.own
                            ? `stash@{${stash.index}} · the daemon's`
                            : `stash@{${stash.index}}`
                        }
                      />
                    ))}
                  </Rows>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        <div className={styles.column}>
          {screen.commits.length > 0 ? (
            <div className={styles.list}>
              <ListLabel>Recent commits</ListLabel>
              <Rows>
                {screen.commits.map((commit) => (
                  <ListRow
                    key={commit.hash}
                    title={commit.subject}
                    eyebrow={commitEyebrow([
                      commit.prefix,
                      commit.ideaId,
                      relativeDay(commit.date),
                    ])}
                    trailing={commit.pushed ? undefined : <Stamp meaning="parked">local</Stamp>}
                    muted={commit.pushed}
                  />
                ))}
              </Rows>
            </div>
          ) : null}
        </div>
      </div>

      <CommitSheet
        visible={screen.committing}
        entries={repo?.entries ?? []}
        onClose={screen.closeCommit}
        suggest={screen.suggest}
        commit={screen.commit}
      />
    </div>
  );
};
