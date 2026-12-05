import {
  bigint,
  boolean,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';

export const agents = pgTable(
  'agents',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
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
    credentialId: uuid('credential_id'),
    spendingLimitPerConversationMicroUsd: bigint(
      'spending_limit_per_conversation_micro_usd',
      { mode: 'number' },
    ),
    spendingLimitPerDayMicroUsd: bigint('spending_limit_per_day_micro_usd', {
      mode: 'number',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'agents_credential_business_fk',
      columns: [table.credentialId, table.businessId],
      foreignColumns: [credentials.id, credentials.businessId],
    }).onDelete('restrict'),
    index('agents_business_id_idx').on(table.businessId),
    unique('agents_id_business_id_unique').on(table.id, table.businessId),
    index('agents_credential_id_idx').on(table.credentialId),
  ],
);
