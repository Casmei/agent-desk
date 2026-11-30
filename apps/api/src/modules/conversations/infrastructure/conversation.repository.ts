import { randomUUIDv7 } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  gte,
  isNull,
  lt,
  or,
  type SQL,
  type SQLWrapper,
  sql,
} from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import {
  type ConversationListItem,
  type ConversationSummary,
  type ConversationListQuery,
  type ConversationOwnershipEntry,
  ConversationPort,
} from '../application/conversation.port.js';
import {
  Conversation,
  type ConversationOwner,
  type ConversationOwnershipReason,
} from '../domain/conversation.entity.js';
import { AUDIO_CONTENT } from '../domain/message.entity.js';
import {
  contacts,
  conversationOwners,
  conversationReads,
  conversations,
  messages,
} from './conversations.schema.js';

type ConversationRow = typeof conversations.$inferSelect;
type ConversationOwnerRow = typeof conversationOwners.$inferSelect;

@Injectable()
export class ConversationRepository implements ConversationPort {
  constructor(private readonly database: DatabaseClient) {}

  findById(businessId: string, id: string): Promise<Conversation | null> {
    return this.findOne(
      and(eq(conversations.businessId, businessId), eq(conversations.id, id)),
    );
  }

  findByContact(
    businessId: string,
    contactId: string,
  ): Promise<Conversation | null> {
    return this.findOne(
      and(
        eq(conversations.businessId, businessId),
        eq(conversations.contactId, contactId),
      ),
    );
  }

  async destinationOf(
    businessId: string,
    conversationId: string,
  ): Promise<{ channelConnectionId: string; contactAddress: string } | null> {
    const [row] = await this.database.db
      .select({
        channelConnectionId: conversations.channelConnectionId,
        contactAddress: contacts.address,
      })
      .from(conversations)
      .innerJoin(contacts, eq(contacts.id, conversations.contactId))
      .where(
        and(
          eq(conversations.businessId, businessId),
          eq(conversations.id, conversationId),
        ),
      );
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
    const existing = await this.findByContact(
      conversation.businessId,
      conversation.contactId,
    );
    if (!existing) {
      throw new Error(
        `Conversation of contact ${conversation.contactId} has no current owner`,
      );
    }
    return existing;
  }

  async lastAgentOf(
    businessId: string,
    conversationId: string,
  ): Promise<string | null> {
    const [row] = await this.database.db
      .select({ agentId: conversationOwners.agentId })
      .from(conversationOwners)
      .where(
        and(
          eq(conversationOwners.businessId, businessId),
          eq(conversationOwners.conversationId, conversationId),
          eq(conversationOwners.ownerType, 'agent'),
        ),
      )
      .orderBy(desc(conversationOwners.startedAt))
      .limit(1);
    return row?.agentId ?? null;
  }

  async changeOwner(
    businessId: string,
    conversationId: string,
    owner: ConversationOwner,
    reason: ConversationOwnershipReason,
    summary: string | null = null,
  ): Promise<void> {
    const now = new Date();
    await this.database.db.transaction(async (tx) => {
      await tx
        .update(conversationOwners)
        .set({ endedAt: now, updatedAt: now })
        .where(
          and(
            eq(conversationOwners.businessId, businessId),
            eq(conversationOwners.conversationId, conversationId),
            isNull(conversationOwners.endedAt),
          ),
        );
      await tx.insert(conversationOwners).values({
        id: randomUUIDv7(),
        businessId,
        conversationId,
        ownerType: owner.type,
        agentId: owner.type === 'agent' ? owner.agentId : null,
        reason,
        summary,
        startedAt: now,
        endedAt: null,
        createdAt: now,
        updatedAt: now,
      });
    });
  }

  async touch(
    businessId: string,
    conversationId: string,
    sentAt: Date,
  ): Promise<void> {
    await this.database.db
      .update(conversations)
      .set({ lastMessageAt: sentAt, updatedAt: new Date() })
      .where(
        and(
          eq(conversations.businessId, businessId),
          eq(conversations.id, conversationId),
          lt(conversations.lastMessageAt, sentAt),
        ),
      );
  }

  list(query: ConversationListQuery): Promise<ConversationListItem[]> {
    return this.summaries(
      and(
        eq(conversations.businessId, query.businessId),
        query.owner ? eq(conversationOwners.ownerType, query.owner) : undefined,
        query.before
          ? or(
              lt(conversations.lastMessageAt, query.before.lastMessageAt),
              and(
                eq(conversations.lastMessageAt, query.before.lastMessageAt),
                lt(conversations.id, query.before.id),
              ),
            )
          : undefined,
        query.search ? this.matches(query.search) : undefined,
      ),
      query.limit,
      this.unreadBy(query.userId),
    );
  }

  async findSummary(
    businessId: string,
    id: string,
  ): Promise<ConversationSummary | null> {
    const [found] = await this.summaries(
      and(eq(conversations.businessId, businessId), eq(conversations.id, id)),
      1,
      sql<boolean>`false`,
    );
    if (!found) return null;
    const { unread: _unread, ...summary } = found;
    return summary;
  }

