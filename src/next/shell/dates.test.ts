import { describe, expect, it } from 'vitest';
import { formatTime, formatWhen, periodHeading } from './dates';

const now = new Date(2026, 10, 20, 18);

describe('dates', () => {
  it('reads an unmarked stamp as UTC', () => {
    expect(formatTime('2026-11-02T09:15')).toBe(formatTime('2026-11-02T09:15:00Z'));
  });

  it('shows a time only for today, so an old row never looks fresh', () => {
    const today = new Date(2026, 10, 20, 9).toISOString();
    expect(formatWhen(today, now)).toBe(formatTime(today));
    expect(formatWhen(new Date(2026, 10, 3, 9).toISOString(), now)).toContain('3');
    expect(formatWhen(new Date(2025, 10, 3, 9).toISOString(), now)).toContain('2025');
    expect(formatWhen(new Date(0).toISOString(), now)).toBe('');
  });

  it('names the year of a month from another one', () => {
    expect(periodHeading(new Date(2025, 10, 3).toISOString(), now)).toContain('2025');
    expect(periodHeading(new Date(2026, 9, 3).toISOString(), now)).not.toContain('2026');
    expect(periodHeading('', now)).toBe('Undated');
  });
});
