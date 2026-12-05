import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { AgentOutput } from '../application/agent.port.js';

export class CreateAgentDto {
  @ApiProperty({ example: 'Atendente da loja', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    example: 'openai/gpt-4o-mini',
    description: 'Id do modelo no OpenRouter.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  model!: string;

  @ApiProperty({
    example: 'Você atende os clientes da loja.',
    maxLength: 20000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20000)
  instructions!: string;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  historyMessageCount?: number;

  @ApiPropertyOptional({ default: 5, minimum: 1, maximum: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxIterations?: number;

  @ApiPropertyOptional({ default: 3, minimum: 1, maximum: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  maxInterruptions?: number;

  @ApiPropertyOptional({
    default: true,
    description:
      'Se o agente assume as conversas novas. Desligado, elas nascem com humano.',
  })
  @IsOptional()
  @IsBoolean()
  takesNewConversations?: boolean;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Credencial do provedor de modelo (tipo openrouter). Sem ela, o agente não responde.',
  })
  @IsOptional()
  @IsUUID()
  credentialId?: string;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 1,
    example: 500000,
    description:
      'Limite de gasto por conversa, em micro-dólares (1 dólar = 1.000.000). Ao atingir, a conversa vai para humano. Nulo ou ausente: sem limite.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  spendingLimitPerConversationMicroUsd?: number | null;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 1,
    example: 5000000,
    description:
      'Limite de gasto do agente por dia, em micro-dólares, contado no fuso das travas de envio da conexão. Ao atingir, as conversas vão para humano. Nulo ou ausente: sem limite.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  spendingLimitPerDayMicroUsd?: number | null;
}

export class UpdateAgentDto extends PartialType(CreateAgentDto) {}

export class AgentResponseDto implements AgentOutput {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  model!: string;

  @ApiProperty()
  instructions!: string;

  @ApiProperty()
  historyMessageCount!: number;

  @ApiProperty()
  maxIterations!: number;

  @ApiProperty()
  maxInterruptions!: number;

  @ApiProperty()
  takesNewConversations!: boolean;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  credentialId!: string | null;

  @ApiProperty({ nullable: true, type: Number })
  spendingLimitPerConversationMicroUsd!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  spendingLimitPerDayMicroUsd!: number | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}
