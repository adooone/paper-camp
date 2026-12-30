import { useNavigate } from '@tanstack/react-router';
import { useProjectName } from '../hooks/use-project-name';
import { useStatsScreen } from '../hooks/use-stats-screen';
import { FiguresPanel } from '../queue/figures-panel';
import { BackHeader } from '../shell/back-header';
import { formatDate } from '../shell/dates';
import { ideaPath, SCREEN_PATHS } from '../shell/screens';
import {
  agentFigures,
  chunkSignals,
  codeFigures,
  costLine,
  coverageNote,
  healthMeaning,
  ideaFigures,
  weekBars,
} from '../shell/stats-model';
import styles from '../stats/stats.module.css';
import { WeekBars } from '../stats/week-bars';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { LoadError } from '../ui/load-error';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Stamp } from '../ui/stamp';

export const StatsPage = () => {
  const screen = useStatsScreen();
  const projectName = useProjectName();
  const navigate = useNavigate();
  const { stats } = screen;
  const weeks = stats ? weekBars(stats) : [];
  const agent = stats ? agentFigures(stats) : [];
  const coverage = stats ? coverageNote(stats) : null;

  return (
    <div className={styles.page}>
      <BackHeader
        onBack={() => void navigate({ to: SCREEN_PATHS.projects })}
        label={projectName ?? 'Stats'}
      />
      <div className={styles.content}>
        {screen.load === 'loading' ? <SkeletonRows /> : null}
        {screen.load === 'unreachable' ? (
          <LoadError line="Couldn't load stats." onRetry={screen.reload} />
        ) : null}
        {stats ? (
          <div className={styles.columns}>
            <aside className={styles.side} aria-label="Totals">
              <FiguresPanel title="Ideas" figures={ideaFigures(stats)} />
              <FiguresPanel title="Code" figures={codeFigures(stats)}>
                {coverage ? (
                  <Hand size="xs" color="inkSoft">
                    {coverage}
                  </Hand>
                ) : null}
              </FiguresPanel>
              {agent.length > 0 ? <FiguresPanel title="Agent runs" figures={agent} /> : null}
              <div className={styles.note}>
                <Hand size="xs" color="inkFaint">
                  Counted {formatDate(stats.generatedAt)}
                </Hand>
              </div>
            </aside>
            <div className={styles.main}>
              <section className={styles.group} aria-label="Agent runs per week">
                <ListLabel>Agent runs per week</ListLabel>
                {weeks.length > 0 ? (
                  <WeekBars weeks={weeks} />
                ) : (
                  <div className={styles.note}>
                    <Hand size="sm" color="inkSoft">
                      No agent has run in this project yet.
                    </Hand>
                  </div>
                )}
              </section>
              {stats.mostExpensiveIdeas.length > 0 ? (
                <section className={styles.group} aria-label="Most expensive ideas">
                  <ListLabel>Most expensive ideas</ListLabel>
                  <Rows>
                    {stats.mostExpensiveIdeas.map((idea) => (
                      <ListRow
                        key={idea.planId}
                        eyebrow={idea.planId}
                        title={idea.planTitle}
                        trailing={
                          <Hand size="xs" color="inkSoft">
                            {costLine(idea)}
                          </Hand>
                        }
                        accessibilityLabel={`Open ${idea.planId}`}
                        onPress={() => void navigate({ to: ideaPath(idea.planId) })}
                      />
                    ))}
                  </Rows>
                </section>
              ) : null}
              {stats.nightHealth.chunks.length > 0 ? (
                <section className={styles.group} aria-label="Code health">
                  <ListLabel
                    trailing={
                      <Hand size="xs" color="inkSoft">
                        need for a review, out of 100
                      </Hand>
                    }
                  >
                    Code health
                  </ListLabel>
                  <Rows>
                    {stats.nightHealth.chunks.map((chunk) => (
                      <ListRow
                        key={chunk.path}
                        title={chunk.path}
                        detail={
                          <Hand size="sm" color="inkSoft">
                            {chunkSignals(chunk)}
                          </Hand>
                        }
                        trailing={
                          <Stamp meaning={healthMeaning(chunk.score)}>{String(chunk.score)}</Stamp>
                        }
                      />
                    ))}
                  </Rows>
                </section>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
