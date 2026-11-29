import { randomUUIDv7 } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { and, desc, eq, isNull, type SQL } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import { ConversationPort } from '../application/conversation.port.js';
import {
  Conversation,
  type ConversationOwner,
} from '../domain/conversation.entity.js';
import {
  contacts,
  conversationOwners,
  conversations,
} from './conversations.schema.js';

type ConversationRow = typeof conversations.$inferSelect;
type ConversationOwnerRow = typeof conversationOwners.$inferSelect;

@Injectable()
export class ConversationRepository implements ConversationPort {
  constructor(private readonly database: DatabaseClient) {}

  findById(id: string): Promise<Conversation | null> {
    return this.findOne(eq(conversations.id, id));
  }

  findByContact(contactId: string): Promise<Conversation | null> {
    return this.findOne(eq(conversations.contactId, contactId));
  }

  async destinationOf(
    conversationId: string,
  ): Promise<{ channelConnectionId: string; contactAddress: string } | null> {
    const [row] = await this.database.db
      .select({
        channelConnectionId: conversations.channelConnectionId,
        contactAddress: contacts.address,
      })
      .from(conversations)
      .innerJoin(contacts, eq(contacts.id, conversations.contactId))
      .where(eq(conversations.id, conversationId));
    return row ?? null;
  }

  async addIfAbsent(conversation: Conversation): Promise<Conversation> {
    const added = await this.database.db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(conversations)
        .values(toConversationRow(conversation))
        .onConflictDoNothing({
          target: [conversations.channelConnectionId, conversations.contactId],
        })
        .returning();
      if (!inserted) return false;

      await tx.insert(conversationOwners).values(toFirstOwnerRow(conversation));
      return true;
    });
    if (added) return conversation;

    // The insert only skips when the row exists, so the lookup finds it unless it lost its open ownership.
    const existing = await this.findByContact(conversation.contactId);
    if (!existing) {
      throw new Error(
        `Conversation of contact ${conversation.contactId} has no current owner`,
      );
    }
    return existing;
  }

  async lastAgentOf(conversationId: string): Promise<string | null> {
    const [row] = await this.database.db
      .select({ agentId: conversationOwners.agentId })
      .from(conversationOwners)
      .where(
        and(
          eq(conversationOwners.conversationId, conversationId),
          eq(conversationOwners.ownerType, 'agent'),
        ),
      )
      .orderBy(desc(conversationOwners.startedAt))
      .limit(1);
    return row?.agentId ?? null;
  }

  async changeOwner(
    conversationId: string,
    owner: ConversationOwner,
  ): Promise<void> {
    const now = new Date();
    await this.database.db.transaction(async (tx) => {
      await tx
        .update(conversationOwners)
        .set({ endedAt: now, updatedAt: now })
        .where(
          and(
            eq(conversationOwners.conversationId, conversationId),
            isNull(conversationOwners.endedAt),
          ),
        );
      await tx.insert(conversationOwners).values({
        id: randomUUIDv7(),
        conversationId,
        ownerType: owner.type,
        agentId: owner.type === 'agent' ? owner.agentId : null,
        startedAt: now,
        endedAt: null,
        createdAt: now,
        updatedAt: now,
      });
    });
  }

  private async findOne(where: SQL): Promise<Conversation | null> {
    const [row] = await this.database.db
      .select()
      .from(conversations)
      .innerJoin(
        conversationOwners,
        and(
          eq(conversationOwners.conversationId, conversations.id),
          isNull(conversationOwners.endedAt),
        ),
      )
      .where(where);
    return row ? toEntity(row.conversations, row.conversation_owners) : null;
  }
}

function toConversationRow(conversation: Conversation): ConversationRow {
  return {
    id: conversation.id,
    channelConnectionId: conversation.channelConnectionId,
    contactId: conversation.contactId,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
}

function toFirstOwnerRow(conversation: Conversation): ConversationOwnerRow {
  const { ownership } = conversation;
  return {
    id: ownership.id,
    conversationId: conversation.id,
    ownerType: ownership.owner.type,
    agentId: ownership.owner.type === 'agent' ? ownership.owner.agentId : null,
    startedAt: ownership.startedAt,
    endedAt: null,
    createdAt: conversation.createdAt,
    updatedAt: conversation.createdAt,
  };
}

function toEntity(
  row: ConversationRow,
  ownerRow: ConversationOwnerRow,
): Conversation {
  return new Conversation({
    id: row.id,
    channelConnectionId: row.channelConnectionId,
    contactId: row.contactId,
    ownership: {
      id: ownerRow.id,
      owner: ownerOf(ownerRow),
      startedAt: ownerRow.startedAt,
    },
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

function ownerOf(row: ConversationOwnerRow): ConversationOwner {
  // The table check guarantees an agent ownership always has its agent id.
  return row.ownerType === 'agent'
    ? { type: 'agent', agentId: row.agentId as string }
    : { type: 'human' };
}
