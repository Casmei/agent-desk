import type { MessagesInIntervalResponseDto } from '@/api/generated/model';
import { dayMonth, hourIn } from './insight-labels';
import type { Period } from './period-window';

export interface ChartRow {
  label: string;
  contact: number;
  agent: number;
  human: number;
}

/** One row per hour ("8h") or day ("04/12") of the chart, in the business's time zone. */
export function chartRows(
  intervals: MessagesInIntervalResponseDto[],
  period: Period,
  timeZone: string,
): ChartRow[] {
  return intervals.map(({ startsAt, contact, agent, human }) => {
    const at = new Date(startsAt);
    return {
      label:
        period === 'today'
          ? `${hourIn(at, timeZone)}h`
          : dayMonth(at, timeZone),
      contact,
      agent,
      human,
    };
  });
}
