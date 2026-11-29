import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import type { Channel } from '../domain/channel-connection.entity.js';

export const channelConnections = pgTable(
  'channel_connections',
  {
    id: uuid('id').primaryKey(),
    channel: text('channel').$type<Channel>().notNull(),
    connector: text('connector').notNull(),
    connectorSettings: jsonb('connector_settings')
      .$type<Record<string, unknown>>()
      .notNull(),
    credentialId: uuid('credential_id')
      .notNull()
      .references(() => credentials.id, { onDelete: 'restrict' }),
    webhookTokenHash: text('webhook_token_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    index('channel_connections_credential_id_idx').on(table.credentialId),
  ],
);
