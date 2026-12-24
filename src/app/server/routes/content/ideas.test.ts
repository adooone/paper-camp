import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { parseEntityFile } from '@/core/parse';
import type { RouteContext } from '../types';
import { ideaRoutes } from './ideas';

const roots: string[] = [];

afterAll(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function makeRoot(nextId: Record<string, number> = { idea: 1, ticket: 1 }): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'papercamp-ideas-route-test-'));
  roots.push(root);
  await mkdir(join(root, 'papercamp', 'ideas'), { recursive: true });
  await writeFile(
    join(root, 'papercamp', 'config.json'),
    JSON.stringify({ version: 1, projectName: 'test', initializedAt: '2026-01-01', nextId }),
  );
  return root;
}

function route(root: string, method: string, path: string, agent?: unknown) {
  const found = ideaRoutes({
    root,
    activity: { notifyChanged: () => {}, publish: () => {} },
    agent,
  } as unknown as RouteContext).find((r) => r.method === method && r.path === path);
  if (!found) throw new Error(`no ${method} ${path} route registered`);
  return found;
}

function fakeReq(body: string): IncomingMessage {
  const listeners: Record<string, (chunk?: string) => void> = {};
  const req = {
    url: '/',
    headers: {},
    on(event: string, cb: (chunk?: string) => void) {
      listeners[event] = cb;
      return req;
    },
  } as unknown as IncomingMessage;
  queueMicrotask(() => {
    listeners.data?.(body);
    listeners.end?.();
  });
  return req;
}

function fakeRes(): { res: ServerResponse; status: () => number; json: () => unknown } {
  let statusCode = 0;
  let body = '';
  const res = {
    setHeader: () => {},
    end: (chunk: string) => {
      body = chunk;
    },
    set statusCode(code: number) {
      statusCode = code;
    },
    get statusCode() {
      return statusCode;
    },
  } as unknown as ServerResponse;
  return { res, status: () => statusCode, json: () => JSON.parse(body) };
}

describe('POST /api/ideas', () => {
  it('writes a board entity when kind is board', async () => {
    const root = await makeRoot();
    const { res, status, json } = fakeRes();
    await route(root, 'POST', '/api/ideas').handle(
      fakeReq(JSON.stringify({ title: 'A board', kind: 'board' })),
      res,
    );
    expect(status()).toBe(201);
    const { id } = json() as { id: string };
    const content = await readFile(join(root, 'papercamp', 'ideas', `${id}.md`), 'utf-8');
    expect(content).toContain('kind: board');
    expect(content).toContain('status: idea');
  });
});

const NIGHT_FINDING_LINE =
  '- night: 2026-09-10 | check=bugs | chunk=src/core | file=src/core/a.ts | line=12 | commit=abc1234 | severity=high | Off-by-one in the turn counter.';

async function writeSuggestions(root: string, content: string): Promise<void> {
  await writeFile(join(root, 'papercamp', 'suggestions.md'), content, 'utf-8');
}

const NIGHT_FINDING = {
  date: '2026-09-10',
  check: 'bugs',
  chunk: 'src/core',
  file: 'src/core/a.ts',
  line: 12,
  commit: 'abc1234',
  severity: 'high' as const,
  message: 'Off-by-one in the turn counter.',
};

