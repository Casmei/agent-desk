import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const agents = pgTable('agents', {
  id: uuid('id').primaryKey(),
  name: text('name').notNull(),
  model: text('model').notNull(),
  instructions: text('instructions').notNull(),
  historyMessageCount: integer('history_message_count').notNull(),
  maxIterations: integer('max_iterations').notNull(),
  maxInterruptions: integer('max_interruptions').notNull(),
  // The default only fills the agents created before the column existed.
  takesNewConversations: boolean('takes_new_conversations')
    .notNull()
    .default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
});
