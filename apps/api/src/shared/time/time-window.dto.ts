import { BadRequestException } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601 } from 'class-validator';

/** A time window the insights are counted in: from inclusive, to exclusive. */
export class TimeWindowQueryDto {
  @ApiProperty({ format: 'date-time', example: '2026-12-04T03:00:00.000Z' })
  @IsISO8601({ strict: true })
  from!: string;

  @ApiProperty({ format: 'date-time', example: '2026-12-04T16:00:00.000Z' })
  @IsISO8601({ strict: true })
  to!: string;
}

// The longest period of the home screen is 30 days; the slack covers a daylight saving hour.
const LONGEST_WINDOW_MS = 31 * 24 * 60 * 60 * 1000;

export function windowOf(from: string, to: string): { from: Date; to: Date } {
  const window = { from: new Date(from), to: new Date(to) };
  if (window.from >= window.to) {
    throw new BadRequestException('from must be before to');
  }
  if (window.to.getTime() - window.from.getTime() > LONGEST_WINDOW_MS) {
    throw new BadRequestException('the window must be at most 31 days');
  }
  return window;
}
