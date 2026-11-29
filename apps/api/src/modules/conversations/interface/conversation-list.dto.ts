import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  isUUID,
  Max,
  Min,
} from 'class-validator';
import type {
  ConversationListCursor,
  ConversationListItem,
} from '../application/conversation.port.js';
import type { ConversationOwner } from '../domain/conversation.entity.js';
import type { MessageAuthor, MessageStatus } from '../domain/message.entity.js';

export class ListConversationsQueryDto {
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

  @ApiPropertyOptional({
    description: 'O `nextCursor` da página anterior.',
  })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 30 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 30;
}

class ContactResponseDto {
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

export class ConversationListItemResponseDto implements ConversationListItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  lastMessageAt!: Date;

  @ApiProperty({ type: ContactResponseDto })
  contact!: ContactResponseDto;

  @ApiProperty({ type: LastMessageResponseDto })
  lastMessage!: LastMessageResponseDto;

  @ApiProperty({ type: ConversationOwnerResponseDto })
  owner!: ConversationOwner;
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

export function encodeCursor(cursor: ConversationListCursor): string {
  return Buffer.from(
    JSON.stringify([cursor.lastMessageAt.toISOString(), cursor.id]),
  ).toString('base64url');
}

/** Null when the cursor was not made by `encodeCursor`. */
export function decodeCursor(value: string): ConversationListCursor | null {
  try {
    const decoded: unknown = JSON.parse(
      Buffer.from(value, 'base64url').toString(),
    );
    if (!Array.isArray(decoded) || decoded.length !== 2) return null;
    const [lastMessageAt, id] = decoded;
    if (typeof lastMessageAt !== 'string' || !isUUID(id)) return null;
    const date = new Date(lastMessageAt);
    return Number.isNaN(date.getTime()) ? null : { lastMessageAt: date, id };
  } catch {
    return null;
  }
}
