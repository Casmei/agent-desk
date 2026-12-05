export type Period = 'today' | '7d' | '30d';

export interface PeriodWindow {
  from: Date;
  to: Date;
  previousFrom: Date;
  previousTo: Date;
  interval: 'hour' | 'day';
}

const daysOf: Record<Period, number> = { today: 1, '7d': 7, '30d': 30 };

/**
 * The window of the period in the business's time zone, from local midnight until now.
 * The previous window is the same one moved back by the period's calendar days, so
 * "today until 10:00" compares with "yesterday until 10:00".
 */
export function periodWindow(
  period: Period,
  timeZone: string,
  now: Date,
): PeriodWindow {
  const days = daysOf[period];
  const today = localParts(now, timeZone);
  const from = zonedTime(
    { ...today, day: today.day - (days - 1), hour: 0, minute: 0, second: 0 },
    timeZone,
  );
  return {
    from,
    to: now,
    previousFrom: shiftDays(from, -days, timeZone),
    previousTo: shiftDays(now, -days, timeZone),
    interval: period === 'today' ? 'hour' : 'day',
  };
}

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function localParts(date: Date, timeZone: string): LocalParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  };
}

function asUtc(parts: LocalParts): number {
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
}

/** The instant whose local time in the zone is `parts`; days out of range roll over, like `Date.UTC`. */
function zonedTime(parts: LocalParts, timeZone: string): Date {
  const wanted = asUtc(parts);
  const offsetAt = (instant: number) =>
    asUtc(localParts(new Date(instant), timeZone)) - instant;
  // A second pass corrects the offset when the first guess falls on the other side of a DST change.
  const guess = wanted - offsetAt(wanted);
  return new Date(wanted - offsetAt(guess));
}

function shiftDays(date: Date, days: number, timeZone: string): Date {
  const parts = localParts(date, timeZone);
  return zonedTime({ ...parts, day: parts.day + days }, timeZone);
}
