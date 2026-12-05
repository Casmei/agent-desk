import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import type {
  ConversationListItem,
  ConversationOwnershipEntry,
  ConversationSummary,
} from '../application/conversation.port.js';
import {
  CONVERSATION_OWNERSHIP_REASONS,
  type ConversationOwner,
  type ConversationOwnershipReason,
} from '../domain/conversation.entity.js';
import type { MessageAuthor, MessageStatus } from '../domain/message.entity.js';
import { PageQueryDto } from './page.dto.js';

export class ListConversationsQueryDto extends PageQueryDto {
  @ApiPropertyOptional({
    description:
      'Busca no nome, no telefone e no endereço do contato e no texto de qualquer mensagem, sem diferenciar maiúsculas nem acentos.',
    example: 'julia',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  q?: string;

  @ApiPropertyOptional({ enum: ['human', 'agent'] })
  @IsOptional()
  @IsIn(['human', 'agent'])
  owner?: ConversationOwner['type'];
}

export class ContactResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: '100000000000001@lid' })
  address!: string;

  @ApiProperty({
    description: 'Dados do canal do contato (`ContactDetails`).',
    example: {
      channel: 'whatsapp',
      profileName: 'Mariana Souza',
      phone: '+5531999999999',
    },
  })
  details!: Record<string, unknown>;
}

class LastMessageResponseDto {
  @ApiProperty({ enum: ['contact', 'agent', 'human'] })
  author!: MessageAuthor;

  @ApiProperty({ example: 'Tem o tênis 38 na cor preta?' })
  content!: string;

  @ApiProperty({ description: 'Áudio que o MVP não guarda nem transcreve.' })
  isAudio!: boolean;

  @ApiProperty({ enum: ['received', 'pending', 'sent', 'failed'] })
  status!: MessageStatus;

  @ApiProperty()
  sentAt!: Date;
}

class ConversationOwnerResponseDto {
  @ApiProperty({ enum: ['agent', 'human'] })
  type!: ConversationOwner['type'];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Só quando `type` é `agent`.',
  })
  agentId?: string;
}

export class ConversationSummaryResponseDto implements ConversationSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  channelConnectionId!: string;

  @ApiProperty()
  lastMessageAt!: Date;

  @ApiProperty({ type: ContactResponseDto })
  contact!: ContactResponseDto;

  @ApiProperty({ type: LastMessageResponseDto })
  lastMessage!: LastMessageResponseDto;

  @ApiProperty({ type: ConversationOwnerResponseDto })
  owner!: ConversationOwner;
}

export class ConversationListItemResponseDto
  extends ConversationSummaryResponseDto
  implements ConversationListItem
{
  @ApiProperty({
    description:
      'Verdadeiro se o usuário nunca leu a conversa ou se chegou mensagem depois da leitura.',
  })
  unread!: boolean;
}

export class ConversationListPageResponseDto {
  @ApiProperty({ type: [ConversationListItemResponseDto] })
  items!: ConversationListItemResponseDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Cursor da próxima página; nulo na última.',
  })
  nextCursor!: string | null;
}

export class ConversationOwnershipResponseDto implements ConversationOwnershipEntry {
  @ApiProperty({ type: ConversationOwnerResponseDto })
  owner!: ConversationOwner;

  @ApiProperty({
    enum: CONVERSATION_OWNERSHIP_REASONS,
    description: 'Por que a posse começou.',
  })
  reason!: ConversationOwnershipReason;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'O resumo que o agente deixou para o humano ao pedir o handoff; nulo nos outros motivos.',
  })
  summary!: string | null;

  @ApiProperty()
  startedAt!: Date;

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'Nulo na posse aberta, a do dono atual.',
  })
  endedAt!: Date | null;
}
