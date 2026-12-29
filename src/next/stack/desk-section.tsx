import { RefreshIcon, RunIcon, StopIcon } from '@dendelion/folk-ui';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { type ServiceAction, serviceActions } from '@/app/components/stack-panel/services-group';
import { formatLastRun } from '@/app/components/stack-panel/shared';
import { useCiRelease } from '@/app/hooks/use-ci-release';
import { type DeskDiscoveryState, useDeskDiscovery } from '@/app/hooks/use-desk-discovery';
import { type ServicesClient, useServicesClient } from '@/app/hooks/use-services-client';
import { serviceStatus } from '@/core/service-status';
import type { ServiceState } from '@/types/index';
import { useServiceAction } from '../hooks/use-service-action';
import { SCREEN_PATHS, servicePath } from '../shell/screens';
import { serviceUrl } from '../shell/service-url';
import { ciView, deskChangeLines, SERVICE_ACTION_LABEL } from '../shell/stack-model';
import { Button } from '../ui/button';
import { IconButton } from '../ui/icon-button';
import { Sheet } from '../ui/sheet';
import { ChalkCard, ChalkLabel, ToneDot } from './chalk';
import styles from './stack.module.css';

const ACTION_ICONS: Record<ServiceAction, ReactNode> = {
  start: <RunIcon />,
  stop: <StopIcon />,
  restart: <RefreshIcon />,
};

function ServiceRow({ service, client }: { service: ServiceState; client: ServicesClient }) {
  const navigate = useNavigate();
  const { busy, act } = useServiceAction(client, service.name);
  const { word, tone } = serviceStatus(service);
  return (
    <div className={styles.line}>
      <button
        type="button"
        aria-label={`Open ${service.name}`}
        onClick={() => void navigate({ to: servicePath(service.name) })}
        className={`${styles.line} ${styles.open}`}
      >
        <ToneDot tone={tone} label={word} />
        <span className={styles.lineName}>{service.name}</span>
      </button>
      {service.port ? (
        <a
          href={serviceUrl(service.port)}
          target="_blank"
          rel="noreferrer"
          className={`${styles.mono} ${styles.lineLink}`}
        >
          :{service.port}
        </a>
      ) : null}
      <span className={`${styles.mono} ${styles.word}`}>{word}</span>
      <span className={styles.lineActions}>
        {serviceActions(service).map((action) => (
          <IconButton
            key={action}
            icon={ACTION_ICONS[action]}
            label={`${SERVICE_ACTION_LABEL[action]} ${service.name}`}
            disabled={busy}
            onPress={() => act(action)}
          />
        ))}
      </span>
    </div>
  );
}

function ServicesBlock() {
  const client = useServicesClient();
  return (
    <section className={styles.section} aria-label="Services">
      <ChalkLabel>Services</ChalkLabel>
      <ChalkCard>
        {client.services.length > 0 ? (
          client.services.map((service) => (
            <ServiceRow key={service.name} service={service} client={client} />
          ))
        ) : (
          <span className={styles.muted}>No services declared.</span>
        )}
      </ChalkCard>
    </section>
  );
}

