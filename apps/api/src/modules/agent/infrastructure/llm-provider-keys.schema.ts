import {
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const llmProviderKeys = pgTable(
  'llm_provider_keys',
  {
    id: uuid('id').primaryKey(),
    provider: text('provider').notNull(),
    apiKeyEncrypted: text('api_key_encrypted').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [uniqueIndex('llm_provider_keys_provider_key').on(table.provider)],
);
