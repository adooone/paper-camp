import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { updateSuggestions } from './suggestions-file';

const roots: string[] = [];

afterAll(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function makeRoot(content?: string): Promise<{ root: string; read: () => Promise<string> }> {
  const root = await mkdtemp(join(tmpdir(), 'papercamp-suggestions-test-'));
  roots.push(root);
  await mkdir(join(root, 'papercamp'), { recursive: true });
  const path = join(root, 'papercamp', 'suggestions.md');
  if (content !== undefined) await writeFile(path, content, 'utf-8');
  return { root, read: () => readFile(path, 'utf-8') };
}

describe('updateSuggestions', () => {
  it('gives each queued change the result of the one before it', async () => {
    const { root, read } = await makeRoot('');
    await Promise.all(
      ['a', 'b', 'c'].map((letter) => updateSuggestions(root, async (raw) => `${raw}${letter}`)),
    );
    expect(await read()).toBe('abc');
  });

  it('creates a missing file and leaves no temp file behind', async () => {
    const { root, read } = await makeRoot();
    expect(await updateSuggestions(root, () => 'new')).toBe(true);
    expect(await read()).toBe('new');
    expect(await readdir(join(root, 'papercamp', '.local'))).toEqual([]);
  });

  it('resolves false when nothing changed', async () => {
    const { root } = await makeRoot('same');
    expect(await updateSuggestions(root, (raw) => raw)).toBe(false);
  });

  it('reports a failed change to its caller and keeps the queue going', async () => {
    const { root, read } = await makeRoot('start');
    const failed = updateSuggestions(root, () => {
      throw new Error('boom');
    });
    const next = updateSuggestions(root, (raw) => `${raw}+next`);
    await expect(failed).rejects.toThrow('boom');
    expect(await next).toBe(true);
    expect(await read()).toBe('start+next');
  });
});
