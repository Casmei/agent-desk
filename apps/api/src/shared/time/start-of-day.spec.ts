import { describe, expect, it } from 'vitest';
import { startOfDayIn } from './start-of-day.js';

describe('startOfDayIn', () => {
  it('finds the midnight of the local day, in UTC', () => {
    // 23:00 of Nov 28 in São Paulo (UTC-3).
    const now = new Date('2026-11-29T02:00:00.000Z');

    expect(startOfDayIn('America/Sao_Paulo', now)).toEqual(
      new Date('2026-11-28T03:00:00.000Z'),
    );
  });

  it('uses the configured time zone to decide which day it is', () => {
    const now = new Date('2026-11-29T03:30:00.000Z');

    expect(startOfDayIn('America/Sao_Paulo', now)).toEqual(
      new Date('2026-11-29T03:00:00.000Z'),
    );
    expect(startOfDayIn('America/Manaus', now)).toEqual(
      new Date('2026-11-28T04:00:00.000Z'),
    );
  });
});
