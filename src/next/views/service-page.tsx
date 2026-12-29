import { useNavigate, useParams } from '@tanstack/react-router';
import { useCallback } from 'react';
import { serviceActions } from '@/app/components/stack-panel/services-group';
import { serviceFacts } from '@/app/features/activity/helpers';
import { useLiveLines } from '@/app/features/activity/hooks/use-live-lines';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import { type ServicesClient, useServicesClient } from '@/app/hooks/use-services-client';
import { fetchServiceLog } from '@/app/services/services-api';
import { serviceStatus } from '@/core/service-status';
import type { ServiceState } from '@/types/index';
import { useServiceAction } from '../hooks/use-service-action';
import { FiguresPanel } from '../queue/figures-panel';
import { BackHeader } from '../shell/back-header';
import { SCREEN_PATHS, servicePath, WIDE_QUERY } from '../shell/screens';
import { serviceUrl } from '../shell/service-url';
import { SERVICE_ACTION_LABEL, SERVICE_TONE_MEANING } from '../shell/stack-model';
import { Button } from '../ui/button';
import { DetailTitle } from '../ui/detail-title';
import { EmptyState } from '../ui/empty-state';
import { ChoiceChips } from '../ui/form';
import { Hand } from '../ui/hand';
import { KraftCard } from '../ui/kraft-card';
import { LineBoard } from '../ui/line-board';
import { SkeletonRows } from '../ui/skeleton-rows';
import { Stamp } from '../ui/stamp';
import styles from './service-page.module.css';

interface ServiceViewProps {
  service: ServiceState;
  client: ServicesClient;
}

function ServiceView({ service, client }: ServiceViewProps) {
  const { name } = service;
  const navigate = useNavigate();
  const { busy, act } = useServiceAction(client, name);
  const live = service.status === 'running' || service.status === 'stopping';
  const fetcher = useCallback(() => fetchServiceLog(name), [name]);
  const { lines, failed, retry } = useLiveLines(fetcher, live);
  const { word, tone } = serviceStatus(service);
  const wide = useMediaQuery(WIDE_QUERY);
  const facts = serviceFacts(service);
  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        {client.services.length > 1 ? (
          <ChoiceChips
            label="Service"
            options={client.services.map((entry) => ({ value: entry.name, label: entry.name }))}
            value={name}
            onChange={(next) => void navigate({ to: servicePath(next) })}
          />
        ) : null}
        <KraftCard>
          <div className={styles.head}>
            <DetailTitle>{name}</DetailTitle>
            <Stamp meaning={SERVICE_TONE_MEANING[tone]}>{word}</Stamp>
            {service.port ? (
              <a
                href={serviceUrl(service.port)}
                target="_blank"
                rel="noreferrer"
                className={styles.port}
              >
                :{service.port}
              </a>
            ) : null}
            <span className={styles.actions}>
              {serviceActions(service).map((action) => (
                <Button
                  key={action}
                  label={SERVICE_ACTION_LABEL[action]}
                  accessibilityLabel={`${SERVICE_ACTION_LABEL[action]} ${name}`}
                  variant={action === 'start' ? 'primary' : 'secondary'}
                  size="sm"
                  disabled={busy}
                  onPress={() => act(action)}
                />
              ))}
            </span>
          </div>
          {wide ? null : (
            <div className={styles.facts}>
              {facts.map((fact) => (
                <div key={String(fact.label)}>
                  <Hand size="xs" color="inkFaint">
                    {fact.label}
                  </Hand>
                  <Hand size="sm" font="mono">
                    {fact.value}
                  </Hand>
                </div>
              ))}
            </div>
          )}
        </KraftCard>
        <LineBoard
          key={name}
          lines={lines}
          failed={failed}
          live={live}
          label="Output"
          empty={live ? 'Waiting for the first output.' : 'No output recorded.'}
          onRetry={retry}
        />
      </div>
      {wide ? (
        <FiguresPanel
          title="Details"
          figures={facts.map(({ label, value }) => ({
            label: String(label),
            value: String(value),
          }))}
        />
      ) : null}
    </div>
  );
}

export const ServicePage = () => {
  const { name } = useParams({ strict: false }) as { name?: string };
  const client = useServicesClient();
  const navigate = useNavigate();
  const service = client.services.find((entry) => entry.name === name);
  const toLog = () => void navigate({ to: SCREEN_PATHS.log });
  return (
    <div className={styles.page}>
      <BackHeader onBack={toLog} label="Log" />
      <div className={styles.content}>
        {service ? <ServiceView service={service} client={client} /> : null}
        {!service && client.loading ? <SkeletonRows /> : null}
        {service || client.loading ? null : (
          <EmptyState
            title="Couldn't find this service"
            line="It is not declared on this project's desk."
            actionLabel="Back to the log"
            onAction={toLog}
          />
        )}
      </div>
    </div>
  );
};
