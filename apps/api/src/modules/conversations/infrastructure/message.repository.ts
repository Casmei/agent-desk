import { Injectable } from '@nestjs/common';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { MessagePort } from '../application/message.port.js';
import type { Message } from '../domain/message.entity.js';
import { messages } from './conversations.schema.js';

type MessageRow = typeof messages.$inferSelect;

@Injectable()
export class MessageRepository implements MessagePort {
  constructor(private readonly database: DatabaseClient) {}

  async addIfAbsent(message: Message): Promise<void> {
    await this.database.db
      .insert(messages)
      .values(toRow(message))
      .onConflictDoNothing({
        target: [messages.channelConnectionId, messages.externalId],
      });
  }
}

function toRow(message: Message): MessageRow {
  return {
    id: message.id,
    channelConnectionId: message.channelConnectionId,
    conversationId: message.conversationId,
    externalId: message.externalId,
    direction: message.direction,
    author: message.author,
    status: message.status,
    content: message.content,
    sentAt: message.sentAt,
    createdAt: message.createdAt,
    updatedAt: message.updatedAt,
  };
}
