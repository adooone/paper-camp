import { IconButton, Stamp } from '@dendelion/folk-ui';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { StatusBarCore, type StatusBarCoreProps } from './status-bar-core';

const baseProps: StatusBarCoreProps = {
  gitBranch: 'main',
  gitAhead: 0,
  changedFileCount: 0,
  agentActive: false,
  activeTaskStatus: undefined,
  agentNotSignedIn: false,
  capabilityGapCount: 0,
  unreadNotificationCount: 0,
  unansweredChatQuestionCount: 0,
  onOpenSetup: () => {},
  onOpenGit: () => {},
  onOpenNotifications: () => {},
  onOpenChat: () => {},
};

type Elementish = { type: unknown; props: Record<string, unknown> };

const isElementish = (value: unknown): value is Elementish =>
  typeof value === 'object' && value !== null && 'props' in value && 'type' in value;

const collect = (node: unknown, predicate: (el: Elementish) => boolean, acc: Elementish[] = []) => {
  if (Array.isArray(node)) {
    for (const child of node) collect(child, predicate, acc);
    return acc;
  }
  if (!isElementish(node)) return acc;
  if (predicate(node)) acc.push(node);
  collect(node.props.children, predicate, acc);
  // OverflowToolbar's folded/visible items carry their content in `items`, not `children`.
  const items = node.props.items;
  if (Array.isArray(items)) {
    collect(
      items.map((item) => (item as { content?: ReactNode }).content),
      predicate,
      acc,
    );
  }
  return acc;
};

const textOf = (node: unknown): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isElementish(node)) return textOf(node.props.children as ReactNode);
  return '';
};

