import { describe, expect, it } from 'vitest';
import { periodWindow } from './period-window';

const now = new Date('2026-12-04T13:00:00Z');

describe('periodWindow', () => {
  it('starts today at local midnight and compares with the same hours yesterday', () => {
    expect(periodWindow('today', 'America/Sao_Paulo', now)).toEqual({
      from: new Date('2026-12-04T03:00:00Z'),
      to: now,
      previousFrom: new Date('2026-12-03T03:00:00Z'),
      previousTo: new Date('2026-12-03T13:00:00Z'),
      interval: 'hour',
    });
  });

  it('covers 7 local days and compares with the 7 days before', () => {
    expect(periodWindow('7d', 'America/Sao_Paulo', now)).toEqual({
      from: new Date('2026-11-28T03:00:00Z'),
      to: now,
      previousFrom: new Date('2026-11-21T03:00:00Z'),
      previousTo: new Date('2026-11-27T13:00:00Z'),
      interval: 'day',
    });
  });

  it('covers 30 local days and compares with the 30 days before', () => {
    const window = periodWindow('30d', 'America/Sao_Paulo', now);

    expect(window.from).toEqual(new Date('2026-11-05T03:00:00Z'));
    expect(window.previousFrom).toEqual(new Date('2026-10-06T03:00:00Z'));
    expect(window.previousTo).toEqual(new Date('2026-11-04T13:00:00Z'));
    expect(window.interval).toBe('day');
  });

  it('uses the given time zone, not the browser one', () => {
    expect(periodWindow('today', 'Asia/Tokyo', now).from).toEqual(
      new Date('2026-12-03T15:00:00Z'),
    );
  });

  it('keeps local midnight across a daylight saving change', () => {
    // New York leaves daylight saving time on 2026-11-01.
    const window = periodWindow(
      '7d',
      'America/New_York',
      new Date('2026-11-03T15:00:00Z'),
    );

    expect(window.from).toEqual(new Date('2026-10-28T04:00:00Z'));
    expect(window.previousFrom).toEqual(new Date('2026-10-21T04:00:00Z'));
  });
});
