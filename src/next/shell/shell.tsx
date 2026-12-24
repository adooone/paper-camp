import { Outlet } from '@tanstack/react-router';
import { switchToClassicDesk } from '@/app/services/desk-switch';
import { useShell } from '../hooks/use-shell';
import { useStackDock } from '../hooks/use-stack-dock';
import { StackPanel } from '../stack/stack-panel';
import { NavIsland } from '../ui/nav-island';
import { Paper } from '../ui/paper';
import { NAV_TABS } from './nav-tabs';
import { PageControlsProvider, useControlSlots } from './page-controls';
import { ProjectSwitcher } from './project-switcher';
import type { TabId } from './screens';
import styles from './shell.module.css';
import { Sidebar } from './sidebar';
import { StatusBar } from './status-bar';
import { TitleRow } from './title-row';

const isTab = (id: string): id is TabId => NAV_TABS.some((tab) => tab.id === id);

export function Shell() {
  const shell = useShell();
  const dock = useStackDock();
  const controls = useControlSlots();
  return (
    <Paper className={dock.collapsed ? `${styles.root} ${styles.railed}` : styles.root}>
      {shell.wide ? (
        <Sidebar
          groups={shell.navGroups}
          current={shell.screen}
          projectName={shell.projectName}
          projectLoading={shell.projectLoading}
          onOpenSwitcher={shell.openSwitcher}
        />
      ) : null}
      {shell.wide ? <StatusBar onOpen={shell.openPath} /> : null}
      <div className={styles.frame}>
        <TitleRow
          title={shell.title}
          crumbs={shell.crumbs}
          onOpenCrumb={shell.openPath}
          projectName={shell.wide ? undefined : (shell.projectName ?? undefined)}
          onOpenSwitcher={shell.openSwitcher}
          stamp={shell.stamp}
          onSwitchDesk={shell.wide ? undefined : switchToClassicDesk}
          controls={shell.wide ? controls.refs : undefined}
        />
        <main className={styles.body}>
          <PageControlsProvider value={shell.wide ? controls.slots : null}>
            <Outlet />
          </PageControlsProvider>
        </main>
      </div>
      {shell.wide ? null : (
        <NavIsland
          tabs={NAV_TABS}
          current={shell.tab}
          onSelect={(id) => isTab(id) && shell.selectTab(id)}
        />
      )}
      <StackPanel dock={dock} />
      <ProjectSwitcher
        visible={shell.switcherOpen}
        onRequestClose={shell.closeSwitcher}
        items={shell.switcher.items}
        currentId={shell.switcher.currentId}
        singleMachineName={shell.switcher.singleMachineName}
        onSelect={shell.switcher.select}
        onAddMachine={shell.addMachine}
      />
    </Paper>
  );
}
