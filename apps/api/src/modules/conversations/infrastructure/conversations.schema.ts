import { sql } from 'drizzle-orm';
import {
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { agents } from '../../agent/infrastructure/agents.schema.js';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';
import type { ConversationOwner } from '../domain/conversation.entity.js';
import type {
  MessageAuthor,
  MessageDirection,
  MessageStatus,
} from '../domain/message.entity.js';

export const contacts = pgTable(
  'contacts',
  {
    id: uuid('id').primaryKey(),
    channelConnectionId: uuid('channel_connection_id')
      .notNull()
      .references(() => channelConnections.id),
    address: text('address').notNull(),
    channelDetails: jsonb('channel_details')
      .$type<Record<string, unknown>>()
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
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
    channelConnectionId: uuid('channel_connection_id')
      .notNull()
      .references(() => channelConnections.id),
    contactId: uuid('contact_id')
      .notNull()
      .references(() => contacts.id),
    lastMessageAt: timestamp('last_message_at', {
      withTimezone: true,
    }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('conversations_channel_connection_id_contact_id_key').on(
      table.channelConnectionId,
      table.contactId,
    ),
    index('conversations_contact_id_idx').on(table.contactId),
    index('conversations_last_message_at_id_idx').on(
      table.lastMessageAt.desc(),
      table.id.desc(),
    ),
  ],
);

export const conversationOwners = pgTable(
  'conversation_owners',
  {
    id: uuid('id').primaryKey(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id),
    ownerType: text('owner_type').$type<ConversationOwner['type']>().notNull(),
    agentId: uuid('agent_id').references(() => agents.id),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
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
    channelConnectionId: uuid('channel_connection_id')
      .notNull()
      .references(() => channelConnections.id),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id),
    externalId: text('external_id'),
    direction: text('direction').$type<MessageDirection>().notNull(),
    author: text('author').$type<MessageAuthor>().notNull(),
    status: text('status').$type<MessageStatus>().notNull().default('received'),
    content: text('content').notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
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
