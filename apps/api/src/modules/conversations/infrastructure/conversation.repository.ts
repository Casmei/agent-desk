import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { ConversationPort } from '../application/conversation.port.js';
import { Conversation } from '../domain/conversation.entity.js';
import { conversations } from './conversations.schema.js';

type ConversationRow = typeof conversations.$inferSelect;

@Injectable()
export class ConversationRepository implements ConversationPort {
  constructor(private readonly database: DatabaseClient) {}

  async findById(id: string): Promise<Conversation | null> {
    const [row] = await this.database.db
      .select()
      .from(conversations)
      .where(eq(conversations.id, id));
    return row ? toEntity(row) : null;
  }

  async findByContact(contactId: string): Promise<Conversation | null> {
    const [row] = await this.database.db
      .select()
      .from(conversations)
      .where(eq(conversations.contactId, contactId));
    return row ? toEntity(row) : null;
  }

  async addIfAbsent(conversation: Conversation): Promise<Conversation> {
    const [inserted] = await this.database.db
      .insert(conversations)
      .values(toRow(conversation))
      .onConflictDoNothing({
        target: [conversations.channelConnectionId, conversations.contactId],
      })
      .returning();
    if (inserted) return toEntity(inserted);

    // The insert only skips when the row exists, so the lookup always finds it.
    return (await this.findByContact(conversation.contactId)) as Conversation;
  }
}

function toRow(conversation: Conversation): ConversationRow {
  return {
    id: conversation.id,
    channelConnectionId: conversation.channelConnectionId,
    contactId: conversation.contactId,
    ownerType: conversation.owner.type,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
}

function toEntity(row: ConversationRow): Conversation {
  return new Conversation({
    id: row.id,
    channelConnectionId: row.channelConnectionId,
    contactId: row.contactId,
    owner: { type: row.ownerType },
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}
