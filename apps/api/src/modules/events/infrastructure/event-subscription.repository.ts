import { Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DatabaseClient } from '../../../shared/database/database-client.js';
import type { DomainEventType } from '../../../shared/events/event-publisher.port.js';
import { EventSubscriptionPort } from '../application/event-subscription.port.js';
import { EventSubscription } from '../domain/event-subscription.entity.js';
import { eventSubscriptions } from './event-subscriptions.schema.js';

type EventSubscriptionRow = typeof eventSubscriptions.$inferSelect;

@Injectable()
export class EventSubscriptionRepository implements EventSubscriptionPort {
  constructor(private readonly database: DatabaseClient) {}

  async list(businessId: string): Promise<EventSubscription[]> {
    const rows = await this.database.db
      .select()
      .from(eventSubscriptions)
      .where(eq(eventSubscriptions.businessId, businessId))
      .orderBy(asc(eventSubscriptions.createdAt), asc(eventSubscriptions.id));
    return rows.map(toEntity);
  }

  async listEnabled(
    businessId: string,
    eventType: DomainEventType,
  ): Promise<EventSubscription[]> {
    const rows = await this.database.db
      .select()
      .from(eventSubscriptions)
      .where(
        and(
          eq(eventSubscriptions.businessId, businessId),
          eq(eventSubscriptions.eventType, eventType),
          eq(eventSubscriptions.enabled, true),
        ),
      );
    return rows.map(toEntity);
  }

  async findById(
    businessId: string,
    id: string,
  ): Promise<EventSubscription | null> {
    const [row] = await this.database.db
      .select()
      .from(eventSubscriptions)
      .where(
        and(
          eq(eventSubscriptions.businessId, businessId),
          eq(eventSubscriptions.id, id),
        ),
      );
    return row ? toEntity(row) : null;
  }

  async save(subscription: EventSubscription): Promise<void> {
    const { id, createdAt, ...changes } = toRow(subscription);
    await this.database.db
      .insert(eventSubscriptions)
      .values({ id, createdAt, ...changes })
      .onConflictDoUpdate({ target: eventSubscriptions.id, set: changes });
  }

  async remove(businessId: string, id: string): Promise<void> {
    await this.database.db
      .delete(eventSubscriptions)
      .where(
        and(
          eq(eventSubscriptions.businessId, businessId),
          eq(eventSubscriptions.id, id),
        ),
      );
  }
}

function toRow(subscription: EventSubscription): EventSubscriptionRow {
  return {
    id: subscription.id,
    businessId: subscription.businessId,
    eventType: subscription.eventType,
    action: subscription.action,
    settings: subscription.settings,
    system: subscription.system,
    enabled: subscription.enabled,
    createdAt: subscription.createdAt,
    updatedAt: subscription.updatedAt,
  };
}

function toEntity(row: EventSubscriptionRow): EventSubscription {
  return new EventSubscription({
    id: row.id,
    businessId: row.businessId,
    eventType: row.eventType,
    settings: row.settings,
    system: row.system,
    enabled: row.enabled,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}