describe('StatusBarCore', () => {
  it('shows the branch name and "clean" when nothing changed', () => {
    const tree = StatusBarCore(baseProps);
    const codes = collect(tree, (el) => el.type === 'code');
    expect(textOf(codes[0]?.props.children as ReactNode)).toBe('main');
    const secondary = collect(tree, (el) => el.type === 'span').map(textOf);
    expect(secondary).toContain('clean');
    expect(secondary.some((text) => text.startsWith('↑'))).toBe(false);
  });

  it('falls back to "no branch" when gitBranch is null', () => {
    const tree = StatusBarCore({ ...baseProps, gitBranch: null });
    const codes = collect(tree, (el) => el.type === 'code');
    expect(textOf(codes[0]?.props.children as ReactNode)).toBe('no branch');
  });

  it('shows the ahead count and changed file count', () => {
    const tree = StatusBarCore({ ...baseProps, gitAhead: 3, changedFileCount: 2 });
    const spans = collect(tree, (el) => el.type === 'span').map(textOf);
    expect(spans).toContain('↑3');
    expect(spans).toContain('2 changed');
  });

  it('switches desks from the bar and from the folded menu', () => {
    const onSwitchDesk = vi.fn();
    const tree = StatusBarCore({ ...baseProps, onSwitchDesk });
    const entry = collect(tree, (el) => Array.isArray(el.props.items))
      .flatMap((el) => el.props.items as { id: string; label: string; onSelect?: () => void }[])
      .find((item) => item.id === 'switch-desk');
    expect(entry?.label).toBe('New desk');
    entry?.onSelect?.();
    const [button] = collect(tree, (el) => el.props.onClick === onSwitchDesk);
    expect(textOf(button)).toBe('New desk');
    expect(onSwitchDesk).toHaveBeenCalledOnce();
  });

  it('omits the failing stamp when nothing is failing', () => {
    const stamps = collect(StatusBarCore(baseProps), (el) => el.type === Stamp);
    expect(stamps).toHaveLength(0);
  });

  it('shows a failing stamp that opens git', () => {
    const onOpenGit = vi.fn();
    const tree = StatusBarCore({ ...baseProps, failingCheckCount: 2, onOpenGit });
    const stamps = collect(tree, (el) => el.type === Stamp);
    expect(textOf(stamps[0]?.props.children as ReactNode)).toBe('2 failing');
    (stamps[0]?.props.onClick as () => void)?.();
    expect(onOpenGit).toHaveBeenCalledTimes(1);
  });

  it('renders an agent spinner only while a task is active', () => {
    const idle = collect(
      StatusBarCore(baseProps),
      (el) => (el.props as { label?: string }).label?.startsWith('Agent') ?? false,
    );
    expect(idle).toHaveLength(0);

    const active = collect(
      StatusBarCore({ ...baseProps, agentActive: true, activeTaskStatus: 'running' }),
      (el) => (el.props as { label?: string }).label?.startsWith('Agent') ?? false,
    );
    expect(active[0]?.props.label).toBe('Agent running…');
  });

  it('shows a not-signed-in stamp that opens setup', () => {
    const onOpenSetup = vi.fn();
    const tree = StatusBarCore({ ...baseProps, agentNotSignedIn: true, onOpenSetup });
    const stamps = collect(tree, (el) => el.type === Stamp);
    expect(textOf(stamps[0]?.props.children as ReactNode)).toBe('Agent not signed in');
    expect(stamps[0]?.props.onClick).toBe(onOpenSetup);
  });

  it('shows a setup gap stamp with the gap count', () => {
    const tree = StatusBarCore({ ...baseProps, capabilityGapCount: 2 });
    const stamps = collect(tree, (el) => el.type === Stamp);
    expect(textOf(stamps[0]?.props.children as ReactNode)).toBe('Setup (2)');
  });

  it('omits the not-signed-in and setup stamps when there is nothing to report', () => {
    const stamps = collect(StatusBarCore(baseProps), (el) => el.type === Stamp);
    expect(stamps).toHaveLength(0);
  });

  const isBadge = (el: Elementish) =>
    el.type === 'span' && String(el.props['aria-label'] ?? '').endsWith('unread notifications');

  it('omits the notification badge when there is nothing unread', () => {
    expect(collect(StatusBarCore(baseProps), isBadge)).toHaveLength(0);
  });

  it('shows the unread count on the notification badge', () => {
    const tree = StatusBarCore({ ...baseProps, unreadNotificationCount: 3 });
    const badges = collect(tree, isBadge);
    expect(textOf(badges[0]?.props.children as ReactNode)).toBe('3');
    expect(badges[0]?.props['aria-label']).toBe('3 unread notifications');
  });

  it('opens notifications when the bell button is clicked', () => {
    const onOpenNotifications = vi.fn();
    const tree = StatusBarCore({ ...baseProps, onOpenNotifications });
    const bell = collect(
      tree,
      (el) => el.type === IconButton && el.props.label === 'Notifications',
    )[0];
    (bell?.props.onClick as () => void)?.();
    expect(onOpenNotifications).toHaveBeenCalledTimes(1);
  });

  it('opens `/git` when the git button is clicked', () => {
    const onOpenGit = vi.fn();
    const tree = StatusBarCore({ ...baseProps, onOpenGit });
    const gitButton = collect(tree, (el) => el.type === IconButton && el.props.label === 'Git')[0];
    (gitButton?.props.onClick as () => void)?.();
    expect(onOpenGit).toHaveBeenCalledTimes(1);
  });

  const isChatBadge = (el: Elementish) =>
    el.type === 'span' && String(el.props['aria-label'] ?? '').endsWith('unanswered in chat');

  it('omits the chat badge when nothing is unanswered', () => {
    expect(collect(StatusBarCore(baseProps), isChatBadge)).toHaveLength(0);
  });

  it('shows the unanswered count on the chat badge', () => {
    const tree = StatusBarCore({ ...baseProps, unansweredChatQuestionCount: 2 });
    const badges = collect(tree, isChatBadge);
    expect(textOf(badges[0]?.props.children as ReactNode)).toBe('2');
    expect(badges[0]?.props['aria-label']).toBe('2 unanswered in chat');
  });

  it('opens `/chat` when the chat button is clicked', () => {
    const onOpenChat = vi.fn();
    const tree = StatusBarCore({ ...baseProps, onOpenChat });
    const chatButton = collect(
      tree,
      (el) => el.type === IconButton && el.props.label === 'Chat',
    )[0];
    (chatButton?.props.onClick as () => void)?.();
    expect(onOpenChat).toHaveBeenCalledTimes(1);
  });
});
