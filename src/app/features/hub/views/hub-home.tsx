import { Button, Card, Page, PageTitle, Stamp } from '@dendelion/folk-ui';
import { surface } from '@dendelion/folk-ui/tokens';
import { useNavigate } from '@tanstack/react-router';
import { resolveCurrentProject } from '@/app/features/scope/current-project';
import { useProjectIdentity } from '@/app/hooks';
import { type HubProjectRow, totalLocalStateDrift } from '@/app/services/hub-machines';
import { useRuntimeConnection } from '@/app/services/runtime-connection';
import { AddMachineFooter } from '../components';
import { useHubMachines } from '../hooks';

const rowName = (row: HubProjectRow): string => row.label ?? row.packageName ?? row.slug;

export const HubHome = () => {
  const navigate = useNavigate();
  const { machines, openRow } = useHubMachines();
  const { projectName } = useProjectIdentity();
  const { runtimeUrl: currentRuntimeUrl } = useRuntimeConnection();
  const current = currentRuntimeUrl
    ? resolveCurrentProject(machines, currentRuntimeUrl, projectName ?? 'this project')
    : null;
  const driftTotal = totalLocalStateDrift(machines);
  const served = machines.filter((machine) => machine.projects.length > 0);

  return (
    <Page
      texture={{ texture: 'parchment' }}
      outline
      className="w-full max-w-md mx-auto flex flex-col gap-4"
    >
      <PageTitle className="flex items-center gap-2">
        <img src="/img/paper-logo.svg" alt="" className="h-[1cap]" />
        Paper Camp
      </PageTitle>
      {driftTotal > 0 && (
        <Stamp size="small" variant="warning">
          {driftTotal} local-state drift across all projects
        </Stamp>
      )}
      {served.map((machine) => (
        <Card
          key={machine.machineUrl}
          size="small"
          texture={surface.card}
          className="flex flex-col gap-1 text-left"
        >
          <p className="m-0 font-semibold">{machine.host}</p>
          <div className="flex flex-col items-stretch">
            {[...machine.projects]
              .sort((a, b) => rowName(a).localeCompare(rowName(b)))
              .map((row) => (
                <Button
                  key={row.runtimeUrl}
                  variant="ghost"
                  size="small"
                  className="justify-start"
                  onClick={() => openRow(row, machine.machineUrl)}
                >
                  {rowName(row)}
                </Button>
              ))}
          </div>
        </Card>
      ))}
      <AddMachineFooter />
      {current && (
        <Button variant="ghost" size="small" onClick={() => navigate({ to: '/' })}>
          Back to {current.project.label ?? current.project.slug}
        </Button>
      )}
    </Page>
  );
};
