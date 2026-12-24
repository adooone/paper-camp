import { randomBytes } from 'node:crypto';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { readMaybe } from './corpus';
import { localFile, planFile } from './local-paths';

const queues = new Map<string, Promise<unknown>>();

/** Every write to `suggestions.md` goes through here. Changes queue within this process;
 * the rename keeps a night pass in a child process from leaving a half-written file.
 * `change` returning its input writes nothing and resolves false. */
export function updateSuggestions(
  root: string,
  change: (markdown: string) => string | Promise<string>,
): Promise<boolean> {
  const path = planFile(root, 'suggestions.md');
  const apply = async (): Promise<boolean> => {
    const raw = await readMaybe(path);
    const updated = await change(raw);
    if (updated === raw) return false;
    const tmpPath = localFile(root, `suggestions.${randomBytes(6).toString('hex')}.tmp`);
    await mkdir(dirname(tmpPath), { recursive: true });
    await writeFile(tmpPath, updated, 'utf-8');
    await rename(tmpPath, path);
    return true;
  };
  const result = (queues.get(path) ?? Promise.resolve()).then(apply);
  const settled = result.catch(() => {});
  queues.set(path, settled);
  settled.then(() => {
    if (queues.get(path) === settled) queues.delete(path);
  });
  return result;
}
