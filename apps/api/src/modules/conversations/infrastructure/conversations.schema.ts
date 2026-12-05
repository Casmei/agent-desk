import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { agents } from '../../agent/infrastructure/agents.schema.js';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';
import { users } from '../../users/infrastructure/users.schema.js';
import type {
  ConversationOwner,
  ConversationOwnershipReason,
} from '../domain/conversation.entity.js';
import type {
  AttachmentFileType,
  MessageAuthor,
  MessageDirection,
  MessageStatus,
} from '../domain/message.entity.js';

export const contacts = pgTable(
  'contacts',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    channelConnectionId: uuid('channel_connection_id').notNull(),
    address: text('address').notNull(),
    channelDetails: jsonb('channel_details')
      .$type<Record<string, unknown>>()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'contacts_channel_connection_business_fk',
      columns: [table.channelConnectionId, table.businessId],
      foreignColumns: [channelConnections.id, channelConnections.businessId],
    }),
    index('contacts_business_id_idx').on(table.businessId),
    unique('contacts_id_business_id_unique').on(table.id, table.businessId),
    uniqueIndex('contacts_channel_connection_id_address_key').on(
      table.channelConnectionId,
      table.address,
    ),
  ],
);

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    channelConnectionId: uuid('channel_connection_id').notNull(),
    contactId: uuid('contact_id').notNull(),
    lastMessageAt: timestamp('last_message_at', {
      withTimezone: true,
    }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'conversations_channel_connection_business_fk',
      columns: [table.channelConnectionId, table.businessId],
      foreignColumns: [channelConnections.id, channelConnections.businessId],
    }),
    foreignKey({
      name: 'conversations_contact_business_fk',
      columns: [table.contactId, table.businessId],
      foreignColumns: [contacts.id, contacts.businessId],
    }),
    unique('conversations_id_business_id_unique').on(
      table.id,
      table.businessId,
    ),
    uniqueIndex('conversations_channel_connection_id_contact_id_key').on(
      table.channelConnectionId,
      table.contactId,
    ),
    index('conversations_contact_id_idx').on(table.contactId),
    // Pages the inbox of a business by its last message.
    index('conversations_business_id_last_message_at_id_idx').on(
      table.businessId,
      table.lastMessageAt.desc(),
      table.id.desc(),
    ),
  ],
);

export const conversationOwners = pgTable(
  'conversation_owners',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    conversationId: uuid('conversation_id').notNull(),
    ownerType: text('owner_type').$type<ConversationOwner['type']>().notNull(),
    agentId: uuid('agent_id'),
    reason: text('reason').$type<ConversationOwnershipReason>().notNull(),
    summary: text('summary'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'conversation_owners_conversation_business_fk',
      columns: [table.conversationId, table.businessId],
      foreignColumns: [conversations.id, conversations.businessId],
    }),
    foreignKey({
      name: 'conversation_owners_agent_business_fk',
      columns: [table.agentId, table.businessId],
      foreignColumns: [agents.id, agents.businessId],
    }),
    index('conversation_owners_business_id_idx').on(table.businessId),
    uniqueIndex('conversation_owners_conversation_id_key')
      .on(table.conversationId)
      .where(sql`${table.endedAt} is null`),
    index('conversation_owners_conversation_id_idx').on(table.conversationId),
    index('conversation_owners_agent_id_idx').on(table.agentId),
    check(
      'conversation_owners_owner_type_agent_id_check',
      sql`(${table.ownerType} = 'agent') = (${table.agentId} is not null)`,
    ),
  ],
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    channelConnectionId: uuid('channel_connection_id').notNull(),
    conversationId: uuid('conversation_id').notNull(),
    externalId: text('external_id'),
    direction: text('direction').$type<MessageDirection>().notNull(),
    author: text('author').$type<MessageAuthor>().notNull(),
    status: text('status').$type<MessageStatus>().notNull().default('received'),
    content: text('content').notNull(),
    inReplyToMessageId: uuid('in_reply_to_message_id'),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'messages_in_reply_to_message_business_fk',
      columns: [table.inReplyToMessageId, table.businessId],
      foreignColumns: [table.id, table.businessId],
    }),
    index('messages_in_reply_to_message_id_idx').on(table.inReplyToMessageId),
    foreignKey({
      name: 'messages_channel_connection_business_fk',
      columns: [table.channelConnectionId, table.businessId],
      foreignColumns: [channelConnections.id, channelConnections.businessId],
    }),
    foreignKey({
      name: 'messages_conversation_business_fk',
      columns: [table.conversationId, table.businessId],
      foreignColumns: [conversations.id, conversations.businessId],
    }),
    unique('messages_id_business_id_unique').on(table.id, table.businessId),
    index('messages_business_id_idx').on(table.businessId),
    // Counts the messages of a business in a time window (home screen insights).
    index('messages_business_id_sent_at_idx').on(
      table.businessId,
      table.sentAt,
    ),
    uniqueIndex('messages_channel_connection_id_external_id_key').on(
      table.channelConnectionId,
      table.externalId,
    ),
    // Covers the conversation FK and pages the thread by (sent_at, id).
    index('messages_conversation_id_sent_at_id_idx').on(
      table.conversationId,
      table.sentAt.desc(),
      table.id.desc(),
    ),
  ],
);

export const attachments = pgTable(
  'attachments',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    messageId: uuid('message_id').notNull(),
    fileType: text('file_type').$type<AttachmentFileType>().notNull(),
    externalUrl: text('external_url').notNull(),
    storageKey: text('storage_key'),
    meta: jsonb('meta').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'attachments_message_business_fk',
      columns: [table.messageId, table.businessId],
      foreignColumns: [messages.id, messages.businessId],
    }).onDelete('cascade'),
    index('attachments_business_id_idx').on(table.businessId),
    index('attachments_message_id_idx').on(table.messageId),
  ],
);

export const conversationReads = pgTable(
  'conversation_reads',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    conversationId: uuid('conversation_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    readAt: timestamp('read_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'conversation_reads_conversation_business_fk',
      columns: [table.conversationId, table.businessId],
      foreignColumns: [conversations.id, conversations.businessId],
    }),
    index('conversation_reads_business_id_idx').on(table.businessId),
    // One read per user and conversation; also covers the conversation FK and the inbox lookup.
    uniqueIndex('conversation_reads_conversation_id_user_id_key').on(
      table.conversationId,
      table.userId,
    ),
    index('conversation_reads_user_id_idx').on(table.userId),
  ],
);
