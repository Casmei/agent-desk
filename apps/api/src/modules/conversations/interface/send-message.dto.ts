import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import type { MessageOutput } from '../application/send-conversation-message.use-case.js';
import type {
  MessageAuthor,
  MessageDirection,
  MessageStatus,
} from '../domain/message.entity.js';

export class SendMessageDto {
  @ApiProperty({ example: 'Temos sim, custa R$ 50.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  text!: string;
}

export class MessageResponseDto implements MessageOutput {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  conversationId!: string;

  @ApiProperty({ enum: ['inbound', 'outbound'] })
  direction!: MessageDirection;

  @ApiProperty({ enum: ['contact', 'agent', 'human'] })
  author!: MessageAuthor;

  @ApiProperty({ enum: ['received', 'pending', 'sent', 'failed'] })
  status!: MessageStatus;

  @ApiProperty()
  content!: string;

  @ApiProperty()
  sentAt!: Date;
}
