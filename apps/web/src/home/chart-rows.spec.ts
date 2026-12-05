import { describe, expect, it } from 'vitest';
import { chartRows } from './chart-rows';

const intervals = [
  {
    startsAt: '2026-12-04T11:00:00.000Z',
    contact: 12,
    agent: 10,
    human: 1,
  },
];

describe('chartRows', () => {
  it('labels hourly buckets with the local hour', () => {
    expect(chartRows(intervals, 'today', 'America/Sao_Paulo')).toEqual([
      { label: '8h', contact: 12, agent: 10, human: 1 },
    ]);
  });

  it('labels daily buckets with the local day', () => {
    expect(chartRows(intervals, '30d', 'America/Sao_Paulo')).toEqual([
      { label: '04/12', contact: 12, agent: 10, human: 1 },
    ]);
  });
});
