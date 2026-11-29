import { integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const agents = pgTable('agents', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  model: text('model').notNull(),
  instructions: text('instructions').notNull(),
  historyMessageCount: integer('history_message_count').notNull(),
  maxIterations: integer('max_iterations').notNull(),
  maxInterruptions: integer('max_interruptions').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
});