describe('POST /api/night-findings/promote', () => {
  it('removes the finding line and mints an idea from its fields', async () => {
    const root = await makeRoot();
    await writeSuggestions(root, `## Night findings\n${NIGHT_FINDING_LINE}\n`);

    const { res, status, json } = fakeRes();
    await route(root, 'POST', '/api/night-findings/promote').handle(
      fakeReq(JSON.stringify({ finding: NIGHT_FINDING })),
      res,
    );

    expect(status()).toBe(201);
    const { id } = json() as { id: string };
    const idea = await readFile(join(root, 'papercamp', 'ideas', `${id}.md`), 'utf-8');
    const parsed = parseEntityFile(idea).entries[0];
    expect(parsed?.title).toBe('bugs: a.ts');
    expect(parsed?.body).toContain('Off-by-one in the turn counter.');
    expect(parsed?.body).toContain('src/core/a.ts:12');

    const suggestions = await readFile(join(root, 'papercamp', 'suggestions.md'), 'utf-8');
    expect(suggestions).not.toContain('night:');
  });

  it('caps the idea title at 40 characters', async () => {
    const root = await makeRoot();
    const file = 'src/core/a-file-name-far-too-long-for-an-idea-title.ts';
    await writeSuggestions(
      root,
      `## Night findings\n${NIGHT_FINDING_LINE.replace('src/core/a.ts', file)}\n`,
    );
    const { res, json } = fakeRes();
    await route(root, 'POST', '/api/night-findings/promote').handle(
      fakeReq(JSON.stringify({ finding: { ...NIGHT_FINDING, file } })),
      res,
    );
    const { id } = json() as { id: string };
    const idea = await readFile(join(root, 'papercamp', 'ideas', `${id}.md`), 'utf-8');
    expect(parseEntityFile(idea).entries[0]?.title).toBe(
      'bugs: a-file-name-far-too-long-for-an-id',
    );
  });

  it('rejects a missing finding', async () => {
    const root = await makeRoot();
    const { res, status } = fakeRes();
    await route(root, 'POST', '/api/night-findings/promote').handle(fakeReq('{}'), res);
    expect(status()).toBe(400);
  });

  it('404s when the finding line is not found', async () => {
    const root = await makeRoot();
    await writeSuggestions(root, '## Night findings\n');
    const { res, status } = fakeRes();
    await route(root, 'POST', '/api/night-findings/promote').handle(
      fakeReq(JSON.stringify({ finding: NIGHT_FINDING })),
      res,
    );
    expect(status()).toBe(404);
  });
});

describe('POST /api/night-findings/dismiss', () => {
  it('removes the finding line without minting an idea', async () => {
    const root = await makeRoot();
    await writeSuggestions(
      root,
      `## Night findings\n${NIGHT_FINDING_LINE}\n- night: 2026-09-10 | check=bugs | chunk=src/core | file=src/core/b.ts | line=- | commit=abc1234 | severity=normal | Another finding.\n`,
    );

    const { res, status } = fakeRes();
    await route(root, 'POST', '/api/night-findings/dismiss').handle(
      fakeReq(JSON.stringify({ finding: NIGHT_FINDING })),
      res,
    );

    expect(status()).toBe(200);
    const suggestions = await readFile(join(root, 'papercamp', 'suggestions.md'), 'utf-8');
    expect(suggestions).not.toContain('src/core/a.ts');
    expect(suggestions).toContain('src/core/b.ts');
  });

  it('404s when the finding line is not found', async () => {
    const root = await makeRoot();
    await writeSuggestions(root, '## Night findings\n');
    const { res, status } = fakeRes();
    await route(root, 'POST', '/api/night-findings/dismiss').handle(
      fakeReq(JSON.stringify({ finding: NIGHT_FINDING })),
      res,
    );
    expect(status()).toBe(404);
  });
});

describe('POST /api/ideas/archive', () => {
  it('archives an idea, moving it to ideas/archive with status done', async () => {
    const root = await makeRoot();
    const createRes = fakeRes();
    await route(root, 'POST', '/api/ideas').handle(
      fakeReq(JSON.stringify({ title: 'An idea', kind: 'idea' })),
      createRes.res,
    );
    const { id } = createRes.json() as { id: string };

    const { res, status, json } = fakeRes();
    await route(root, 'POST', '/api/ideas/archive').handle(
      fakeReq(JSON.stringify({ ids: [id] })),
      res,
    );

    expect(status()).toBe(200);
    expect((json() as { archived: string[] }).archived).toEqual([id]);
    const archived = await readFile(
      join(root, 'papercamp', 'ideas', 'archive', `${id}.md`),
      'utf-8',
    );
    const parsed = parseEntityFile(archived).entries[0];
    expect(parsed?.status).toBe('done');
    await expect(readFile(join(root, 'papercamp', 'ideas', `${id}.md`), 'utf-8')).rejects.toThrow();
  });

  it('does not archive notes', async () => {
    const root = await makeRoot();
    const createRes = fakeRes();
    await route(root, 'POST', '/api/ideas').handle(
      fakeReq(JSON.stringify({ title: 'A note', kind: 'note' })),
      createRes.res,
    );
    const { id } = createRes.json() as { id: string };

    const { res, status, json } = fakeRes();
    await route(root, 'POST', '/api/ideas/archive').handle(
      fakeReq(JSON.stringify({ ids: [id] })),
      res,
    );

    expect(status()).toBe(200);
    expect((json() as { archived: string[] }).archived).toEqual([]);
    const stillThere = await readFile(join(root, 'papercamp', 'ideas', `${id}.md`), 'utf-8');
    expect(stillThere).toContain('kind: note');
  });
});