  async markRead(
    businessId: string,
    conversationId: string,
    userId: string,
    readAt: Date,
  ): Promise<void> {
    const now = new Date();
    await this.database.db
      .insert(conversationReads)
      .values({
        id: randomUUIDv7(),
        businessId,
        conversationId,
        userId,
        readAt,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [conversationReads.conversationId, conversationReads.userId],
        set: { readAt, updatedAt: now },
      });
  }

  async ownershipsOf(
    businessId: string,
    conversationId: string,
  ): Promise<ConversationOwnershipEntry[]> {
    const rows = await this.database.db
      .select()
      .from(conversationOwners)
      .where(
        and(
          eq(conversationOwners.businessId, businessId),
          eq(conversationOwners.conversationId, conversationId),
        ),
      )
      .orderBy(asc(conversationOwners.startedAt), asc(conversationOwners.id));
    return rows.map((row) => ({
      owner: ownerOf(row),
      reason: row.reason,
      summary: row.summary,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
    }));
  }

  private async summaries(
    where: SQL | undefined,
    limit: number,
    unread: SQL<boolean>,
  ): Promise<ConversationListItem[]> {
    const lastMessage = this.database.db
      .select({
        author: messages.author,
        content: messages.content,
        status: messages.status,
        sentAt: messages.sentAt,
      })
      .from(messages)
      .where(eq(messages.conversationId, conversations.id))
      .orderBy(desc(messages.sentAt), desc(messages.id))
      .limit(1)
      .as('last_message');

    const rows = await this.database.db
      .select({
        conversation: conversations,
        contact: contacts,
        owner: conversationOwners,
        lastMessage: {
          author: lastMessage.author,
          content: lastMessage.content,
          status: lastMessage.status,
          sentAt: lastMessage.sentAt,
        },
        unread,
      })
      .from(conversations)
      .innerJoin(contacts, eq(contacts.id, conversations.contactId))
      .innerJoin(
        conversationOwners,
        and(
          eq(conversationOwners.conversationId, conversations.id),
          isNull(conversationOwners.endedAt),
        ),
      )
      .innerJoinLateral(lastMessage, sql`true`)
      .where(where)
      .orderBy(desc(conversations.lastMessageAt), desc(conversations.id))
      .limit(limit);

    return rows.map((row) => ({
      id: row.conversation.id,
      channelConnectionId: row.conversation.channelConnectionId,
      lastMessageAt: row.conversation.lastMessageAt,
      contact: {
        id: row.contact.id,
        address: row.contact.address,
        details: row.contact.channelDetails,
      },
      lastMessage: {
        ...row.lastMessage,
        isAudio: row.lastMessage.content === AUDIO_CONTENT,
      },
      owner: ownerOf(row.owner),
      unread: row.unread,
    }));
  }

  /** Unread: the user never read the conversation, or a message arrived after their read. */
  private unreadBy(userId: string): SQL<boolean> {
    return sql<boolean>`not ${exists(
      this.database.db
        .select({ id: conversationReads.id })
        .from(conversationReads)
        .where(
          and(
            eq(conversationReads.conversationId, conversations.id),
            eq(conversationReads.userId, userId),
            gte(conversationReads.readAt, conversations.lastMessageAt),
          ),
        ),
    )}`;
  }

  private matches(search: string): SQL | undefined {
    const pattern = `%${search}%`;
    return or(
      ilikeIgnoringAccents(
        sql`${contacts.channelDetails}->>'profileName'`,
        pattern,
      ),
      ilikeIgnoringAccents(sql`${contacts.channelDetails}->>'phone'`, pattern),
      ilikeIgnoringAccents(contacts.address, pattern),
      exists(
        this.database.db
          .select({ id: messages.id })
          .from(messages)
          .where(
            and(
              eq(messages.conversationId, conversations.id),
              ilikeIgnoringAccents(messages.content, pattern),
            ),
          ),
      ),
    );
  }

  private async findOne(where: SQL | undefined): Promise<Conversation | null> {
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

// Needs the unaccent extension, created by migration 0019.
function ilikeIgnoringAccents(column: SQLWrapper, pattern: string): SQL {
  return sql`unaccent(${column}) ilike unaccent(${pattern})`;
}

function toConversationRow(conversation: Conversation): ConversationRow {
  return {
    id: conversation.id,
    businessId: conversation.businessId,
    channelConnectionId: conversation.channelConnectionId,
    contactId: conversation.contactId,
    lastMessageAt: conversation.lastMessageAt,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
  };
}

function toFirstOwnerRow(conversation: Conversation): ConversationOwnerRow {
  const { ownership } = conversation;
  return {
    id: ownership.id,
    businessId: conversation.businessId,
    conversationId: conversation.id,
    ownerType: ownership.owner.type,
    agentId: ownership.owner.type === 'agent' ? ownership.owner.agentId : null,
    reason: ownership.reason,
    summary: ownership.summary,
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
    businessId: row.businessId,
    channelConnectionId: row.channelConnectionId,
    contactId: row.contactId,
    ownership: {
      id: ownerRow.id,
      owner: ownerOf(ownerRow),
      reason: ownerRow.reason,
      summary: ownerRow.summary,
      startedAt: ownerRow.startedAt,
    },
    lastMessageAt: row.lastMessageAt,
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
