import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsTimeZone } from 'class-validator';
import { TimeWindowQueryDto } from '../../../shared/time/time-window.dto.js';
import type {
  ConversationAwaitingHuman,
  ConversationInsights,
} from '../application/conversation.port.js';
import {
  CONVERSATION_OWNERSHIP_REASONS,
  type ConversationOwnershipReason,
  type HandoffReason,
} from '../domain/conversation.entity.js';
import { ContactResponseDto } from './conversation.dto.js';

const HANDOFF_REASONS = CONVERSATION_OWNERSHIP_REASONS.filter(
  (reason) => reason !== 'conversation_started' && reason !== 'release',
);

export class ConversationInsightsQueryDto extends TimeWindowQueryDto {
  @ApiProperty({
    format: 'date-time',
    description: 'Início da janela anterior, usada na comparação.',
  })
  @IsISO8601({ strict: true })
  previousFrom!: string;

  @ApiProperty({
    format: 'date-time',
    description: 'Fim da janela anterior (exclusivo).',
  })
  @IsISO8601({ strict: true })
  previousTo!: string;

  @ApiProperty({
    example: 'America/Sao_Paulo',
    description: 'Fuso das horas e dos dias do gráfico.',
  })
  @IsTimeZone()
  timeZone!: string;

  @ApiProperty({ enum: ['hour', 'day'] })
  @IsIn(['hour', 'day'])
  interval!: 'hour' | 'day';
}

class ConversationCountsResponseDto {
  @ApiProperty({ example: 148 })
  current!: number;

  @ApiProperty({ example: 132 })
  previous!: number;

  @ApiProperty({
    example: 5,
    description:
      'Conversas da janela em que um humano assumiu na janela; não contam a favor nem contra o agente.',
  })
  takenOver!: number;
}

class HandoffReasonCountResponseDto {
  @ApiProperty({ enum: HANDOFF_REASONS, enumName: 'HandoffReason' })
  reason!: HandoffReason;

  @ApiProperty({ example: 8 })
  count!: number;
}

class MessagesInIntervalResponseDto {
  @ApiProperty({ description: 'Início da hora ou do dia, no fuso pedido.' })
  startsAt!: Date;

  @ApiProperty({ example: 12 })
  contact!: number;

  @ApiProperty({ example: 10 })
  agent!: number;

  @ApiProperty({ example: 1 })
  human!: number;
}

class ConversationAwaitingHumanResponseDto implements ConversationAwaitingHuman {
  @ApiProperty({ format: 'uuid' })
  conversationId!: string;

  @ApiProperty({ type: ContactResponseDto })
  contact!: ContactResponseDto;

  @ApiProperty({ enum: CONVERSATION_OWNERSHIP_REASONS })
  reason!: ConversationOwnershipReason;

  @ApiProperty({ description: 'Quando a posse do humano começou.' })
  since!: Date;
}

class AwaitingHumanResponseDto {
  @ApiProperty({ example: 6 })
  count!: number;

  @ApiProperty({
    type: [ConversationAwaitingHumanResponseDto],
    description: 'As cinco mais antigas.',
  })
  oldest!: ConversationAwaitingHumanResponseDto[];
}

export class ConversationInsightsResponseDto implements ConversationInsights {
  @ApiProperty({ type: ConversationCountsResponseDto })
  conversations!: ConversationCountsResponseDto;

  @ApiProperty({ example: 129 })
  resolvedByAgent!: number;

  @ApiProperty({
    example: 19,
    description:
      'Handoffs do agente ou do sistema; não conta quando o humano assume.',
  })
  handedOff!: number;

  @ApiProperty({ example: 5 })
  humanTakeovers!: number;

  @ApiProperty({ type: [HandoffReasonCountResponseDto] })
  handoffsByReason!: HandoffReasonCountResponseDto[];

  @ApiProperty({ type: [MessagesInIntervalResponseDto] })
  messagesByInterval!: MessagesInIntervalResponseDto[];

  @ApiProperty({
    type: AwaitingHumanResponseDto,
    description: 'Não depende da janela: o que espera um humano agora.',
  })
  awaitingHuman!: AwaitingHumanResponseDto;
}
