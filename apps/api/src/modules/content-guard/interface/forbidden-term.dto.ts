import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import type { ForbiddenTermOutput } from '../application/forbidden-term.port.js';

export class CreateForbiddenTermDto {
  @ApiProperty({
    example: 'promoção',
    maxLength: 200,
    description:
      'Palavra ou frase. A comparação é por palavra inteira e não diferencia maiúsculas, acentos e pontuação. Sem expressão regular.',
  })
  @IsString()
  @MaxLength(200)
  @Matches(/[\p{L}\p{N}]/u, {
    message: 'term must have at least one letter or digit',
  })
  term!: string;

  @ApiPropertyOptional({
    example: 'Não temos promoções no WhatsApp.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason?: string;
}

export class ForbiddenTermResponseDto implements ForbiddenTermOutput {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  term!: string;

  @ApiProperty({ nullable: true, type: String })
  reason!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}
