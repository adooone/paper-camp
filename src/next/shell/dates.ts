/** The corpus stamps messages to the minute in UTC, without saying so. */
export const sentAt = (date: string): Date =>
  new Date(/T\d\d:\d\d(:\d\d(\.\d+)?)?$/.test(date) ? `${date}Z` : date);

export function formatTime(timestamp: string): string {
  const date = sentAt(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function formatDate(value: string | undefined): string {
  if (!value) return '';
  const date = sentAt(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const dayKey = (at: Date): string => at.toDateString();

const recentDay = (day: Date, now: Date): 'Today' | 'Yesterday' | null => {
  if (dayKey(day) === dayKey(now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  return dayKey(day) === dayKey(yesterday) ? 'Yesterday' : null;
};

const yearIfOther = (day: Date, now: Date) =>
  day.getFullYear() === now.getFullYear() ? undefined : ('numeric' as const);

/** The day a message opens, or null while it is still the day of the one before it. */
export function dayHeading(
  date: string | undefined,
  before: string | undefined,
  now = new Date(),
): string | null {
  if (!date) return null;
  const day = sentAt(date);
  if (Number.isNaN(day.getTime())) return null;
  if (before && dayKey(sentAt(before)) === dayKey(day)) return null;
  return (
    recentDay(day, now) ??
    day.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: yearIfOther(day, now),
    })
  );
}

/** Today, yesterday, then whole months: old entries are too sparse for a heading a day. */
export function periodHeading(timestamp: string, now = new Date()): string {
  const day = sentAt(timestamp);
  if (Number.isNaN(day.getTime()) || day.getTime() === 0) return 'Undated';
  return (
    recentDay(day, now) ??
    day.toLocaleDateString(undefined, { month: 'long', year: yearIfOther(day, now) })
  );
}

/** The time for today, the date for anything older, nothing for an undated row. */
export function formatWhen(timestamp: string, now = new Date()): string {
  const day = sentAt(timestamp);
  if (Number.isNaN(day.getTime())) return timestamp;
  if (day.getTime() === 0) return '';
  if (dayKey(day) === dayKey(now)) return formatTime(timestamp);
  return day.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: yearIfOther(day, now),
  });
}
