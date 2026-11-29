import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ReleasedConversation } from '../application/release-conversation.use-case.js';
import type { TakenOverConversation } from '../application/take-over-conversation.use-case.js';
import type { ConversationOwner } from '../domain/conversation.entity.js';

export class ConversationOwnerDto {
  @ApiProperty({ enum: ['agent', 'human'] })
  type!: ConversationOwner['type'];

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Só quando o dono é o agente.',
  })
  agentId?: string;
}

export class ReleasedConversationResponseDto implements ReleasedConversation {
  @ApiProperty({ format: 'uuid' })
  conversationId!: string;

  @ApiProperty({ type: ConversationOwnerDto })
  owner!: ConversationOwner;

  @ApiProperty({
    description: 'false quando a conversa já era do agente e nada mudou.',
  })
  released!: boolean;
}

export class TakenOverConversationResponseDto implements TakenOverConversation {
  @ApiProperty({ format: 'uuid' })
  conversationId!: string;

  @ApiProperty({ type: ConversationOwnerDto })
  owner!: ConversationOwner;

  @ApiProperty({
    description: 'false quando a conversa já era do humano e nada mudou.',
  })
  takenOver!: boolean;
}
