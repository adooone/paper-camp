import type { FileDiffEntry } from '@/types/index';
import { diffCounts } from '../shell/diff-model';
import { splitPath } from '../shell/git-model';
import { SideNav } from '../ui/side-nav';

interface FileNavProps {
  groups: { dir: string; entries: FileDiffEntry[] }[];
  current: string | null;
  onOpen: (path: string) => void;
}

export function FileNav({ groups, current, onOpen }: FileNavProps) {
  return (
    <SideNav
      label="Changed files"
      groups={groups.map(({ dir, entries }) => ({
        title: dir === './' ? 'Top folder' : dir.replace(/\/$/, ''),
        items: entries.map((entry) => ({
          id: entry.path,
          label: splitPath(entry.path).name,
          hint: entry.path,
          trailing: [entry.staged ? '✓' : null, diffCounts(entry)].filter(Boolean).join(' '),
          current: entry.path === current,
          onOpen: () => onOpen(entry.path),
        })),
      }))}
    />
  );
}
