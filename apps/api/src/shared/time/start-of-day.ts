/** The UTC instant of the local midnight of `now` in `timeZone` (an IANA name). */
export function startOfDayIn(timeZone: string, now: Date): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((candidate) => candidate.type === type)?.value);
  const sinceMidnightMs =
    ((part('hour') * 60 + part('minute')) * 60 + part('second')) * 1000 +
    now.getUTCMilliseconds();
  return new Date(now.getTime() - sinceMidnightMs);
}
