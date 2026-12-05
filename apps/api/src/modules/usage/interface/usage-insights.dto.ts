import { ApiProperty } from '@nestjs/swagger';
import type { UsageInsights } from '../application/usage.port.js';

export class UsageInsightsResponseDto implements UsageInsights {
  @ApiProperty({
    example: 3420000,
    description: 'Custo das chamadas ao modelo na janela, em micro-dólares.',
  })
  costMicroUsd!: number;

  @ApiProperty({ example: 1500000 })
  promptTokens!: number;

  @ApiProperty({ example: 300000 })
  completionTokens!: number;

  @ApiProperty({
    example: 148,
    description: 'Conversas distintas com chamada ao modelo na janela.',
  })
  conversationsWithUsage!: number;

  @ApiProperty({
    type: Date,
    nullable: true,
    description:
      'Quando o gasto do negócio começou a ser registrado, independente da janela; nulo se nunca houve.',
  })
  recordedSince!: Date | null;
}
