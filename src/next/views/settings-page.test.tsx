import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PaperCampConfig } from '@/types/index';
import { notificationKinds, resolvedAgents } from '../shell/settings-model';
import { DeskSetupPage } from './desk-setup-page';
import { SettingsPage } from './settings-page';

const mocks = vi.hoisted(() => ({
  wide: true,
  screen: {} as Record<string, unknown>,
  push: {} as Record<string, unknown>,
  desk: {} as Record<string, unknown>,
}));

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => () => {} }));
vi.mock('@/app/hooks/use-media-query', () => ({ useMediaQuery: () => mocks.wide }));
vi.mock('@/app/hooks/use-ci-release', () => ({ useCiRelease: () => ({ ci: null }) }));
vi.mock('../hooks/use-project-name', () => ({ useProjectName: () => 'paper-camp' }));
vi.mock('../hooks/use-settings-screen', () => ({ useSettingsScreen: () => mocks.screen }));
vi.mock('@/app/features/settings/hooks/use-notifications-section', () => ({
  useNotificationsSection: () => mocks.push,
}));
vi.mock('@/app/features/settings/hooks/use-desk-section', () => ({
  useDeskSection: () => mocks.desk,
}));

const config = {} as PaperCampConfig;

beforeEach(() => {
  mocks.wide = true;
  mocks.push = { supported: true, permission: 'default', subscribed: false, busyDevice: false };
  mocks.screen = {
    projectName: 'paper-camp',
    load: { status: 'ready', config },
    kinds: notificationKinds(config),
    agents: resolvedAgents(config),
    pendingKind: null,
    saveError: null,
    machines: [{ url: 'http://desk', host: 'desk', version: '1.0.0', pairedHere: true }],
  };
  mocks.desk = { config, services: [], checks: [], ci: { repo: '' }, discovering: false };
});

describe('SettingsPage', () => {
  it('says what each agent role does and which agent it uses', () => {
    const html = renderToStaticMarkup(<SettingsPage />);
    expect(html).toContain('Phase runs, fixes and conflicts');
    expect(html).toContain('Claude Code · opus · medium');
    expect(html).toContain('aria-label="Unpair desk"');
  });

  it('offers push for this browser, and leaves the version to the wide sidebar', () => {
    const wide = renderToStaticMarkup(<SettingsPage />);
    expect(wide).toContain('Push to this browser');
    expect(wide).not.toContain('check for updates');
    mocks.wide = false;
    const phone = renderToStaticMarkup(<SettingsPage />);
    expect(phone).toContain('check for updates');
    expect(phone).toContain('+ Add a machine');
  });

  it('keeps the rest of the page when the project settings cannot be read', () => {
    mocks.screen = { ...mocks.screen, load: { status: 'error' }, kinds: null, agents: null };
    const html = renderToStaticMarkup(<SettingsPage />);
    expect(html).toContain('read this project');
    expect(html).toContain('Text size');
    expect(html).toContain('Desk setup');
    expect(html).not.toContain('Run finished');
  });
});

describe('DeskSetupPage', () => {
  it('says so when there is nothing set up, and still offers CI', () => {
    const html = renderToStaticMarkup(<DeskSetupPage />);
    expect(html).toContain('No services yet.');
    expect(html).toContain('No checks yet.');
    expect(html).toContain('Discover from project');
    expect(html).toContain('Release Please');
  });

  it('names the row each Remove button belongs to', () => {
    mocks.desk = {
      ...mocks.desk,
      services: [{ id: 'a', name: 'app', cmd: 'pnpm dev', port: 3333 }],
      checks: [{ id: 'b', name: 'types', cmd: 'pnpm check-types' }],
    };
    const html = renderToStaticMarkup(<DeskSetupPage />);
    expect(html).toContain('aria-label="Remove app"');
    expect(html).toContain('aria-label="Remove types"');
  });
});
