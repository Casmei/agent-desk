import {
  foreignKey,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import type { Channel } from '../domain/channel-connection.entity.js';

export const channelConnections = pgTable(
  'channel_connections',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    channel: text('channel').$type<Channel>().notNull(),
    connector: text('connector').notNull(),
    connectorSettings: jsonb('connector_settings')
      .$type<Record<string, unknown>>()
      .notNull(),
    credentialId: uuid('credential_id').notNull(),
    webhookTokenHash: text('webhook_token_hash').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    // The credential of a connection is always of its own business.
    foreignKey({
      name: 'channel_connections_credential_business_fk',
      columns: [table.credentialId, table.businessId],
      foreignColumns: [credentials.id, credentials.businessId],
    }).onDelete('restrict'),
    index('channel_connections_business_id_idx').on(table.businessId),
    index('channel_connections_credential_id_idx').on(table.credentialId),
    unique('channel_connections_id_business_id_unique').on(
      table.id,
      table.businessId,
    ),
  ],
);
