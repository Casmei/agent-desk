import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { channelConnections } from '../../channels/infrastructure/channel-connections.schema.js';

export const sendingGuardSettings = pgTable(
  'sending_guard_settings',
  {
    id: uuid('id').primaryKey(),
    channelConnectionId: uuid('channel_connection_id')
      .notNull()
      .references(() => channelConnections.id),
    automaticSendingPaused: boolean('automatic_sending_paused').notNull(),
    dailyLimit: integer('daily_limit').notNull(),
    timeZone: text('time_zone').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('sending_guard_settings_channel_connection_id_key').on(
      table.channelConnectionId,
    ),
  ],
);
