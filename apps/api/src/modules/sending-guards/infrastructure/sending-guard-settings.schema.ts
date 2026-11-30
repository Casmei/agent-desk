import {
  boolean,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';

export const sendingGuardSettings = pgTable(
  'sending_guard_settings',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    channelConnectionId: uuid('channel_connection_id').notNull(),
    automaticSendingPaused: boolean('automatic_sending_paused').notNull(),
    dailyLimit: integer('daily_limit').notNull(),
    timeZone: text('time_zone').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'sending_guard_settings_channel_connection_business_fk',
      columns: [table.channelConnectionId, table.businessId],
      foreignColumns: [channelConnections.id, channelConnections.businessId],
    }),
    index('sending_guard_settings_business_id_idx').on(table.businessId),
    uniqueIndex('sending_guard_settings_channel_connection_id_key').on(
      table.channelConnectionId,
    ),
  ],
);
