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

export function windowOf(from: string, to: string): { from: Date; to: Date } {
  const window = { from: new Date(from), to: new Date(to) };
  if (window.from >= window.to) {
    throw new BadRequestException('from must be before to');
  }
  return window;
}
