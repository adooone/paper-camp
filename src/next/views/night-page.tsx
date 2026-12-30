import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import { useNightScreen } from '../hooks/use-night-screen';
import { useProjectName } from '../hooks/use-project-name';
import { ChunkGroup } from '../night/chunk-group';
import styles from '../night/night.module.css';
import { FiguresPanel } from '../queue/figures-panel';
import { BackHeader } from '../shell/back-header';
import { byChunk, filterFindings, type NightPick, shiftFigures } from '../shell/night-model';
import { openDesk } from '../shell/open-desk';
import { SCREEN_PATHS, WIDE_QUERY } from '../shell/screens';
import { healthMeaning, reviewedLine } from '../shell/stats-model';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/empty-state';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { LoadError } from '../ui/load-error';
import { SideFilter } from '../ui/side-filter';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Stamp } from '../ui/stamp';
import { Switch } from '../ui/switch';

const CLASSIC_SETTINGS = '/project/settings/night';

export const NightPage = () => {
  const { load, report, health, status, switching, setEnabled, reload } = useNightScreen();
  const projectName = useProjectName();
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  const [pick, setPick] = useState<NightPick>({ severity: null, check: null });
  const findings = report?.findings ?? [];
  const filters = filterFindings(findings, wide ? pick : { severity: null, check: null });
  const areas = health?.chunks ?? [];

  const shift = (
    <FiguresPanel title="Night shift" figures={shiftFigures(status, report, health)}>
      {status ? (
        <>
          <div className={styles.toggle}>
            <Hand size="sm">Review this project</Hand>
            <Switch
              label="Review this project at night"
              value={status.enabled}
              onChange={setEnabled}
              disabled={switching}
            />
          </div>
          <Hand size="xs" color="inkSoft">
            {status.enabled && findings.length > 0
              ? 'The next review waits until the open findings are handled.'
              : status.enabled
                ? 'Reviews run while the machine is idle.'
                : 'It reviews one project at a time. Turning it on here turns it off elsewhere on this machine.'}
          </Hand>
        </>
      ) : null}
      <Button
        label="Choose checks"
        accessibilityLabel="Choose checks in the classic settings"
        variant="ghost"
        size="sm"
        onPress={() => openDesk(CLASSIC_SETTINGS)}
        className={styles.settings}
      />
    </FiguresPanel>
  );

  const none = (
    <>
      <EmptyState
        title="No open findings"
        line={
          status && !status.enabled
            ? 'Nothing new will come in while the night shift is off for this project.'
            : 'The night shift has nothing for you to look at.'
        }
      />
      {areas.length > 0 ? (
        <section className={styles.group} aria-label="Areas to review">
          <ListLabel
            trailing={
              <Hand size="xs" color="inkSoft">
                out of 100
              </Hand>
            }
          >
            Areas most in need of a review
          </ListLabel>
          <Rows>
            {areas.map((area) => (
              <ListRow
                key={area.path}
                title={area.path}
                detail={reviewedLine(area)}
                trailing={<Stamp meaning={healthMeaning(area.score)}>{String(area.score)}</Stamp>}
              />
            ))}
          </Rows>
        </section>
      ) : null}
    </>
  );

  return (
    <div className={styles.page}>
      <BackHeader
        onBack={() => void navigate({ to: SCREEN_PATHS.projects })}
        label={projectName ?? 'Night report'}
      />
      <div className={styles.content}>
        {load === 'loading' ? <SkeletonRows /> : null}
        {load === 'unreachable' ? (
          <LoadError line="Couldn't load the night report." onRetry={reload} />
        ) : null}
        {load === 'ready' ? (
          <div className={styles.columns}>
            {wide ? (
              <div className={styles.side}>
                {shift}
                <SideFilter
                  title="Severity"
                  label="Filter by severity"
                  clearHint="Show every severity"
                  options={filters.severities}
                  current={filters.severity}
                  onSelect={(severity) => setPick({ ...pick, severity })}
                  narrow="all"
                />
                <SideFilter
                  title="Check"
                  label="Filter by check"
                  clearHint="Show every check"
                  options={filters.checks}
                  current={filters.check}
                  onSelect={(check) => setPick({ ...pick, check })}
                  narrow="all"
                />
              </div>
            ) : null}
            <div className={styles.main}>
              {report && findings.length > 0
                ? byChunk(filters.shown).map((group) => (
                    <ChunkGroup
                      key={group.chunk}
                      group={group}
                      reportDate={report.date}
                      whole={filters.severity === null && filters.check === null}
                    />
                  ))
                : none}
              {wide ? null : shift}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
