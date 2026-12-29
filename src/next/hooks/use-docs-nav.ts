import { useNavigate } from '@tanstack/react-router';
import type { ReadDoc } from '../shell/docs-model';
import { docPath, RELEASES_PATH } from '../shell/screens';
import type { SideNavGroup } from '../ui/side-nav';

/** Every doc and the releases, to move between them without going back to the list. */
export function useDocsNav(docs: ReadDoc[], current: string, releases: number): SideNavGroup {
  const navigate = useNavigate();
  return {
    title: 'Docs',
    items: [
      ...docs.map(({ name, title }) => ({
        id: name,
        label: title,
        hint: name,
        current: name === current,
        onOpen: () => void navigate({ to: docPath(name) }),
      })),
      ...(releases > 0
        ? [
            {
              id: RELEASES_PATH,
              label: 'Releases',
              trailing: String(releases),
              current: current === RELEASES_PATH,
              onOpen: () => void navigate({ to: RELEASES_PATH }),
            },
          ]
        : []),
    ],
  };
}