describe('POST /api/tickets', () => {
  it('mints a TICKET-N id and links it back to its board via idea:', async () => {
    const root = await makeRoot();
    const { res, status, json } = fakeRes();
    await route(root, 'POST', '/api/tickets').handle(
      fakeReq(JSON.stringify({ boardId: 'IDEA-30', title: 'First ticket' })),
      res,
    );
    expect(status()).toBe(201);
    const { id } = json() as { id: string };
    expect(id).toBe('TICKET-1');
    const content = await readFile(join(root, 'papercamp', 'ideas', `${id}.md`), 'utf-8');
    expect(content).toContain('kind: ticket');
    expect(content).toContain('idea: IDEA-30');
  });

  it('rejects a missing boardId or title', async () => {
    const root = await makeRoot();
    const { res, status } = fakeRes();
    await route(root, 'POST', '/api/tickets').handle(
      fakeReq(JSON.stringify({ title: 'No board' })),
      res,
    );
    expect(status()).toBe(400);
  });
});

describe('POST /api/ideas/prioritise', () => {
  it('answers 409 to a second click while the first run is still in flight', async () => {
    const root = await makeRoot();
    await writeFile(
      join(root, 'papercamp', 'ideas', 'IDEA-1.md'),
      '---\nid: IDEA-1\ntitle: Test\ntype: fix\nstatus: planned\ncreated: 2026-01-01\n---\n',
      'utf-8',
    );

    let resolveFirstPrompt: (value: string) => void = () => {};
    const firstPrompt = new Promise<string>((resolve) => {
      resolveFirstPrompt = resolve;
    });
    let taskSet: () => void = () => {};
    const taskSetPromise = new Promise<void>((resolve) => {
      taskSet = resolve;
    });
    const fakeAgent = {
      runReadOnlyPrompt: (
        _taskKind: string,
        _prompt: string,
        _planTitle: string,
        opts?: { onTask?: (task: unknown) => void },
      ) => {
        opts?.onTask?.({});
        taskSet();
        return firstPrompt;
      },
      finalizeReadOnlyTask: async () => {},
    };

    const prioritiseRoute = ideaRoutes({
      root,
      activity: { notifyChanged: () => {}, publish: () => {} },
      agent: fakeAgent,
    } as unknown as RouteContext).find(
      (r) => r.method === 'POST' && r.path === '/api/ideas/prioritise',
    );
    if (!prioritiseRoute) throw new Error('route not registered');

    const firstRes = fakeRes();
    const firstCall = prioritiseRoute.handle(fakeReq('{}'), firstRes.res);
    await taskSetPromise;

    const secondRes = fakeRes();
    await prioritiseRoute.handle(fakeReq('{}'), secondRes.res);
    expect(secondRes.status()).toBe(409);

    resolveFirstPrompt(JSON.stringify({ order: ['IDEA-1'], why: ['because'] }));
    await firstCall;
    expect(firstRes.status()).toBe(200);
  });
});

describe('overlapping suggestions.md changes', () => {
  const lineAt = (line: number) => NIGHT_FINDING_LINE.replace('line=12', `line=${line}`);
  const post = async (root: string, action: string, line: number) => {
    const { res, status } = fakeRes();
    await route(root, 'POST', `/api/night-findings/${action}`).handle(
      fakeReq(JSON.stringify({ finding: { ...NIGHT_FINDING, line } })),
      res,
    );
    return status();
  };

  it('applies every dismissal that arrives at once', async () => {
    const root = await makeRoot();
    const lines = [1, 2, 3, 4, 5, 6, 7, 8];
    await writeSuggestions(root, `## Night findings\n${lines.map(lineAt).join('\n')}\n`);

    const statuses = await Promise.all(lines.slice(0, 7).map((n) => post(root, 'dismiss', n)));

    expect(statuses).toEqual(Array(7).fill(200));
    const suggestions = await readFile(join(root, 'papercamp', 'suggestions.md'), 'utf-8');
    expect(suggestions).toBe(`## Night findings\n${lineAt(8)}\n`);
  });

  it('mints one idea when the same finding is promoted twice at once', async () => {
    const root = await makeRoot();
    await writeSuggestions(root, `## Night findings\n${NIGHT_FINDING_LINE}\n`);

    const statuses = await Promise.all([post(root, 'promote', 12), post(root, 'promote', 12)]);

    expect(statuses.sort()).toEqual([201, 404]);
    expect(await readdir(join(root, 'papercamp', 'ideas'))).toHaveLength(1);
  });
});
