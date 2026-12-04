import { Injectable } from '@nestjs/common';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  gt,
  inArray,
  lt,
  lte,
  or,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import {
  type ContactMessage,
  type MessageCursor,
  type ConversationHistoryMessage,
  type DeliveryOutcome,
  type MessageDelivery,
  MessagePort,
  type RepliedMessage,
  type StoredConversationMessage,
} from '../application/message.port.js';
import { AUDIO_CONTENT, type Message } from '../domain/message.entity.js';
import {
  attachments,
  contacts,
  conversations,
  messages,
} from './conversations.schema.js';

type MessageRow = typeof messages.$inferSelect;

const repliedMessages = alias(messages, 'replied_messages');
const repliedAttachments = alias(attachments, 'replied_attachments');

const repliedColumns = {
  repliedId: repliedMessages.id,
  repliedAuthor: repliedMessages.author,
  repliedContent: repliedMessages.content,
  repliedSentAt: repliedMessages.sentAt,
  repliedAttachmentId: repliedAttachments.id,
};

@Injectable()
export class MessageRepository implements MessagePort {
  constructor(private readonly database: DatabaseClient) {}

  async addIfAbsent(message: Message): Promise<boolean> {
    return this.database.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(messages)
        .values(toRow(message))
        .onConflictDoNothing({
          target: [messages.channelConnectionId, messages.externalId],
        })
        .returning({ id: messages.id });
      if (inserted.length === 0) return false;

      if (message.attachment) {
        await tx.insert(attachments).values({
          id: message.attachment.id,
          businessId: message.businessId,
          messageId: message.id,
          fileType: message.attachment.fileType,
          externalUrl: message.attachment.externalUrl,
          storageKey: message.attachment.storageKey,
          createdAt: message.createdAt,
        });
      }
      return true;
    });
  }

  async hasExternalId(
    businessId: string,
    channelConnectionId: string,
    externalId: string,
  ): Promise<boolean> {
    const [row] = await this.database.db
      .select({ id: messages.id })
      .from(messages)
      .where(
        and(
          eq(messages.businessId, businessId),
          eq(messages.channelConnectionId, channelConnectionId),
          eq(messages.externalId, externalId),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  async findIdByExternalId(
    businessId: string,
    conversationId: string,
    externalId: string,
  ): Promise<string | null> {
    const [row] = await this.database.db
      .select({ id: messages.id })
      .from(messages)
      .where(
        and(
          eq(messages.businessId, businessId),
          eq(messages.conversationId, conversationId),
          eq(messages.externalId, externalId),
        ),
      )
      .limit(1);
    return row?.id ?? null;
  }

  async hasPendingOutbound({
    businessId,
    channelConnectionId,
    contactAddress,
    text,
  }: {
    businessId: string;
    channelConnectionId: string;
    contactAddress: string;
    text: string;
  }): Promise<boolean> {
    const [row] = await this.database.db
      .select({ id: messages.id })
      .from(messages)
      .innerJoin(conversations, eq(conversations.id, messages.conversationId))
      .innerJoin(contacts, eq(contacts.id, conversations.contactId))
      .where(
        and(
          eq(messages.businessId, businessId),
          eq(messages.channelConnectionId, channelConnectionId),
          eq(contacts.address, contactAddress),
          eq(messages.status, 'pending'),
          eq(messages.content, text),
        ),
      )
      .limit(1);
    return row !== undefined;
  }

  async findDelivery(
    businessId: string,
    messageId: string,
  ): Promise<MessageDelivery | null> {
    const [row] = await this.database.db
      .select({
        messageId: messages.id,
        channelConnectionId: messages.channelConnectionId,
        contactAddress: contacts.address,
        text: messages.content,
        status: messages.status,
        imageUrl: attachments.externalUrl,
      })
      .from(messages)
      .innerJoin(conversations, eq(conversations.id, messages.conversationId))
      .innerJoin(contacts, eq(contacts.id, conversations.contactId))
      .leftJoin(attachments, eq(attachments.messageId, messages.id))
      .where(
        and(eq(messages.businessId, businessId), eq(messages.id, messageId)),
      );
    if (!row) return null;
    const { imageUrl, ...delivery } = row;
    return { ...delivery, image: imageUrl === null ? null : { url: imageUrl } };
  }

  async contactMessagesOf(
    businessId: string,
    conversationId: string,
    sentAfter: Date | null,
  ): Promise<ContactMessage[]> {
    return this.database.db
      .select({
        id: messages.id,
        content: messages.content,
        sentAt: messages.sentAt,
      })
      .from(messages)
      .where(
        and(
          eq(messages.businessId, businessId),
          eq(messages.conversationId, conversationId),
          eq(messages.author, 'contact'),
          sentAfter ? gt(messages.sentAt, sentAfter) : undefined,
        ),
      )
      .orderBy(asc(messages.sentAt), asc(messages.id));
  }

  async historyOf(
    businessId: string,
    conversationId: string,
    until: Date,
    limit: number,
  ): Promise<ConversationHistoryMessage[]> {
    const latestFirst = await this.database.db
      .select({
        author: messages.author,
        content: messages.content,
        sentAt: messages.sentAt,
        attachmentId: attachments.id,
        ...repliedColumns,
      })
      .from(messages)
      .leftJoin(attachments, eq(attachments.messageId, messages.id))
      .leftJoin(
        repliedMessages,
        eq(repliedMessages.id, messages.inReplyToMessageId),
      )
      .leftJoin(
        repliedAttachments,
        eq(repliedAttachments.messageId, repliedMessages.id),
      )
      .where(
        and(
          eq(messages.businessId, businessId),
          eq(messages.conversationId, conversationId),
          lte(messages.sentAt, until),
        ),
      )
      .orderBy(desc(messages.sentAt), desc(messages.id))
      .limit(limit);
    return latestFirst
      .reverse()
      .map(({ author, content, sentAt, attachmentId, ...replied }) => ({
        author,
        content,
        isAudio: content === AUDIO_CONTENT,
        // Images are the only attachment type so far.
        isImage: attachmentId !== null,
        inReplyTo: repliedMessageOf(replied),
        sentAt,
      }));
  }

  async messagesOf({
    businessId,
    conversationId,
    before,
    limit,
  }: {
    businessId: string;
    conversationId: string;
    before: MessageCursor | null;
    limit: number;
  }): Promise<StoredConversationMessage[]> {
    const rows = await this.database.db
      .select({
        id: messages.id,
        direction: messages.direction,
        author: messages.author,
        content: messages.content,
        status: messages.status,
        sentAt: messages.sentAt,
        attachmentFileType: attachments.fileType,
        attachmentExternalUrl: attachments.externalUrl,
        attachmentStorageKey: attachments.storageKey,
        ...repliedColumns,
      })
      .from(messages)
      .leftJoin(attachments, eq(attachments.messageId, messages.id))
      .leftJoin(
        repliedMessages,
        eq(repliedMessages.id, messages.inReplyToMessageId),
      )
      .leftJoin(
        repliedAttachments,
        eq(repliedAttachments.messageId, repliedMessages.id),
      )
      .where(
        and(
          eq(messages.businessId, businessId),
          eq(messages.conversationId, conversationId),
          before
            ? or(
                lt(messages.sentAt, before.sentAt),
                and(
                  eq(messages.sentAt, before.sentAt),
                  lt(messages.id, before.id),
                ),
              )
            : undefined,
        ),
      )
      .orderBy(desc(messages.sentAt), desc(messages.id))
      .limit(limit);
    return rows.map(
      ({
        attachmentFileType,
        attachmentExternalUrl,
        attachmentStorageKey,
        repliedId,
        repliedAuthor,
        repliedContent,
        repliedSentAt,
        repliedAttachmentId,
        ...row
      }) => ({
        ...row,
        isAudio: row.content === AUDIO_CONTENT,
        attachment:
          attachmentFileType && attachmentExternalUrl
            ? {
                fileType: attachmentFileType,
                externalUrl: attachmentExternalUrl,
                storageKey: attachmentStorageKey,
              }
            : null,
        inReplyTo: repliedMessageOf({
          repliedId,
          repliedAuthor,
          repliedContent,
          repliedSentAt,
          repliedAttachmentId,
        }),
      }),
    );
  }

  async countAgentMessagesSince(
    businessId: string,
    channelConnectionId: string,
    since: Date,
  ): Promise<number> {
    const [row] = await this.database.db
      .select({ count: count() })
      .from(messages)
      .where(
        and(
          eq(messages.businessId, businessId),
          eq(messages.channelConnectionId, channelConnectionId),
          eq(messages.author, 'agent'),
          inArray(messages.status, ['pending', 'sent']),
          gte(messages.sentAt, since),
        ),
      );
    return row?.count ?? 0;
  }

  async recordDelivery(
    businessId: string,
    messageId: string,
    outcome: DeliveryOutcome,
  ): Promise<void> {
    await this.database.db
      .update(messages)
      .set({
        status: outcome.status,
        ...(outcome.status === 'sent' && { externalId: outcome.externalId }),
        updatedAt: new Date(),
      })
      .where(
        and(eq(messages.businessId, businessId), eq(messages.id, messageId)),
      );
  }
}

function toRow(message: Message): MessageRow {
  return {
    id: message.id,
    businessId: message.businessId,
    channelConnectionId: message.channelConnectionId,
    conversationId: message.conversationId,
    externalId: message.externalId,
    direction: message.direction,
    author: message.author,
    status: message.status,
    content: message.content,
    inReplyToMessageId: message.inReplyToMessageId,
    sentAt: message.sentAt,
    createdAt: message.createdAt,
    updatedAt: message.updatedAt,
  };
}

function repliedMessageOf(row: {
  repliedId: string | null;
  repliedAuthor: RepliedMessage['author'] | null;
  repliedContent: string | null;
  repliedSentAt: Date | null;
  repliedAttachmentId: string | null;
}): RepliedMessage | null {
  if (
    row.repliedId === null ||
    row.repliedAuthor === null ||
    row.repliedContent === null ||
    row.repliedSentAt === null
  )
    return null;
  return {
    id: row.repliedId,
    author: row.repliedAuthor,
    content: row.repliedContent,
    isAudio: row.repliedContent === AUDIO_CONTENT,
    isImage: row.repliedAttachmentId !== null,
    sentAt: row.repliedSentAt,
  };
}
