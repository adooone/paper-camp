import { ChatIcon, GitBranchIcon, LightbulbIcon, NoteIcon } from '@dendelion/folk-ui';
import type { ReactNode } from 'react';
import type { Screen } from './screens';
import { SlidersIcon } from './sliders-icon';

const SIZE = 18;

export const Glyph = ({ d }: { d: string }) => (
  <svg
    width={SIZE}
    height={SIZE}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

export const NAV_ICONS: Record<Screen, ReactNode> = {
  projects: <Glyph d="M3 11 12 3l9 8M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5M10 21v-6h4v6" />,
  ideas: <LightbulbIcon size={SIZE} />,
  queue: <Glyph d="M11 6h10M11 12h10M11 18h10M3.5 5 5 4v5M3.5 15H6.5L3.5 20H6.5" />,
  chat: <ChatIcon size={SIZE} />,
  log: <Glyph d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3.5 2" />,
  git: <GitBranchIcon size={SIZE} />,
  diff: <Glyph d="M12 3v10M7 8h10M7 19h10" />,
  roadmap: <Glyph d="M9 4 3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4ZM9 4v13.5M15 6.5V20" />,
  docs: <NoteIcon size={SIZE} />,
  night: <Glyph d="M20.5 14A8.5 8.5 0 1 1 10 3.5 7 7 0 0 0 20.5 14Z" />,
  stats: <Glyph d="M4 21h16M6 17v-5M12 17V5M18 17V9" />,
  settings: <SlidersIcon size={SIZE} />,
};