function CiBlock() {
  const { ci, loading, refresh } = useCiRelease();
  const navigate = useNavigate();
  const [refreshing, setRefreshing] = useState(false);
  const view = ciView(ci);
  const reload = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };
  return (
    <section className={styles.section} aria-label="CI and release">
      <ChalkLabel
        side={
          ci ? (
            <>
              <span className={styles.mono}>{formatLastRun(ci.fetchedAt)}</span>
              <Button
                label={refreshing ? 'Refreshing…' : 'Refresh'}
                accessibilityLabel="Refresh CI"
                variant="ghost"
                size="xs"
                disabled={refreshing}
                onPress={reload}
              />
            </>
          ) : undefined
        }
      >
        CI & release
      </ChalkLabel>
      <ChalkCard>
        {loading ? <span className={styles.muted}>Loading…</span> : null}
        {!loading && view.kind === 'none' ? (
          <span className={styles.muted}>No CI source declared.</span>
        ) : null}
        {view.kind === 'unavailable' ? (
          <span className={styles.muted}>GitHub unavailable.</span>
        ) : null}
        {view.kind === 'ready' ? (
          <>
            {view.runsUnreadable ? <span className={styles.muted}>couldn't read runs</span> : null}
            {!view.runsUnreadable && view.lines.length === 0 ? (
              <span className={styles.muted}>No recent runs on {view.branch}.</span>
            ) : null}
            {view.lines.map((line) => {
              const body = (
                <>
                  <ToneDot tone={line.tone} label={line.word} />
                  <span className={styles.lineName}>{line.name}</span>
                  <span className={styles.mono}>{line.word}</span>
                </>
              );
              if (line.opensSettings) {
                return (
                  <button
                    key={`${line.name}:${line.word}`}
                    type="button"
                    onClick={() => void navigate({ to: SCREEN_PATHS.settings })}
                    className={`${styles.line} ${styles.open}`}
                  >
                    {body}
                  </button>
                );
              }
              return line.href ? (
                <a
                  key={`${line.name}:${line.word}`}
                  href={line.href}
                  target="_blank"
                  rel="noreferrer"
                  title={line.tooltip}
                  className={`${styles.line} ${styles.lineLink}`}
                >
                  {body}
                </a>
              ) : (
                <div key={`${line.name}:${line.word}`} className={styles.line} title={line.tooltip}>
                  {body}
                </div>
              );
            })}
            {view.releaseUrl ? (
              <a
                href={view.releaseUrl}
                target="_blank"
                rel="noreferrer"
                className={`${styles.mono} ${styles.lineLink}`}
              >
                {view.version}
              </a>
            ) : (
              <span className={styles.mono}>{view.version}</span>
            )}
          </>
        ) : null}
      </ChalkCard>
    </section>
  );
}

function DiscoverBlock({ desk }: { desk: DeskDiscoveryState }) {
  const [applying, setApplying] = useState(false);
  const changes = desk.diff ? deskChangeLines(desk.diff) : [];
  const apply = async () => {
    if (!desk.proposal) return;
    setApplying(true);
    await desk
      .applyProposal(desk.proposal)
      .catch(() => undefined)
      .finally(() => setApplying(false));
  };
  return (
    <>
      <div className={styles.empty}>
        <span className={`${styles.muted} ${styles.wrap}`}>
          Desk isn't configured — scan the project for one-click checks and long-running services.
        </span>
        <Button
          label={desk.discovering ? 'Discovering…' : 'Discover from project'}
          size="sm"
          disabled={desk.discovering}
          onPress={desk.startDiscovery}
        />
      </div>
      <Sheet
        visible={desk.proposal !== null}
        onRequestClose={desk.cancelProposal}
        chalk
        label="Desk proposal"
      >
        <div className={styles.sheetBody}>
          <ChalkLabel>Proposed desk</ChalkLabel>
          {changes.length === 0 ? (
            <span className={styles.muted}>Nothing to change.</span>
          ) : (
            changes.map((line) => (
              <div key={line.key} className={styles.line}>
                <span className={styles.mono}>{line.mark}</span>
                <span className={styles.lineName}>{line.text}</span>
                <span className={styles.mono}>{line.area}</span>
              </div>
            ))
          )}
          <div className={styles.actions}>
            <Button label="Cancel" variant="secondary" size="sm" onPress={desk.cancelProposal} />
            <Button
              label={applying ? 'Applying…' : 'Apply'}
              size="sm"
              disabled={applying}
              onPress={apply}
            />
          </div>
        </div>
      </Sheet>
    </>
  );
}

export function DeskSection() {
  const desk = useDeskDiscovery();
  if (!desk.configLoaded) return <span className={styles.muted}>Loading desk…</span>;
  if (!desk.current) return <DiscoverBlock desk={desk} />;
  return (
    <>
      <ServicesBlock />
      <CiBlock />
    </>
  );
}
