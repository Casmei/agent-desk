import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { DomainEventType } from '../../../shared/events/event-publisher.port.js';
import { businesses } from '../../businesses/infrastructure/businesses.schema.js';
import type {
  SubscriptionAction,
  SubscriptionSettings,
} from '../domain/event-subscription.entity.js';

export const eventSubscriptions = pgTable(
  'event_subscriptions',
  {
    id: uuid('id').primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => businesses.id),
    eventType: text('event_type').$type<DomainEventType>().notNull(),
    action: text('action').$type<SubscriptionAction>().notNull(),
    settings: jsonb('settings').$type<SubscriptionSettings>().notNull(),
    system: boolean('system').notNull(),
    enabled: boolean('enabled').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    index('event_subscriptions_business_id_event_type_idx').on(
      table.businessId,
      table.eventType,
    ),
    uniqueIndex('event_subscriptions_business_id_system_key')
      .on(table.businessId)
      .where(sql`${table.system}`),
  ],
);
