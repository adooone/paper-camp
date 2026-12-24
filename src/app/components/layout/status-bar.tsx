import { RefreshButton, useRefreshAll } from '@/app/features/plans/actions/refresh-button';
import { useStatusBar } from '@/app/hooks/use-status-bar';
import { switchToNextDesk } from '@/app/services/desk-switch';
import { StatusBarCore } from './status-bar-core';

export const StatusBar = () => {
  const statusBar = useStatusBar();
  const { refresh, refreshing } = useRefreshAll();
  const trailing = <RefreshButton withText />;
  const trailingEntry = {
    id: 'refresh',
    label: refreshing ? 'Refreshing…' : 'Refresh data',
    disabled: refreshing,
    onSelect: refresh,
  };
  return (
    <StatusBarCore
      {...statusBar}
      onSwitchDesk={switchToNextDesk}
      trailing={trailing}
      trailingEntry={trailingEntry}
    />
  );
};
