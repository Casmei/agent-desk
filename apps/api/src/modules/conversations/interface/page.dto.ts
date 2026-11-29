import { BadRequestException } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, isUUID, Max, Min } from 'class-validator';

/** Cursor pagination, as described in tech-docs/code/api.md. */
export class PageQueryDto {
  @ApiPropertyOptional({
    description: 'O `nextCursor` da página anterior.',
  })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 100, default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 30;
}

/** The position after which the next page starts: the time of the sort column and the id that breaks ties. */
export interface PagePosition {
  at: Date;
  id: string;
}

export function encodeCursor(position: PagePosition): string {
  return Buffer.from(
    JSON.stringify([position.at.toISOString(), position.id]),
  ).toString('base64url');
}

/** Null when the cursor was not made by `encodeCursor`. */
export function decodeCursor(value: string): PagePosition | null {
  try {
    const decoded: unknown = JSON.parse(
      Buffer.from(value, 'base64url').toString(),
    );
    if (!Array.isArray(decoded) || decoded.length !== 2) return null;
    const [at, id] = decoded;
    if (typeof at !== 'string' || !isUUID(id)) return null;
    const date = new Date(at);
    return Number.isNaN(date.getTime()) ? null : { at: date, id };
  } catch {
    return null;
  }
}

/** The position of the `cursor` query param, or 400 when the cursor is not one of ours. */
export function positionOf(cursor: string | undefined): PagePosition | null {
  if (!cursor) return null;
  const position = decodeCursor(cursor);
  if (!position) throw new BadRequestException('Invalid cursor');
  return position;
}
