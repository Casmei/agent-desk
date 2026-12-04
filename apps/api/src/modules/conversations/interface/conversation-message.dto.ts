import { ApiProperty } from '@nestjs/swagger';
import type {
  ConversationMessage,
  RepliedMessage,
} from '../application/message.port.js';
import type {
  AttachmentFileType,
  MessageAuthor,
  MessageDirection,
  MessageStatus,
} from '../domain/message.entity.js';

export class MessageAttachmentResponseDto {
  @ApiProperty({ enum: ['image'] })
  fileType!: AttachmentFileType;

  @ApiProperty({ example: 'https://loja.example/fotos/tenis-38.jpg' })
  url!: string;
}

export class RepliedMessageResponseDto implements RepliedMessage {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['contact', 'agent', 'human'] })
  author!: MessageAuthor;

  @ApiProperty({ example: 'iPhone 12 Pro Max 128gb' })
  content!: string;

  @ApiProperty({ description: 'Áudio que o MVP não guarda nem transcreve.' })
  isAudio!: boolean;

  @ApiProperty({
    description: 'A mensagem tem uma foto; o conteúdo é a legenda.',
  })
  isImage!: boolean;

  @ApiProperty()
  sentAt!: Date;
}

export class ConversationMessageResponseDto implements ConversationMessage {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['inbound', 'outbound'] })
  direction!: MessageDirection;

  @ApiProperty({ enum: ['contact', 'agent', 'human'] })
  author!: MessageAuthor;

  @ApiProperty({ example: 'Tem o tênis 38 na cor preta?' })
  content!: string;

  @ApiProperty({ description: 'Áudio que o MVP não guarda nem transcreve.' })
  isAudio!: boolean;

  @ApiProperty({
    type: MessageAttachmentResponseDto,
    nullable: true,
    description: 'Arquivo enviado com a mensagem; o conteúdo é a legenda.',
  })
  attachment!: MessageAttachmentResponseDto | null;

  @ApiProperty({
    type: RepliedMessageResponseDto,
    nullable: true,
    description:
      'A mensagem anterior da conversa que esta responde (no WhatsApp, a mensagem citada).',
  })
  inReplyTo!: RepliedMessageResponseDto | null;

  @ApiProperty({ enum: ['received', 'pending', 'sent', 'failed'] })
  status!: MessageStatus;

  @ApiProperty()
  sentAt!: Date;
}

export class ConversationMessagePageResponseDto {
  @ApiProperty({
    type: [ConversationMessageResponseDto],
    description: 'Da mais nova para a mais antiga.',
  })
  items!: ConversationMessageResponseDto[];

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Cursor da página com as mensagens anteriores; nulo na página com a mais antiga.',
  })
  nextCursor!: string | null;
}
