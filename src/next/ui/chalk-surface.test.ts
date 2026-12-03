import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tokenVars } from './tokens';

const css = readFileSync(new URL('./chalk-surface.module.css', import.meta.url), 'utf8');

// The kraft slab keeps its colour and its dark label on either ground; the rest of these carry no contrast.
const SAME_ON_CHALK = [
  '--next-kraft',
  '--next-kraft-deep',
  '--next-slab-edge',
  '--next-on-kraft',
  '--next-grain',
  '--next-grain-opacity',
];

describe('chalk surface', () => {
  it('gives every paper colour a counterpart on a dark surface', () => {
    const missing = Object.keys(tokenVars)
      .filter((name) => !name.startsWith('--next-radius') && !SAME_ON_CHALK.includes(name))
      .filter((name) => !css.includes(`${name}:`));
    expect(missing).toEqual([]);
  });

  it('takes its colours from the chalk tokens only', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});
