import { ApiProperty } from '@nestjs/swagger';
import type { AgentRunInsights } from '../application/agent-run.port.js';
import {
  AGENT_RUN_DISCARD_REASONS,
  type AgentRunDiscardReason,
} from '../domain/agent-run.entity.js';

class DiscardReasonCountResponseDto {
  @ApiProperty({
    enum: AGENT_RUN_DISCARD_REASONS,
    enumName: 'AgentRunDiscardReason',
  })
  reason!: AgentRunDiscardReason;

  @ApiProperty({ example: 20 })
  count!: number;
}

export class AgentRunInsightsResponseDto implements AgentRunInsights {
  @ApiProperty({
    example: 212,
    description: 'Execuções terminadas; as em andamento ficam de fora.',
  })
  total!: number;

  @ApiProperty({ example: 171 })
  completed!: number;

  @ApiProperty({ example: 36 })
  discarded!: number;

  @ApiProperty({ example: 5 })
  failed!: number;

  @ApiProperty({
    type: [DiscardReasonCountResponseDto],
    description: 'Do mais frequente para o menos frequente.',
  })
  discardsByReason!: DiscardReasonCountResponseDto[];
}
