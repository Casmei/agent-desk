import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';
import type { ConversationOwner } from '../domain/conversation.entity.js';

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
    ownerType: text('owner_type').$type<ConversationOwner['type']>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('conversations_channel_connection_id_contact_id_key').on(
      table.channelConnectionId,
      table.contactId,
    ),
    index('conversations_contact_id_idx').on(table.contactId),
  ],
);
