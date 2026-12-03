import { useToast } from '@dendelion/folk-ui';
import { useCallback, useState } from 'react';
import type { ServiceAction } from '@/app/components/stack-panel/services-group';
import type { ServicesClient } from '@/app/hooks/use-services-client';

export interface ServiceActionState {
  busy: boolean;
  act: (action: ServiceAction) => void;
}

export function useServiceAction(client: ServicesClient, name: string): ServiceActionState {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const act = useCallback(
    (action: ServiceAction) => {
      setBusy(true);
      client[action](name)
        .catch((error: Error) =>
          toast({
            title: `Failed to ${action} service`,
            description: error.message,
            variant: 'error',
          }),
        )
        .finally(() => setBusy(false));
    },
    [client, name, toast],
  );
  return { busy, act };
}
