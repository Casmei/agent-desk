import {
  boolean,
  foreignKey,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import type { DomainEventType } from '../../../shared/events/event-publisher.port.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import { credentials } from '../../credentials/infrastructure/credentials.schema.js';
import type { SubscriptionAction } from '../domain/event-subscription.entity.js';

export const eventSubscriptions = pgTable(
  'event_subscriptions',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    eventType: text('event_type').$type<DomainEventType>().notNull(),
    action: text('action').$type<SubscriptionAction>().notNull(),
    url: text('url').notNull(),
    credentialId: uuid('credential_id'),
    enabled: boolean('enabled').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    foreignKey({
      name: 'event_subscriptions_credential_business_fk',
      columns: [table.credentialId, table.businessId],
      foreignColumns: [credentials.id, credentials.businessId],
    }).onDelete('restrict'),
    index('event_subscriptions_business_id_event_type_idx').on(
      table.businessId,
      table.eventType,
    ),
    index('event_subscriptions_credential_id_idx').on(table.credentialId),
  ],
);
