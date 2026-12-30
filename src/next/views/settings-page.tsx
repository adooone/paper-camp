import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useMediaQuery } from '@/app/hooks/use-media-query';
import { HUB_DESK_PATH } from '@/app/services/desk-links';
import type { DefaultAgentKey } from '@/types/index';
import { type SettingsMachine, useSettingsScreen } from '../hooks/use-settings-screen';
import { AgentSheet } from '../settings/agent-sheet';
import { AppearanceSection } from '../settings/appearance-section';
import { NotificationsSection } from '../settings/notifications-section';
import styles from '../settings/settings.module.css';
import { UnpairSheet } from '../settings/unpair-sheet';
import { openDesk } from '../shell/open-desk';
import { DESK_SETUP_PATH, WIDE_QUERY } from '../shell/screens';
import {
  AGENT_ROLE_LABELS,
  AGENT_ROLES,
  daemonDetail,
  describeAgent,
} from '../shell/settings-model';
import { VersionStamp } from '../shell/version-stamp';
import { Button } from '../ui/button';
import { Hand } from '../ui/hand';
import { ListLabel, ListRow, Rows } from '../ui/list';
import { LoadError } from '../ui/load-error';
import { SkeletonRows } from '../ui/skeleton-rows';

const Chevron = ({ glyph = '›' }: { glyph?: string }) => (
  <Hand size="lg" color="inkFaint">
    {glyph}
  </Hand>
);

const CLASSIC_SETTINGS_PATH = '/project/settings';

export const SettingsPage = () => {
  const screen = useSettingsScreen();
  const navigate = useNavigate();
  const wide = useMediaQuery(WIDE_QUERY);
  const [editing, setEditing] = useState<DefaultAgentKey | null>(null);
  const [unpairing, setUnpairing] = useState<SettingsMachine | null>(null);
  const label = screen.projectName ?? 'No project';
  const addMachine = () => openDesk(HUB_DESK_PATH);

  return (
    <div className={styles.page}>
      <div className={styles.columns}>
        <aside className={styles.side} aria-label="Appearance">
          <AppearanceSection />
        </aside>

        <div className={styles.main}>
          {screen.load.status === 'loading' ? <SkeletonRows /> : null}
          {screen.load.status === 'error' ? (
            <LoadError
              line="Couldn't read this project's settings."
              onRetry={() => void screen.reload()}
            />
          ) : null}
          {screen.kinds ? (
            <NotificationsSection
              label={label}
              kinds={screen.kinds}
              busy={screen.pendingKind !== null}
              error={screen.saveError}
              onToggle={(kind) => void screen.toggleKind(kind)}
            />
          ) : null}

          {screen.agents ? (
            <section className={styles.list} aria-label="Agents">
              <ListLabel>Agents · {label}</ListLabel>
              <Rows>
                {AGENT_ROLES.map((role) => {
                  const agent = describeAgent(screen.agents?.[role] ?? { agent: 'claude-code' });
                  return (
                    <ListRow
                      key={role}
                      title={AGENT_ROLE_LABELS[role].title}
                      detail={wide ? AGENT_ROLE_LABELS[role].detail : agent}
                      trailing={
                        wide ? (
                          <span className={styles.value}>
                            <Hand size="sm" color="inkSoft">
                              {agent}
                            </Hand>
                            <Chevron />
                          </span>
                        ) : (
                          <Chevron />
                        )
                      }
                      accessibilityLabel={`Change the ${AGENT_ROLE_LABELS[role].title} agent, now ${agent}`}
                      onPress={() => setEditing(role)}
                    />
                  );
                })}
              </Rows>
            </section>
          ) : null}

          <section className={styles.list} aria-label="Project setup">
            <ListLabel>Project · {label}</ListLabel>
            <Rows>
              <ListRow
                title="Desk setup"
                detail="Services, checks and CI"
                trailing={<Chevron />}
                accessibilityLabel="Open the desk setup"
                onPress={() => void navigate({ to: DESK_SETUP_PATH })}
              />
              <ListRow
                title="More project settings"
                detail="Name, port, toolbar, merge policy and review passes, in the classic desk"
                trailing={<Chevron glyph="↗" />}
                accessibilityLabel="Open the other project settings in the classic desk"
                onPress={() => openDesk(CLASSIC_SETTINGS_PATH)}
              />
            </Rows>
          </section>
        </div>

        <aside className={styles.side} aria-label="Machines and app">
          <section className={styles.list} aria-label="Machines">
            <ListLabel
              trailing={
                wide ? (
                  <Button
                    label="+ Add"
                    variant="ghost"
                    size="xs"
                    accessibilityLabel="Add a machine"
                    onPress={addMachine}
                  />
                ) : undefined
              }
            >
              Machines
            </ListLabel>
            {screen.machines.length > 0 ? (
              <Rows>
                {screen.machines.map((machine) => (
                  <ListRow
                    key={machine.url}
                    title={machine.host}
                    detail={daemonDetail(machine.version)}
                    trailing={
                      machine.pairedHere ? (
                        <Button
                          label="Unpair"
                          variant="ghost"
                          size="sm"
                          accessibilityLabel={`Unpair ${machine.host}`}
                          onPress={() => setUnpairing(machine)}
                        />
                      ) : undefined
                    }
                  />
                ))}
              </Rows>
            ) : (
              <div className={styles.note}>
                <Hand size="sm" color="inkSoft">
                  No machines paired yet.
                </Hand>
              </div>
            )}
            {wide ? null : (
              <Button label="+ Add a machine" variant="secondary" onPress={addMachine} />
            )}
          </section>

          <section className={styles.list} aria-label="About">
            <ListLabel>About</ListLabel>
            <Rows>
              <ListRow
                title="Classic desk"
                detail="The full desk, every page"
                trailing={<Chevron glyph="↗" />}
                onPress={() => openDesk('/')}
              />
            </Rows>
            {/* The wide sidebar already carries the version. */}
            {wide ? null : <VersionStamp />}
          </section>
        </aside>
      </div>

      <UnpairSheet
        machine={unpairing}
        onUnpair={screen.unpair}
        onClose={() => setUnpairing(null)}
      />
      <AgentSheet
        role={editing}
        agent={editing ? (screen.agents?.[editing] ?? null) : null}
        onSave={screen.saveAgent}
        onClose={() => setEditing(null)}
      />
    </div>
  );
};
