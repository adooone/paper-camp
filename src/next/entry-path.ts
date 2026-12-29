export const NEXT_PATH = '/next';

export const NEXT_INDEX = `${NEXT_PATH}/index.html`;

export function nextBasepath(mountPrefix: string): string {
  return `${mountPrefix}${NEXT_PATH}`;
}

export function nextEntryFallback(pathname: string): string | null {
  if (pathname !== NEXT_PATH && !pathname.startsWith(`${NEXT_PATH}/`)) return null;
  // Files sit directly under /next/; a dot any deeper belongs to a doc or a roadmap item.
  return /^\/next\/[^/]*\.[^/]*$/.test(pathname) ? null : NEXT_INDEX;
}
